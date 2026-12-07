// Cálculos del panel. Funciones puras, fáciles de probar.
import { bogotaYearMonth, calDate, cardNextDue, dateInMonth, daysUntil, monthIndex, nextInstallmentDate, parsePeriod, periodOfIndex } from "@/lib/dates";
import { FREQ_MONTHS, isDebt, type Account, type BillPayment, type Category, type InstallmentPlan, type RecurringBill, type Transaction } from "@/lib/types";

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
  /** Periodo que se marca al pagar ("2026-12", "2026-12-1"…). */
  period: string;
  /** Cuándo toca el siguiente después de este. */
  nextDate: Date;
  /** Cuenta para el resumen "del mes" (vence este mes, está vencido o se pagó este mes). */
  thisMonth: boolean;
}

/**
 * Ciclo actual de un pago fijo según su frecuencia.
 *  • Mensual, bimestral, trimestral, semestral, anual: vence cada N meses contando desde start_period.
 *    Si el ciclo actual ya está pagado y el siguiente vence en ≤ 31 días, se muestra el siguiente
 *    (así se puede pagar por adelantado, p. ej. la matrícula del semestre).
 *  • Quincenal: dos pagos por mes (due_day y due_day2), periodos "YYYY-MM-1" y "YYYY-MM-2".
 */
export function billCycle(b: RecurringBill, payments: BillPayment[], now = new Date()) {
  const { year, month, day } = bogotaYearMonth(now);
  const today = calDate(year, month - 1, day);
  const cur = monthIndex(year, month);
  const paidFor = (period: string) => payments.find((p) => p.bill_id === b.id && p.period === period) ?? null;
  const freq = b.frequency ?? "monthly";

  if (freq === "biweekly") {
    const a = b.due_day;
    const c = b.due_day2 ?? Math.min(a + 15, 30);
    const [lo, hi] = a <= c ? [a, c] : [c, a];
    const ym = periodOfIndex(cur);
    const first = { period: `${ym}-1`, dueDate: dateInMonth(cur, lo), nextDate: dateInMonth(cur, hi) };
    const second = { period: `${ym}-2`, dueDate: dateInMonth(cur, hi), nextDate: dateInMonth(cur + 1, lo) };
    const pick = !paidFor(first.period) ? first : second;
    const paid = paidFor(pick.period);
    return { ...pick, paid, inDays: daysUntil(pick.dueDate, today), thisMonth: true };
  }

  const n = FREQ_MONTHS[freq] ?? 1;
  const start = parsePeriod(b.start_period) ?? cur;
  const diff = cur - start;
  let dueIdx = diff < 0 ? start : start + Math.floor(diff / n) * n;
  let paid = paidFor(periodOfIndex(dueIdx));
  if (paid && n > 1 && daysUntil(dateInMonth(dueIdx + n, b.due_day), today) <= 31) {
    dueIdx += n;
    paid = paidFor(periodOfIndex(dueIdx));
  }
  const dueDate = dateInMonth(dueIdx, b.due_day);
  return {
    period: periodOfIndex(dueIdx),
    dueDate,
    nextDate: dateInMonth(dueIdx + n, b.due_day),
    paid,
    inDays: daysUntil(dueDate, today),
    thisMonth: paid ? dueIdx === cur || new Date(paid.paid_at) >= new Date(`${periodOfIndex(cur)}-01T00:00:00-05:00`) : dueIdx <= cur,
  };
}

/** Estado de cada pago fijo: pagado o pendiente, cuántos días faltan y cuándo es el siguiente. */
export function billStatuses(bills: RecurringBill[], payments: BillPayment[], _period?: string): BillStatus[] {
  return bills
    .filter((b) => b.is_active)
    .map((b) => ({ ...b, ...billCycle(b, payments) }))
    .sort(
      (a, b) =>
        Number(!a.thisMonth) - Number(!b.thisMonth) ||
        Number(!!a.paid) - Number(!!b.paid) ||
        a.dueDate.getTime() - b.dueDate.getTime(),
    );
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
  /** Último pago a cada tarjeta (id → fecha): si ya pagaste este ciclo, la fecha pasa al otro mes */
  cardPaid: Record<string, string> = {},
): UpcomingPayment[] {
  const out: UpcomingPayment[] = [];
  // Pagos fijos del mes que aún no se han pagado (incluye vencidos: inDays negativo)
  for (const b of bills) {
    if (b.paid) continue;
    out.push({ id: b.id, label: b.name, detail: labels.bill ?? "Pago fijo", amount: b.amount, date: b.dueDate, inDays: b.inDays, kind: "bill" });
  }
  for (const a of accounts) {
    if (a.type === "credit_card" && a.due_day && a.balance > 0) {
      const date = cardNextDue(a.due_day, cardPaid[a.id]);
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

/**
 * Inversiones: lo aportado (saldo inicial + lo que moviste hacia ella − lo que sacaste),
 * el valor de hoy (saldo) y la ganancia. También cuánto invertiste este mes (para la meta).
 */
export function investStats(accounts: Account[], flows: Transaction[], monthStart: Date) {
  const inv = accounts.filter((a) => a.type === "investment");
  const ids = new Set(inv.map((a) => a.id));
  const items = inv.map((a) => {
    const inflow = flows.filter((t) => t.to_account_id === a.id && !ids.has(t.account_id)).reduce((s, t) => s + t.amount, 0);
    const outflow = flows.filter((t) => t.account_id === a.id && !ids.has(t.to_account_id ?? "")).reduce((s, t) => s + t.amount, 0);
    const contributed = (a.invested_base ?? 0) + inflow - outflow;
    const gain = a.balance - contributed;
    return { account: a, contributed, value: a.balance, gain, gainPct: contributed > 0 ? (gain / contributed) * 100 : 0 };
  });
  const thisMonth = flows
    .filter((t) => new Date(t.occurred_at) >= monthStart)
    .reduce((s, t) => {
      const into = t.to_account_id ? ids.has(t.to_account_id) : false;
      const outOf = ids.has(t.account_id);
      return into && !outOf ? s + t.amount : outOf && !into ? s - t.amount : s;
    }, 0);
  return {
    items,
    contributed: items.reduce((s, x) => s + x.contributed, 0),
    value: items.reduce((s, x) => s + x.value, 0),
    gain: items.reduce((s, x) => s + x.gain, 0),
    thisMonth,
  };
}
