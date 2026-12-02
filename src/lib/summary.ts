import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDict, isLang } from "@/i18n";
import { numAccount, numTx } from "@/lib/data";
import { formatDay, monthRange, billPeriodsSince, periodKey } from "@/lib/dates";
import { billStatuses, freeToSpend, monthFlow, totals, upcomingPayments } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import type { BillPayment, InstallmentPlan, RecurringBill } from "@/lib/types";

/**
 * Resumen corto para el widget del iPhone (Scriptable) y futuros atajos.
 * Usa el cliente admin: TODAS las consultas filtran por userId.
 */
export async function buildSummary(db: SupabaseClient, userId: string) {
  const { start, end, daysInMonth, today } = monthRange();
  const [{ data: profile }, { data: loc }, { data: accRows }, { data: txRows }, { data: planRows }] = await Promise.all([
    db.from("profiles").select("monthly_income, full_name").eq("id", userId).single(),
    db.from("profiles").select("locale").eq("id", userId).maybeSingle(),
    db.from("accounts").select("*").eq("user_id", userId).eq("is_archived", false),
    db
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString()),
    db.from("installment_plans").select("*").eq("user_id", userId).eq("status", "active"),
  ]);
  const period = periodKey();
  const [{ data: billRows }, { data: payRows }] = await Promise.all([
    db.from("recurring_bills").select("*").eq("user_id", userId).eq("is_active", true),
    db.from("bill_payments").select("*").eq("user_id", userId).gte("period", billPeriodsSince()),
  ]);
  const bills = billStatuses(
    ((billRows ?? []) as RecurringBill[]).map((b) => ({ ...b, amount: Number(b.amount) })),
    ((payRows ?? []) as BillPayment[]).map((p) => ({ ...p, amount: Number(p.amount) })),
    period,
  );

  const lang = isLang(loc?.locale) ? loc.locale : "es";
  const t = getDict(lang);
  const accounts = (accRows ?? []).map(numAccount);
  const txs = (txRows ?? []).map(numTx);
  const plans = (planRows ?? []).map((p: Record<string, unknown>) => ({
    ...(p as unknown as InstallmentPlan),
    installment_amount: Number(p.installment_amount),
    principal: Number(p.principal),
  }));

  const daysLeft = daysInMonth - today + 1;
  const flow = monthFlow(txs, accounts);
  const upcoming = upcomingPayments(
    accounts,
    plans,
    35,
    { card: t.home.cardPayment, installment: t.home.installment, bill: t.bills.label },
    bills,
  );
  const free = freeToSpend({
    expectedIncome: Number(profile?.monthly_income ?? 0),
    income: flow.income,
    cashExpenses: flow.cashExpenses,
    debtPayments: flow.debtPayments,
    upcoming,
    daysLeft,
  });
  const tot = totals(accounts);
  const next = upcoming[0];

  return {
    lang,
    labels: {
      free: t.home.freeToSpend,
      perDay: t.home.perDay(formatCOP(Math.max(0, free.perDay)), daysLeft),
      owe: t.home.youOwe,
      have: t.home.youHave,
      spent: t.charts.spent,
      next: t.home.upcoming,
    },
    free: free.free,
    freeText: formatCOP(free.free),
    perDay: Math.max(0, free.perDay),
    daysLeft,
    usedPct: Math.round(percent(free.spent + free.committed, free.base)),
    expensesText: formatCOP(flow.expenses),
    assetsText: formatCOP(tot.assets),
    debtText: formatCOP(tot.debt),
    next: next
      ? {
          label: next.label,
          amountText: next.amount ? formatCOP(next.amount) : "",
          dateText: formatDay(next.date, lang),
          inDaysText: next.inDays < 0 ? t.bills.overdue : t.common.inDays(next.inDays),
        }
      : null,
    updatedAt: new Date().toISOString(),
  };
}
