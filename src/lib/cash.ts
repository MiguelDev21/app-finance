import type { SupabaseClient } from "@supabase/supabase-js";

/** Valor especial del formulario: "mover a efectivo" aunque aún no exista la cuenta. */
export const NEW_CASH = "__cash__";

/**
 * Devuelve el id de la cuenta de efectivo del usuario; si no tiene, la crea ("Efectivo", saldo 0).
 * Sirve con el cliente normal (RLS) o con el admin (siempre filtrando por userId).
 */
export async function ensureCashAccount(db: SupabaseClient, userId: string, name = "Efectivo"): Promise<string | null> {
  const { data: existing } = await db
    .from("accounts")
    .select("id")
    .eq("user_id", userId)
    .eq("type", "cash")
    .eq("is_archived", false)
    .order("created_at")
    .limit(1);
  if (existing && existing.length) return existing[0].id as string;

  const { data: created } = await db
    .from("accounts")
    .insert({ user_id: userId, name, type: "cash", institution_id: "efectivo", balance: 0, color: "#2F6F4F" })
    .select("id")
    .single();
  if (!created) return null;
  await db
    .from("user_institutions")
    .upsert({ user_id: userId, institution_id: "efectivo" }, { onConflict: "user_id,institution_id", ignoreDuplicates: true });
  return created.id as string;
}
