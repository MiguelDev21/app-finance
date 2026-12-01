"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";
import { int, money, str, type ActionState } from "@/lib/form";
import { formatCOP } from "@/lib/money";
import { parseMessage } from "@/lib/parsers";
import { generateToken } from "@/lib/tokens";
import type { ParseRule, TxType } from "@/lib/types";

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
  return { ok: true, message: "Guardado" };
}

/** Crea un token para Atajos. El valor completo solo se devuelve aquí, una vez. */
export async function createApiToken(
  _: { token?: string; error?: string } | null,
  fd: FormData,
): Promise<{ token?: string; error?: string }> {
  const { supabase, user } = await requireUser();
  const { count } = await supabase.from("api_tokens").select("id", { count: "exact", head: true }).is("revoked_at", null);
  if ((count ?? 0) >= 5) return { error: "Máximo 5 tokens activos. Revoca uno antes." };
  const { token, hash, prefix } = generateToken();
  const { error } = await supabase
    .from("api_tokens")
    .insert({ user_id: user.id, name: str(fd, "name") ?? "iPhone", token_hash: hash, prefix });
  if (error) return { error: error.message };
  revalidatePath("/ajustes/atajos");
  return { token };
}

export async function revokeApiToken(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/ajustes/atajos");
}

export async function createRule(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const pattern = str(fd, "pattern");
  const name = str(fd, "name");
  if (!pattern || !name) return { error: "Nombre y patrón son obligatorios" };
  try {
    const re = new RegExp(pattern, "i");
    if (!/\(\?<amount>/.test(re.source)) return { error: "El patrón debe tener un grupo (?<amount>…)" };
  } catch {
    return { error: "El patrón no es una expresión regular válida" };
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
  return { ok: true, message: "Regla creada" };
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
  const text = str(fd, "text");
  if (!text) return { error: "Pega un mensaje" };
  const { data } = await supabase.from("parse_rules").select("*").eq("is_active", true);
  const r = parseMessage(text, (data ?? []) as ParseRule[]);
  if (!r) return { error: "No encontré un monto en ese mensaje. Crea una regla para este formato." };
  return {
    ok: true,
    message: [
      `${r.type === "income" ? "Ingreso" : "Gasto"} de ${formatCOP(r.amount)}`,
      r.merchant ? `Comercio: ${r.merchant}` : "Comercio: no detectado",
      r.institutionId ? `Entidad: ${r.institutionId}` : "Entidad: no detectada",
      r.last4 ? `Tarjeta/cuenta: ••${r.last4}` : null,
      r.ruleId ? "Usó una de tus reglas" : "Usó el lector genérico",
      r.confidence === "high" ? "Confianza alta" : "Quedaría por revisar",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
