// Cálculos del panel. Funciones puras, fáciles de probar.
import { bogotaToday, daysUntil, dueDateThisMonth, nextDateForDay, nextInstallmentDate } from "@/lib/dates";
import { isDebt, type Account, type BillPayment, type Category, type InstallmentPlan, type RecurringBill, type Transaction } from "@/lib/types";

export function totals(accounts: Account[]) {
  const assets = accounts.filter((a) => !isDebt(a.type)).reduce((s, a) => s + a.balance, 0);
  const debt = accounts.filter((a) => isDebt(a.type)).reduce((s, a) => s + Math.max(0, a.balance), 0);
  const byKind = {
    credit_card: sumType(accounts, "credit_card"),
    bnpl: sumType(accounts, "bnpl"),
    loan: sumType(accounts, "loan"),
  };
  return { assets, debt, net: assets - debt, byKind };
}

const sumType = (accounts: Account[], t: Account["type"]) =>
  accounts.filter((a) => a.type === t).reduce((s, a) => s + Math.max(0, a.balance), 0);

/**
 * Flujo del mes.
 *  • expenses: todo lo consumido (incluye compras con tarjeta/Addi). Es lo que muestran las gráficas.
 *  • cashExpenses: lo que salió de tu plata (cuentas de activo). Es lo que cuenta para "libre para gastar".
 *  • debtPayments: lo que ya abonaste a tarjetas y créditos este mes.
 * Transferencias propias no cuentan en ninguno.
 */
export function monthFlow(txs: Transaction[], accounts: Account[] = []) {
  const debtIds = new Set(accounts.filter((a) => isDebt(a.type)).map((a) => a.id));
  const sum = (f: (t: Transaction) => boolean) => txs.filter(f).reduce((s, t) => s + t.amount, 0);
  return {
    expenses: sum((t) => t.type === "expense"),
    cashExpenses: sum((t) => t.type === "expense" && !debtIds.has(t.account_id)),
    income: sum((t) => t.type === "income"),
    debtPayments: sum((t) => t.type === "debt_payment"),
  };
}

export function byCategory(txs: Transaction[], categories: Category[]) {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "expense") continue;
    const k = t.category_id ?? "sin";
    map.set(k, (map.get(k) ?? 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, value]) => {
      const c = categories.find((x) => x.id === id);
      return { id, name: c?.name ?? "Sin categoría", color: c?.color ?? "#9AA59F", icon: c?.icon ?? "circle", value };
    })
    .sort((a, b) => b.value - a.value);
}

/** Serie diaria acumulada del mes: gastos vs ingresos. */
export function dailySeries(txs: Transaction[], daysInMonth: number) {
  const days = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, gastos: 0, ingresos: 0 }));
  for (const t of txs) {
    const d = new Date(new Date(t.occurred_at).getTime() - 5 * 3_600_000).getUTCDate();
    if (t.type === "expense") days[d - 1].gastos += t.amount;
    if (t.type === "income") days[d - 1].ingresos += t.amount;
  }
  let g = 0;
  let i = 0;
  return days.map((x) => ({ day: x.day, gastos: (g += x.gastos), ingresos: (i += x.ingresos) }));
}

export interface UpcomingPayment {
  id: string;
  label: string;
  detail: string;
  amount: number | null;
  date: Date;
  inDays: number;
  kind: "card" | "plan" | "bill";
}

export interface BillStatus extends RecurringBill {
  dueDate: Date;
  inDays: number; // negativo = vencido
  paid: BillPayment | null;
}

/** Estado de cada pago fijo en el mes actual: pagado o pendiente, y cuántos días faltan. */
export function billStatuses(bills: RecurringBill[], payments: BillPayment[], period: string): BillStatus[] {
  const today = bogotaToday();
  return bills
    .filter((b) => b.is_active)
    .map((b) => {
      const dueDate = dueDateThisMonth(b.due_day);
      return {
        ...b,
        dueDate,
        inDays: daysUntil(dueDate, today),
        paid: payments.find((p) => p.bill_id === b.id && p.period === period) ?? null,
      };
    })
    .sort((a, b) => Number(!!a.paid) - Number(!!b.paid) || a.due_day - b.due_day);
}

/** Próximos pagos: fechas límite de tarjetas y cuotas de Addi/Sistecrédito/créditos. */
export function upcomingPayments(
  accounts: Account[],
  plans: InstallmentPlan[],
  horizonDays = 45,
  labels: { card: string; installment: (acc: string, n: number, total: number) => string; bill?: string } = {
    card: "Pago tarjeta",
    installment: (acc, n, total) => `${acc} · cuota ${n}/${total}`,
  },
  bills: BillStatus[] = [],
): UpcomingPayment[] {
  const out: UpcomingPayment[] = [];
  // Pagos fijos del mes que aún no se han pagado (incluye vencidos: inDays negativo)
  for (const b of bills) {
    if (b.paid) continue;
    out.push({ id: b.id, label: b.name, detail: labels.bill ?? "Pago fijo", amount: b.amount, date: b.dueDate, inDays: b.inDays, kind: "bill" });
  }
  for (const a of accounts) {
    if (a.type === "credit_card" && a.due_day && a.balance > 0) {
      const date = nextDateForDay(a.due_day);
      out.push({ id: a.id, label: a.name, detail: labels.card, amount: a.balance, date, inDays: daysUntil(date), kind: "card" });
    }
  }
  for (const p of plans) {
    if (p.status !== "active") continue;
    const date = nextInstallmentDate(p.first_due_date, p.installments_paid);
    const acc = accounts.find((a) => a.id === p.account_id);
    out.push({
      id: p.id,
      label: p.description,
      detail: labels.installment(acc?.name ?? "", p.installments_paid + 1, p.installments_total),
      amount: p.installment_amount,
      date,
      inDays: daysUntil(date),
      kind: "plan",
    });
  }
  return out.filter((x) => x.inDays <= horizonDays).sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Cuánto queda libre en el mes (vista de caja, para no quedarse corto):
 *   ingresos del mes (o el salario esperado si aún no llega)
 * − gastos pagados con tu plata
 * − abonos a deudas ya hechos
 * − pagos de tarjeta y cuotas que vencen antes de fin de mes.
 * Las compras con tarjeta no se restan dos veces: cuentan cuando pagas la tarjeta.
 */
export function freeToSpend(opts: {
  expectedIncome: number;
  income: number;
  cashExpenses: number;
  debtPayments: number;
  upcoming: UpcomingPayment[];
  daysLeft: number;
}) {
  const base = Math.max(opts.income, opts.expectedIncome);
  const committed = opts.upcoming
    .filter((u) => u.inDays < opts.daysLeft)
    .reduce((s, u) => s + (u.amount ?? 0), 0);
  const spent = opts.cashExpenses + opts.debtPayments;
  const free = base - spent - committed;
  return { base, spent, committed, free, perDay: opts.daysLeft > 0 ? free / opts.daysLeft : free };
}

export function remainingPlanDebt(p: InstallmentPlan) {
  return Math.max(0, (p.installments_total - p.installments_paid) * p.installment_amount);
}
