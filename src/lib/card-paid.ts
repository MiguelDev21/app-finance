import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Último pago (abono) a cada deuda en los últimos ~2 meses: { cuentaId: fecha }.
 * Sirve para correr la fecha de pago de la tarjeta al mes siguiente cuando ya pagaste este ciclo.
 * Con el cliente del usuario (RLS) no hace falta userId; con el admin, pásalo siempre.
 */
export async function lastDebtPayments(db: SupabaseClient, userId?: string): Promise<Record<string, string>> {
  let q = db
    .from("transactions")
    .select("to_account_id, occurred_at")
    .eq("type", "debt_payment")
    .gte("occurred_at", new Date(Date.now() - 70 * 86_400_000).toISOString())
    .order("occurred_at", { ascending: false });
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  const out: Record<string, string> = {};
  for (const r of data ?? []) if (r.to_account_id && !out[r.to_account_id]) out[r.to_account_id] = r.occurred_at;
  return out;
}
