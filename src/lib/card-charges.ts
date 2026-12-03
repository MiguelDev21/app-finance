import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bogotaYearMonth, calDate } from "@/lib/dates";

/**
 * Cobra cada mes, en la fecha de corte, la cuota de manejo y (si está activado) los intereses
 * de cada tarjeta de crédito. Usa el cliente admin: TODA consulta filtra por usuario.
 *
 *  • Cuota de manejo: el valor que pusiste en la tarjeta.
 *  • Intereses: saldo que debes × tasa % E.M. (mensual) / 100.
 *  • Se registran como gastos de la tarjeta (suben la deuda), categoría "Cargos financieros".
 *  • card_charges tiene un único por tarjeta+mes+tipo: aunque corra dos veces, cobra una sola.
 *  • Si el cron no corrió el día del corte, cobra apenas corra (mismo mes).
 */
export async function applyCardCharges(db: SupabaseClient, onlyUserId?: string) {
  const { year, month, day } = bogotaYearMonth();
  const period = `${year}-${String(month).padStart(2, "0")}`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

  let q = db
    .from("accounts")
    .select("id, user_id, name, balance, statement_day, interest_rate, handling_fee, auto_interest, created_at")
    .eq("type", "credit_card")
    .eq("is_archived", false)
    .or("handling_fee.gt.0,auto_interest.eq.true");
  if (onlyUserId) q = q.eq("user_id", onlyUserId);
  const { data: cards, error } = await q;
  if (error) return { charged: 0, error: error.message };

  let charged = 0;
  for (const c of cards ?? []) {
    const cut = Math.min(Number(c.statement_day ?? 1), lastDay);
    if (day < cut) continue; // aún no llega el corte de este mes
    const cutDate = calDate(year, month - 1, cut);
    // Tarjeta creada después del corte de este mes: empieza a cobrar el próximo
    if (new Date(c.created_at as string) > cutDate) continue;

    const { data: cat } = await db
      .from("categories")
      .select("id")
      .eq("user_id", c.user_id)
      .eq("name", "Cargos financieros")
      .eq("kind", "expense")
      .maybeSingle();

    const items: { kind: "fee" | "interest"; amount: number; label: string }[] = [];
    const fee = Number(c.handling_fee ?? 0);
    if (fee > 0) items.push({ kind: "fee", amount: fee, label: "Cuota de manejo" });
    const rate = Number(c.interest_rate ?? 0);
    const owed = Number(c.balance ?? 0);
    if (c.auto_interest && rate > 0 && owed > 0) {
      const interest = Math.round((owed * rate) / 100);
      if (interest > 0) items.push({ kind: "interest", amount: interest, label: `Intereses (${rate}% E.M.)` });
    }

    for (const it of items) {
      // 1) Reservar el cargo (si ya existe para este mes, no se repite)
      const { data: claim, error: dupErr } = await db
        .from("card_charges")
        .insert({ user_id: c.user_id, account_id: c.id, period, kind: it.kind, amount: it.amount })
        .select("id")
        .single();
      if (dupErr || !claim) continue;
      // 2) Registrar el gasto en la tarjeta (sube la deuda)
      const { data: tx } = await db
        .from("transactions")
        .insert({
          user_id: c.user_id,
          type: "expense",
          amount: it.amount,
          account_id: c.id,
          category_id: cat?.id ?? null,
          merchant: it.label,
          description: `${it.label} · ${c.name}`,
          occurred_at: cutDate.toISOString(),
          source: "auto",
          needs_review: false,
        })
        .select("id")
        .single();
      if (tx) {
        await db.from("card_charges").update({ transaction_id: tx.id }).eq("id", claim.id);
        charged++;
      } else {
        // No se pudo registrar: se libera para intentarlo en la próxima corrida
        await db.from("card_charges").delete().eq("id", claim.id);
      }
    }
  }
  return { charged };
}
