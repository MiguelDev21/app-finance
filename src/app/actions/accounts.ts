"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data";
import { dec, int, list, money, str, type ActionState } from "@/lib/form";
import type { AccountType, Priority } from "@/lib/types";

const TYPES: AccountType[] = ["savings", "checking", "wallet", "cash", "credit_card", "bnpl", "loan"];

function readAccount(fd: FormData) {
  const type = str(fd, "type") as AccountType;
  if (!TYPES.includes(type)) return { error: "Tipo de cuenta inválido" } as const;
  const name = str(fd, "name");
  if (!name) return { error: "Ponle un nombre" } as const;
  const last4 = str(fd, "last4");
  if (last4 && !/^\d{4}$/.test(last4)) return { error: "Los últimos 4 dígitos deben ser 4 números" } as const;
  return {
    data: {
      type,
      name,
      institution_id: str(fd, "institution_id"),
      balance: money(fd, "balance") ?? 0,
      credit_limit: money(fd, "credit_limit"),
      statement_day: int(fd, "statement_day", 1, 31),
      due_day: int(fd, "due_day", 1, 31),
      interest_rate: dec(fd, "interest_rate"),
      last4,
      wallet_names: list(fd, "wallet_names"),
      color: str(fd, "color"),
    },
  } as const;
}

export async function createAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const parsed = readAccount(fd);
  if ("error" in parsed) return { error: parsed.error };
  const data = { ...parsed.data, user_id: user.id };
  if (!data.color && data.institution_id) {
    const { data: inst } = await supabase.from("institutions").select("color").eq("id", data.institution_id).single();
    data.color = inst?.color ?? null;
  }
  const { error } = await supabase.from("accounts").insert(data);
  if (error) return { error: error.message };
  if (data.institution_id) {
    await supabase
      .from("user_institutions")
      .upsert({ user_id: user.id, institution_id: data.institution_id }, { onConflict: "user_id,institution_id", ignoreDuplicates: true });
  }
  revalidatePath("/", "layout");
  redirect(["credit_card", "bnpl", "loan"].includes(data.type) ? "/deudas" : "/cuentas");
}

export async function updateAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const parsed = readAccount(fd);
  if (!id) return { error: "Falta la cuenta" };
  if ("error" in parsed) return { error: parsed.error };
  // Cambiar el saldo aquí es un "ajuste": útil para cuadrar con la app del banco.
  const { error } = await supabase.from("accounts").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Guardado" };
}

export async function archiveAccount(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("accounts").update({ is_archived: true }).eq("id", id);
  revalidatePath("/", "layout");
  redirect("/cuentas");
}

export async function setDefaultAccount(fd: FormData) {
  const { supabase, user } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("profiles").update({ default_account_id: id }).eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function setInstitutionPriority(fd: FormData) {
  const { supabase, user } = await requireUser();
  const institution_id = str(fd, "institution_id");
  const priority = str(fd, "priority") as Priority | null;
  if (!institution_id) return;
  if (priority === null || str(fd, "remove")) {
    await supabase.from("user_institutions").delete().eq("institution_id", institution_id);
  } else {
    await supabase.from("user_institutions").upsert({ user_id: user.id, institution_id, priority });
  }
  revalidatePath("/", "layout");
}
