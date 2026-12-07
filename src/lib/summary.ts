import "server-only";
import { lastDebtPayments } from "@/lib/card-paid";
import type { SupabaseClient } from "@supabase/supabase-js";
import { catName, getDict, isLang } from "@/i18n";
import { numAccount, numTx } from "@/lib/data";
import { formatDay, monthRange, billPeriodsSince, periodKey } from "@/lib/dates";
import { billStatuses, byCategory, freeToSpend, monthFlow, totals, upcomingPayments } from "@/lib/finance";
import { isDebt, type Category } from "@/lib/types";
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
  // Para los diseños del widget: categorías, últimos 7 días y últimos movimientos
  const weekStart = new Date(Date.now() - 6 * 86_400_000);
  weekStart.setUTCHours(5, 0, 0, 0); // medianoche en Bogotá
  const [{ data: catRows }, { data: weekRows }, { data: recentRows }] = await Promise.all([
    db.from("categories").select("*").eq("user_id", userId),
    db
      .from("transactions")
      .select("amount, type, occurred_at")
      .eq("user_id", userId)
      .eq("type", "expense")
      .gte("occurred_at", weekStart.toISOString()),
    db
      .from("transactions")
      .select("amount, type, merchant, description, category_id, occurred_at")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(4),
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
    await lastDebtPayments(db, userId),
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
  const categories = (catRows ?? []) as Category[];

  // Gasto por día de los últimos 7 días (hora de Bogotá)
  const dayKey = (d: Date) => new Date(d.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86_400_000);
    const key = dayKey(d);
    const value = (weekRows ?? [])
      .filter((x) => dayKey(new Date(x.occurred_at as string)) === key)
      .reduce((sum, x) => sum + Number(x.amount), 0);
    const wd = new Date(`${key}T12:00:00`).toLocaleDateString(lang === "en" ? "en-US" : "es-CO", { weekday: "narrow" });
    return { label: wd.toUpperCase(), value };
  });
  const weekTotal = week.reduce((sum, x) => sum + x.value, 0);

  const cats = byCategory(txs, categories).slice(0, 4);
  const catTotal = byCategory(txs, categories).reduce((sum, c) => sum + c.value, 0);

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
    // ───── Datos para los diseños del widget ─────
    spentText: formatCOP(flow.expenses),
    incomeText: formatCOP(Math.max(flow.income, Number(profile?.monthly_income ?? 0))),
    upcomingList: upcoming.slice(0, 4).map((u) => ({
      label: u.label,
      amountText: u.amount ? formatCOP(u.amount) : "",
      inDays: u.inDays,
      inDaysText: u.inDays < 0 ? t.bills.overdue : t.common.inDays(u.inDays),
    })),
    topCats: cats.map((c) => ({
      name: c.id === "sin" ? t.common.noCategory : catName(c.name, t),
      color: c.color,
      valueText: formatCOP(c.value),
      pct: Math.round(percent(c.value, catTotal)),
    })),
    week,
    weekTotalText: formatCOP(weekTotal),
    accountsList: accounts
      .filter((a) => !isDebt(a.type))
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 4)
      .map((a) => ({ name: a.name, balanceText: formatCOP(a.balance), color: a.color ?? "#C6F24E" })),
    assets: tot.assets,
    debt: tot.debt,
    netWorth: tot.assets - tot.debt,
    netWorthText: formatCOP(tot.assets - tot.debt),
    recent: (recentRows ?? []).map((r) => ({
      label: String(r.merchant ?? r.description ?? catName(categories.find((c) => c.id === r.category_id)?.name, t)).slice(0, 28),
      amountText: (r.type === "income" ? "+" : r.type === "expense" ? "−" : "") + formatCOP(Number(r.amount)),
      type: r.type as string,
    })),
    words: {
      left: lang === "en" ? "left" : "libre",
      spentMonth: lang === "en" ? "Spent this month" : "Gastado este mes",
      week: lang === "en" ? "Last 7 days" : "Últimos 7 días",
      accounts: lang === "en" ? "Your accounts" : "Tus cuentas",
      categories: lang === "en" ? "Where it goes" : "En qué se va",
      recent: lang === "en" ? "Latest" : "Lo último",
      noUpcoming: lang === "en" ? "Nothing due soon 🎉" : "Nada por pagar pronto 🎉",
      nothing: lang === "en" ? "Nothing yet" : "Nada todavía",
      of: lang === "en" ? "of" : "de",
      netWorth: lang === "en" ? "Net worth" : "Patrimonio",
    },
    updatedAt: new Date().toISOString(),
  };
}
