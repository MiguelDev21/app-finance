"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { ensureCashAccount, NEW_CASH } from "@/lib/cash";
import { requireUser } from "@/lib/data";
import { money, str, type ActionState } from "@/lib/form";
import type { TxType } from "@/lib/types";
import type { Dict } from "@/i18n";
import { getT } from "@/i18n/server";

const TYPES: TxType[] = ["expense", "income", "transfer", "debt_payment"];

function readTx(fd: FormData, t: Dict) {
  const type = str(fd, "type") as TxType;
  if (!TYPES.includes(type)) return { error: t.tx.errors.type } as const;
  const amount = money(fd, "amount");
  if (!amount) return { error: t.tx.errors.amount } as const;
  const account_id = str(fd, "account_id");
  if (!account_id) return { error: t.tx.errors.account } as const;
  const needsDest = type === "transfer" || type === "debt_payment";
  const to_account_id = needsDest ? str(fd, "to_account_id") : null;
  if (needsDest && !to_account_id) return { error: t.tx.errors.dest } as const;
  if (needsDest && to_account_id === account_id) return { error: t.tx.errors.same } as const;
  const when = str(fd, "occurred_at");
  return {
    data: {
      type,
      amount,
      account_id,
      to_account_id,
      category_id: needsDest ? null : str(fd, "category_id"),
      installment_plan_id: type === "debt_payment" ? str(fd, "installment_plan_id") : null,
      description: str(fd, "description"),
      merchant: str(fd, "merchant"),
      // datetime-local viene sin zona: la interpretamos como hora de Colombia
      occurred_at: when ? new Date(`${when}:00-05:00`).toISOString() : new Date().toISOString(),
    },
  } as const;
}

export async function createTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const parsed = readTx(fd, t);
  if ("error" in parsed) return { error: parsed.error };
  // "Retiro a efectivo" sin cuenta de efectivo todavía: se crea sola
  if (parsed.data.to_account_id === NEW_CASH) {
    const cashId = await ensureCashAccount(supabase, user.id, t.accountType.cash);
    if (!cashId) return { error: t.common.error };
    (parsed.data as { to_account_id: string | null }).to_account_id = cashId;
  }
  const inboxId = str(fd, "inbox_id");
  const { data: created, error } = await supabase
    .from("transactions")
    .insert({ ...parsed.data, user_id: user.id, source: "manual" })
    .select("id")
    .single();
  if (error) return { error: error.message };
  // Si venía de Pendientes, queda marcado como completado
  if (inboxId && created) {
    await supabase.from("inbox_items").update({ status: "done", transaction_id: created.id }).eq("id", inboxId);
  }
  revalidatePath("/", "layout");
  redirect(str(fd, "redirect_to") ?? "/movimientos", RedirectType.replace);
}

export async function updateTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const id = str(fd, "id");
  const parsed = readTx(fd, t);
  if (!id) return { error: t.tx.errors.missing };
  if ("error" in parsed) return { error: parsed.error };
  if (parsed.data.to_account_id === NEW_CASH) {
    const cashId = await ensureCashAccount(supabase, user.id, t.accountType.cash);
    if (!cashId) return { error: t.common.error };
    (parsed.data as { to_account_id: string | null }).to_account_id = cashId;
  }
  const { error } = await supabase
    .from("transactions")
    .update({ ...parsed.data, needs_review: false })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/movimientos", RedirectType.replace);
}

export async function deleteTransaction(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("transactions").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/movimientos", RedirectType.replace);
}

/** Elimina y responde (la pantalla muestra "Eliminando…" y vuelve sola). */
export async function removeTransaction(id: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  // Sin revalidatePath: recargaría esta misma pantalla (ya sin el movimiento → 404).
  // La pantalla vuelve atrás y refresca la vista anterior.
  return { ok: true };
}

export async function markReviewed(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("transactions").update({ needs_review: false }).eq("id", id);
  revalidatePath("/", "layout");
}
