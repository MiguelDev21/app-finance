"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { periodKey } from "@/lib/dates";
import { int, money, str, type ActionState } from "@/lib/form";
import { BILL_FREQUENCIES, type BillFrequency } from "@/lib/types";

function readBill(fd: FormData) {
  const f = str(fd, "frequency") as BillFrequency | null;
  const frequency: BillFrequency = f && BILL_FREQUENCIES.includes(f) ? f : "monthly";
  const start = str(fd, "start_period");
  return {
    name: str(fd, "name"),
    amount: money(fd, "amount"),
    due_day: int(fd, "due_day", 1, 31),
    category_id: str(fd, "category_id"),
    account_id: str(fd, "account_id"),
    icon: str(fd, "icon") ?? "receipt",
    frequency,
    due_day2: frequency === "biweekly" ? (int(fd, "due_day2", 1, 31) ?? 30) : null,
    start_period: frequency !== "monthly" && frequency !== "biweekly" && start && /^\d{4}-\d{2}$/.test(start) ? start : null,
    amount_varies: fd.get("amount_varies") === "on",
  };
}

/** Columnas de la migración 0007: si aún no existe, se guarda sin ellas (queda mensual). */
const EXTRA = ["frequency", "due_day2", "start_period", "amount_varies"] as const;
const basic = (b: ReturnType<typeof readBill>) => {
  const copy: Record<string, unknown> = { ...b };
  for (const k of EXTRA) delete copy[k];
  return copy;
};

export async function saveBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const id = str(fd, "id");
  const b = readBill(fd);
  if (!b.name || !b.amount || !b.due_day) return { error: t.bills.errors.required };

  const save = (row: Record<string, unknown>) =>
    id ? supabase.from("recurring_bills").update(row).eq("id", id) : supabase.from("recurring_bills").insert({ ...row, user_id: user.id });
  let { error } = await save({ ...b });
  if (error && /frequency|due_day2|start_period|amount_varies/.test(error.message)) {
    if (b.frequency !== "monthly") return { error: t.bills.errors.migration };
    ({ error } = await save(basic(b)));
  }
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
 * Marca un pago fijo como pagado en su periodo (mes, quincena, semestre…):
 *  1. Registra el gasto en la cuenta elegida (baja el saldo o sube la deuda de la tarjeta).
 *  2. Guarda el pago del periodo. El mes siguiente vuelve a quedar pendiente.
 */
export async function payBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const billId = str(fd, "bill_id");
  const accountId = str(fd, "account_id");
  const amount = money(fd, "amount");
  const formPeriod = str(fd, "period");
  const period = formPeriod && /^\d{4}-\d{2}(-[12])?$/.test(formPeriod) ? formPeriod : periodKey();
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
    period,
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
