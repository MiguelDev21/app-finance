"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data";
import { dec, int, money, str, type ActionState } from "@/lib/form";
import { getT } from "@/i18n/server";

/**
 * Compra a cuotas (Addi, Sistecrédito o diferida con tarjeta de crédito).
 * Registra el GASTO completo en la cuenta de deuda (sube la deuda) y crea el plan de cuotas.
 */
export async function createPurchasePlan(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const account_id = str(fd, "account_id");
  const description = str(fd, "description");
  const principal = money(fd, "principal");
  const n = int(fd, "installments_total", 1, 120);
  const first_due_date = str(fd, "first_due_date");
  if (!account_id || !description || !principal || !n || !first_due_date) return { error: t.debts.errors.required };

  const { data: acc } = await supabase.from("accounts").select("type").eq("id", account_id).single();
  if (!acc || !["bnpl", "credit_card"].includes(acc.type)) return { error: t.debts.errors.wrongAccount };

  const installment_amount = money(fd, "installment_amount") ?? Math.ceil(principal / n);
  const { error: planErr } = await supabase.from("installment_plans").insert({
    user_id: user.id,
    account_id,
    kind: acc.type === "bnpl" ? "bnpl" : "card_installments",
    description,
    principal,
    installments_total: n,
    installments_paid: int(fd, "installments_paid", 0, 120) ?? 0,
    installment_amount,
    interest_rate: dec(fd, "interest_rate"),
    first_due_date,
  });
  if (planErr) return { error: planErr.message };

  // Si la compra es nueva, registra el gasto (sube la deuda). Si ya estaba en el saldo, no.
  if (fd.get("register_expense") === "on") {
    const { error } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: "expense",
      amount: principal,
      account_id,
      category_id: str(fd, "category_id"),
      merchant: description,
      source: "manual",
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/deudas");
}

/**
 * Crédito en efectivo: crea la cuenta de deuda y el plan.
 * Si el dinero llegó a una de tus cuentas, se registra como transferencia
 * desde el crédito (sube la deuda) hacia esa cuenta (sube tu saldo).
 */
export async function createCashLoan(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const name = str(fd, "name");
  const principal = money(fd, "principal");
  const n = int(fd, "installments_total", 1, 360);
  const installment_amount = money(fd, "installment_amount");
  const first_due_date = str(fd, "first_due_date");
  if (!name || !principal || !n || !installment_amount || !first_due_date)
    return { error: t.debts.errors.required };

  const paid = int(fd, "installments_paid", 0, 360) ?? 0;
  const disbursedTo = str(fd, "disbursed_to");
  const institution_id = str(fd, "institution_id");
  const currentDebt = money(fd, "current_debt");

  const { data: inst } = institution_id
    ? await supabase.from("institutions").select("color").eq("id", institution_id).single()
    : { data: null };

  const { data: acc, error: accErr } = await supabase
    .from("accounts")
    .insert({
      user_id: user.id,
      name,
      type: "loan",
      institution_id,
      color: inst?.color ?? null,
      interest_rate: dec(fd, "interest_rate"),
      due_day: new Date(`${first_due_date}T12:00:00`).getDate(),
      // Si no hay desembolso a una cuenta, el saldo de deuda se pone directo
      balance: disbursedTo ? 0 : (currentDebt ?? Math.max(0, (n - paid) * installment_amount)),
    })
    .select("id")
    .single();
  if (accErr || !acc) return { error: accErr?.message ?? t.debts.errors.loanFailed };

  const { error: planErr } = await supabase.from("installment_plans").insert({
    user_id: user.id,
    account_id: acc.id,
    kind: "cash_loan",
    description: name,
    principal,
    installments_total: n,
    installments_paid: paid,
    installment_amount,
    interest_rate: dec(fd, "interest_rate"),
    first_due_date,
  });
  if (planErr) return { error: planErr.message };

  if (disbursedTo) {
    const { error } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: "transfer",
      amount: principal,
      account_id: acc.id,
      to_account_id: disbursedTo,
      description: t.debts.loan.disbursement(name),
      source: "manual",
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/deudas");
}

export async function cancelPlan(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("installment_plans").update({ status: "cancelled" }).eq("id", id);
  revalidatePath("/", "layout");
}
