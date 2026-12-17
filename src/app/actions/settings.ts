"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";
import { int, money, str, type ActionState } from "@/lib/form";
import { formatCOP } from "@/lib/money";
import { parseMessage } from "@/lib/parsers";
import { decryptToken, encryptToken, generateToken, hashToken } from "@/lib/tokens";
import type { ParseRule, TxType } from "@/lib/types";
import { getT } from "@/i18n/server";

export async function updateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const days = [int(fd, "pay_day_1", 1, 31), int(fd, "pay_day_2", 1, 31)].filter((d): d is number => d !== null);
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: str(fd, "full_name"),
      monthly_income: money(fd, "monthly_income") ?? 0,
      pay_days: days.length ? days : [30],
    })
    .eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: (await getT()).t.common.saved };
}

export type MyCode = { token: string | null; legacy: boolean; error?: string };

/**
 * Tu código de conexión (uno solo para todos los atajos y el widget).
 *  • token: el código para copiar, si se puede mostrar.
 *  • legacy: tienes un código activo creado antes de la migración 0006 (no se puede mostrar).
 */
export async function getMyCode(): Promise<MyCode> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("api_tokens")
    .select("*")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as { token_enc?: string | null }[];
  for (const r of rows) {
    const token = decryptToken(r.token_enc);
    if (token) return { token, legacy: false };
  }
  return { token: null, legacy: rows.length > 0 };
}

/**
 * "Ya tengo mi código": pegas el código que ya usas en tus atajos (lo ves en la app Atajos,
 * campo token). Si coincide con tu código activo, se guarda cifrado para poder copiarlo
 * aquí de ahora en adelante. No cambia nada en tus atajos.
 */
export async function adoptMyCode(raw: string): Promise<MyCode> {
  const { supabase } = await requireUser();
  const { t } = await getT();
  const token = raw.trim().replace(/^bearer\s+/i, "");
  if (!/^pila_[A-Za-z0-9_-]{10,}$/.test(token)) return { token: null, legacy: true, error: t.shortcuts.code.adoptInvalid };
  const { data } = await supabase
    .from("api_tokens")
    .select("id")
    .eq("token_hash", hashToken(token))
    .is("revoked_at", null)
    .limit(1);
  if (!data?.length) return { token: null, legacy: true, error: t.shortcuts.code.adoptNoMatch };
  const { error } = await supabase.from("api_tokens").update({ token_enc: encryptToken(token) }).eq("id", data[0].id);
  if (error) return { token: null, legacy: true, error: t.shortcuts.code.adoptMigration };
  revalidatePath("/ajustes", "layout");
  return { token, legacy: false };
}

/** Devuelve tu código si ya existe; si no, crea uno. Nunca crea duplicados. */
export async function ensureMyCode(): Promise<MyCode> {
  const current = await getMyCode();
  if (current.token) return current;
  return createCode();
}

/** Crea un código nuevo y revoca los anteriores (los atajos viejos dejan de funcionar). */
export async function rotateMyCode(): Promise<MyCode> {
  const { supabase } = await requireUser();
  await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).is("revoked_at", null);
  const r = await createCode();
  revalidatePath("/ajustes/atajos");
  return r;
}

async function createCode(): Promise<MyCode> {
  const { supabase, user } = await requireUser();
  const { token, hash, prefix, enc } = generateToken();
  const row = { user_id: user.id, name: "Pila", token_hash: hash, prefix };
  // Con la migración 0006 se guarda cifrado para poder mostrarlo; sin ella, solo el hash.
  let { error } = await supabase.from("api_tokens").insert({ ...row, token_enc: enc });
  if (error) ({ error } = await supabase.from("api_tokens").insert(row));
  if (error) return { token: null, legacy: false, error: error.message };
  revalidatePath("/ajustes/atajos");
  return { token, legacy: false };
}

/** Compatibilidad con pantallas anteriores (formulario "Crear código"). */
export async function createApiToken(
  _: { token?: string; error?: string } | null,
  _fd: FormData,
): Promise<{ token?: string; error?: string }> {
  const r = await ensureMyCode();
  return r.token ? { token: r.token } : { error: r.error ?? (await getT()).t.common.error };
}

export async function revokeApiToken(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/ajustes/atajos");
}

export async function createRule(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const pattern = str(fd, "pattern");
  const name = str(fd, "name");
  if (!pattern || !name) return { error: t.rules.errors.required };
  try {
    const re = new RegExp(pattern, "i");
    if (!/\(\?<amount>/.test(re.source)) return { error: t.rules.errors.group };
  } catch {
    return { error: t.rules.errors.invalid };
  }
  const { error } = await supabase.from("parse_rules").insert({
    user_id: user.id,
    name,
    pattern,
    institution_id: str(fd, "institution_id"),
    account_id: str(fd, "account_id"),
    tx_type: (str(fd, "tx_type") ?? "expense") as TxType,
    priority: int(fd, "priority", 0, 1000) ?? 100,
  });
  if (error) return { error: error.message };
  revalidatePath("/ajustes/reglas");
  return { ok: true, message: t.rules.created };
}

export async function deleteRule(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("parse_rules").delete().eq("id", id);
  revalidatePath("/ajustes/reglas");
}

/** Prueba un mensaje sin guardarlo: muestra qué entendería Pila. */
export async function testMessage(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { t } = await getT();
  const r_ = t.rules.result;
  const text = str(fd, "text");
  if (!text) return { error: t.rules.errors.paste };
  const { data } = await supabase.from("parse_rules").select("*").eq("is_active", true);
  const r = parseMessage(text, (data ?? []) as ParseRule[]);
  if (!r) return { error: t.rules.errors.noAmount };
  return {
    ok: true,
    message: [
      r.type === "income" ? r_.income(formatCOP(r.amount)) : r_.expense(formatCOP(r.amount)),
      r_.merchant(r.merchant),
      r_.institution(r.institutionId),
      r.last4 ? r_.last4(r.last4) : null,
      r.ruleId ? r_.rule : r_.generic,
      r.confidence === "high" ? r_.high : r_.low,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

/** Asistente con IA (lee los avisos del banco con el contexto de tu cuenta). Columna de la migración 0013. */
export async function setAiEnabled(on: boolean): Promise<{ ok: boolean; error?: string }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ ai_enabled: on }).eq("id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/ajustes");
  return { ok: true };
}
