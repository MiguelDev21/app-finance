"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { periodKey } from "@/lib/dates";
import { int, money, str, type ActionState } from "@/lib/form";

function readBill(fd: FormData) {
  return {
    name: str(fd, "name"),
    amount: money(fd, "amount"),
    due_day: int(fd, "due_day", 1, 31),
    category_id: str(fd, "category_id"),
    account_id: str(fd, "account_id"),
    icon: str(fd, "icon") ?? "receipt",
  };
}

export async function saveBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const id = str(fd, "id");
  const b = readBill(fd);
  if (!b.name || !b.amount || !b.due_day) return { error: t.bills.errors.required };

  const { error } = id
    ? await supabase.from("recurring_bills").update(b).eq("id", id)
    : await supabase.from("recurring_bills").insert({ ...b, user_id: user.id });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/deudas#fijos");
}

export async function deleteBill(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  // Se desactiva (no se borra) para conservar el historial de pagos.
  if (id) await supabase.from("recurring_bills").update({ is_active: false }).eq("id", id);
  revalidatePath("/", "layout");
  redirect("/deudas#fijos");
}

/**
 * Marca un pago fijo como pagado este mes:
 *  1. Registra el gasto en la cuenta elegida (baja el saldo o sube la deuda de la tarjeta).
 *  2. Guarda el pago del periodo. El mes siguiente vuelve a quedar pendiente.
 */
export async function payBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const billId = str(fd, "bill_id");
  const accountId = str(fd, "account_id");
  const amount = money(fd, "amount");
  if (!billId || !amount) return { error: t.bills.errors.required };
  if (!accountId) return { error: t.bills.errors.noAccount };

  const { data: bill } = await supabase.from("recurring_bills").select("*").eq("id", billId).single();
  if (!bill) return { error: t.common.error };

  const { data: tx, error: txErr } = await supabase
    .from("transactions")
    .insert({
      user_id: user.id,
      type: "expense",
      amount,
      account_id: accountId,
      category_id: bill.category_id,
      merchant: bill.name,
      description: t.bills.label,
      source: "manual",
    })
    .select("id")
    .single();
  if (txErr || !tx) return { error: txErr?.message ?? t.common.error };

  const { error } = await supabase.from("bill_payments").insert({
    user_id: user.id,
    bill_id: billId,
    period: periodKey(),
    amount,
    transaction_id: tx.id,
  });
  if (error) {
    // Ya estaba pagado este mes: se revierte el gasto recién creado
    await supabase.from("transactions").delete().eq("id", tx.id);
    return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Deshace el pago del mes: borra el gasto (el saldo se restaura solo) y el registro del periodo. */
export async function undoBillPayment(fd: FormData) {
  const { supabase } = await requireUser();
  const paymentId = str(fd, "payment_id");
  if (!paymentId) return;
  const { data: p } = await supabase.from("bill_payments").select("transaction_id").eq("id", paymentId).single();
  await supabase.from("bill_payments").delete().eq("id", paymentId);
  if (p?.transaction_id) await supabase.from("transactions").delete().eq("id", p.transaction_id);
  revalidatePath("/", "layout");
}
