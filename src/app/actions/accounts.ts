"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data";
import { dec, int, list, money, str, type ActionState } from "@/lib/form";
import { INVEST_KINDS, type AccountType, type InvestKind, type Priority } from "@/lib/types";
import type { Dict } from "@/i18n";
import { getT } from "@/i18n/server";
import { linkWalletCard, syncAccountWalletNames } from "@/lib/wallet";

const TYPES: AccountType[] = ["savings", "checking", "wallet", "cash", "credit_card", "bnpl", "loan", "investment"];

function readAccount(fd: FormData, t: Dict) {
  const type = str(fd, "type") as AccountType;
  if (!TYPES.includes(type)) return { error: t.accounts.errors.type } as const;
  const name = str(fd, "name");
  if (!name) return { error: t.accounts.errors.name } as const;
  const last4 = str(fd, "last4");
  if (last4 && !/^\d{4}$/.test(last4)) return { error: t.accounts.errors.last4 } as const;
  const kind = str(fd, "invest_kind") as InvestKind | null;
  const maturity = str(fd, "maturity_date");
  // Columnas de la migración 0007: solo se envían en inversiones (así lo demás funciona sin ella)
  const invest =
    type === "investment"
      ? {
          invest_kind: kind && INVEST_KINDS.includes(kind) ? kind : "otro",
          maturity_date: maturity && /^\d{4}-\d{2}-\d{2}$/.test(maturity) ? maturity : null,
        }
      : {};
  // Columnas de la migración 0011: solo en tarjetas de crédito
  const card =
    type === "credit_card"
      ? { handling_fee: money(fd, "handling_fee") ?? 0, auto_interest: fd.get("auto_interest") === "on" }
      : {};
  return {
    invest,
    card,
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
  const { t } = await getT();
  const parsed = readAccount(fd, t);
  if ("error" in parsed) return { error: parsed.error };
  const data = { ...parsed.data, user_id: user.id };
  const extra = data.type === "investment" ? { ...parsed.invest, invested_base: data.balance } : { ...parsed.card };
  if (!data.color && data.institution_id) {
    const { data: inst } = await supabase.from("institutions").select("color").eq("id", data.institution_id).single();
    data.color = inst?.color ?? null;
  }
  const { data: created, error } = await supabase.from("accounts").insert({ ...data, ...extra }).select("id").single();
  if (error || !created) {
    if (data.type === "investment" && error && /investment|invest_kind|invested_base|maturity/.test(error.message)) {
      return { error: t.invest.errors.migration };
    }
    if (error && /handling_fee|auto_interest/.test(error.message)) return { error: t.accounts.errors.cardMigration };
    return { error: error?.message ?? t.common.error };
  }
  await syncAccountWalletNames(supabase, user.id, created.id, data.wallet_names);
  if (data.institution_id) {
    await supabase
      .from("user_institutions")
      .upsert({ user_id: user.id, institution_id: data.institution_id }, { onConflict: "user_id,institution_id", ignoreDuplicates: true });
  }
  revalidatePath("/", "layout");
  redirect(["credit_card", "bnpl", "loan"].includes(data.type) ? "/deudas" : data.type === "investment" ? "/inversiones" : "/cuentas");
}

export async function updateAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const id = str(fd, "id");
  const parsed = readAccount(fd, t);
  if (!id) return { error: t.accounts.errors.missing };
  if ("error" in parsed) return { error: parsed.error };
  // Cambiar el saldo aquí es un "ajuste": útil para cuadrar con la app del banco.
  let { error } = await supabase.from("accounts").update({ ...parsed.data, ...parsed.invest, ...parsed.card }).eq("id", id);
  // Sin la migración 0011, se guarda lo demás igual
  if (error && /handling_fee|auto_interest/.test(error.message)) {
    ({ error } = await supabase.from("accounts").update({ ...parsed.data, ...parsed.invest }).eq("id", id));
  }
  if (error) return { error: error.message };
  const moved = await syncAccountWalletNames(supabase, user.id, id, parsed.data.wallet_names);
  revalidatePath("/", "layout");
  return { ok: true, message: moved > 0 ? `${t.common.saved}. ${t.walletCards.movedTx(moved)}` : t.common.saved };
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

/** Vincula una tarjeta detectada en Apple Wallet con una cuenta existente. */
export async function linkWalletCardAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const name = str(fd, "wallet_name");
  const accountId = str(fd, "account_id");
  if (!name || !accountId) return { error: t.accounts.errors.missing };
  const moved = await linkWalletCard(supabase, user.id, name, accountId);
  revalidatePath("/", "layout");
  return { ok: true, message: moved > 0 ? t.walletCards.movedTx(moved) : t.common.saved };
}

/** Desvincula una tarjeta de Wallet (los pagos ya registrados se quedan donde están). */
export async function unlinkWalletCard(fd: FormData) {
  const { supabase } = await requireUser();
  const name = str(fd, "wallet_name");
  if (!name) return;
  await supabase.from("wallet_cards").update({ account_id: null }).eq("wallet_name", name);
  const { data: accs } = await supabase.from("accounts").select("id, wallet_names").contains("wallet_names", [name]);
  for (const a of (accs ?? []) as { id: string; wallet_names: string[] }[]) {
    await supabase.from("accounts").update({ wallet_names: a.wallet_names.filter((n) => n !== name) }).eq("id", a.id);
  }
  revalidatePath("/", "layout");
}

/** "Agregar efectivo" de un toque: crea la cuenta de efectivo con lo que tienes en la mano. */
export async function addCashAccount(fd: FormData) {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const { ensureCashAccount } = await import("@/lib/cash");
  const id = await ensureCashAccount(supabase, user.id, t.accountType.cash);
  const amount = money(fd, "balance");
  if (id && amount) await supabase.from("accounts").update({ balance: amount }).eq("id", id);
  revalidatePath("/", "layout");
}
