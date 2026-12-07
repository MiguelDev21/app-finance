import Link from "next/link";
import { ChevronRight, CreditCard, HandCoins, Plus, ShoppingBag } from "lucide-react";
import { cancelPlan } from "@/app/actions/debts";
import { DebtBars } from "@/components/charts";
import { InstitutionBadge } from "@/components/icon";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Progress } from "@/components/ui/card";
import { BillsSection } from "@/components/bills-section";
import { loadBills, loadCore, loadPlans } from "@/lib/data";
import { cardNextDue, daysUntil, formatDay, nextInstallmentDate, periodKey } from "@/lib/dates";
import { lastDebtPayments } from "@/lib/card-paid";
import { billStatuses, remainingPlanDebt, totals } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import type { Account, InstallmentPlan, Institution } from "@/lib/types";
import { getDict, type Dict, type Lang } from "@/i18n";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.debts.title };
}

export default async function Deudas() {
  const period = periodKey();
  const [{ accounts, institutions, supabase }, plans, { t, lang }, billData] = await Promise.all([
    loadCore(),
    loadPlans(),
    getT(),
    loadBills(period),
  ]);
  const bills = billStatuses(billData.bills, billData.payments, period);
  const cardPaid = await lastDebtPayments(supabase);
  const d = t.debts;
  const tot = totals(accounts);
  const cards = accounts.filter((a) => a.type === "credit_card");
  const bnpl = accounts.filter((a) => a.type === "bnpl");
  const loans = accounts.filter((a) => a.type === "loan");
  const active = plans.filter((p) => p.status === "active");
  const monthlyInstallments = active.reduce((s, p) => s + p.installment_amount, 0);
  const colorOf = (a: Account) => a.color ?? institutions.find((i) => i.id === a.institution_id)?.color ?? "var(--debt)";

  return (
    <div className="space-y-5">
      <PageHeader title={d.title} subtitle={d.subtitle} />

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-card bg-hero p-6 text-hero-text lg:col-span-2">
          <p className="text-sm text-hero-text/70">{d.total}</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums">{formatCOP(tot.debt)}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Mini label={d.cards} value={tot.byKind.credit_card} />
            <Mini label={d.bnpl} value={tot.byKind.bnpl} />
            <Mini label={d.loans} value={tot.byKind.loan} />
            <Mini label={d.monthly} value={monthlyInstallments} />
          </div>
        </div>
        <Card className="grid grid-cols-1 gap-2">
          <p className="text-sm font-bold">{d.add}</p>
          <Link href="/cuentas/nueva?tipo=credit_card" className={buttonClass("outline", "md", "justify-start")}>
            <CreditCard className="size-4" /> {d.addCard}
          </Link>
          <Link href="/deudas/compra" className={buttonClass("outline", "md", "justify-start")}>
            <ShoppingBag className="size-4" /> {d.addPurchase}
          </Link>
          <Link href="/deudas/credito" className={buttonClass("outline", "md", "justify-start")}>
            <HandCoins className="size-4" /> {d.addLoan}
          </Link>
        </Card>
      </section>

      <BillsSection bills={bills} accounts={accounts} lang={lang} />

      {tot.debt > 0 && (
        <Card>
          <CardHeader title={d.whoOwe} />
          <DebtBars
            data={accounts
              .filter((a) => ["credit_card", "bnpl", "loan"].includes(a.type) && a.balance > 0)
              .sort((a, b) => b.balance - a.balance)
              .map((a) => ({ name: a.name, value: a.balance, color: colorOf(a) }))}
          />
        </Card>
      )}

      <Section t={t} title={d.cardsSection} empty={d.cardsEmpty} newHref="/cuentas/nueva?tipo=credit_card">
        {cards.map((a) => {
          const used = percent(a.balance, a.credit_limit ?? 0);
          const due = a.due_day ? cardNextDue(a.due_day, cardPaid[a.id]) : null;
          return (
            <DebtCard key={a.id} account={a} institutions={institutions} t={t}>
              {a.credit_limit ? (
                <>
                  <Progress value={used} tone={used > 80 ? "expense" : used > 50 ? "debt" : "brand"} />
                  <p className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>{d.usedPct(Math.round(used))}</span>
                    <span>{d.available(formatCOP(Math.max(0, a.credit_limit - a.balance)))}</span>
                  </p>
                </>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {a.statement_day && <Badge>{d.statement(a.statement_day)}</Badge>}
                {due && (
                  <Badge tone={daysUntil(due) <= 5 ? "expense" : "neutral"}>
                    {d.payOn(formatDay(due, lang), t.common.inDays(daysUntil(due)))}
                  </Badge>
                )}
                {a.interest_rate != null && <Badge>{a.interest_rate}% E.M.{a.auto_interest ? " · auto" : ""}</Badge>}
                {(a.handling_fee ?? 0) > 0 && <Badge>{d.fee(formatCOP(a.handling_fee ?? 0))}</Badge>}
              </div>
              <PlanList plans={active.filter((p) => p.account_id === a.id)} lang={lang} />
            </DebtCard>
          );
        })}
      </Section>

      <Section t={t} title={d.bnplSection} empty={d.bnplEmpty} newHref="/deudas/compra">
        {bnpl.map((a) => (
          <DebtCard key={a.id} account={a} institutions={institutions} t={t}>
            {a.credit_limit ? (
              <p className="text-xs text-muted">{d.availableLimit(formatCOP(Math.max(0, a.credit_limit - a.balance)))}</p>
            ) : null}
            <PlanList plans={active.filter((p) => p.account_id === a.id)} lang={lang} />
          </DebtCard>
        ))}
      </Section>

      <Section t={t} title={d.loansSection} empty={d.loansEmpty} newHref="/deudas/credito">
        {loans.map((a) => (
          <DebtCard key={a.id} account={a} institutions={institutions} t={t}>
            <PlanList plans={plans.filter((p) => p.account_id === a.id && p.status !== "cancelled")} lang={lang} />
          </DebtCard>
        ))}
      </Section>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs text-hero-text/60">{label}</p>
      <p className="font-bold tabular-nums">{formatCOP(value)}</p>
    </div>
  );
}

function Section({
  t,
  title,
  empty,
  newHref,
  children,
}: {
  t: Dict;
  title: string;
  empty: string;
  newHref: string;
  children: React.ReactNode[];
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <Link href={newHref} className="flex items-center gap-1 text-sm font-semibold text-brand-text">
          <Plus className="size-4" /> {t.debts.add}
        </Link>
      </div>
      {children.length === 0 ? (
        <EmptyState title={t.debts.nothing} text={empty} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">{children}</div>
      )}
    </section>
  );
}

function DebtCard({
  account,
  institutions,
  t,
  children,
}: {
  account: Account;
  institutions: Institution[];
  t: Dict;
  children: React.ReactNode;
}) {
  const inst = institutions.find((i) => i.id === account.institution_id);
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-3">
        <InstitutionBadge name={inst?.name ?? account.name} color={account.color ?? inst?.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">
            {account.name}
            {account.last4 && <span className="ml-1 text-sm font-medium text-muted">••{account.last4}</span>}
          </p>
          <p className="text-xl font-extrabold tabular-nums text-debt">{formatCOP(account.balance)}</p>
        </div>
        <Link href={`/cuentas/${account.id}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2" aria-label={t.common.edit}>
          <ChevronRight className="size-5" />
        </Link>
      </div>
      {children}
      <Link
        href={`/movimientos/nuevo?pagar=${account.id}`}
        className={buttonClass("outline", "sm", "mt-3 w-full")}
      >
        {t.debts.registerPayment}
      </Link>
    </Card>
  );
}

function PlanList({ plans, lang }: { plans: InstallmentPlan[]; lang: Lang }) {
  if (!plans.length) return null;
  const t = getDict(lang);
  return (
    <ul className="mt-3 space-y-2 border-t border-border pt-3">
      {plans.map((p) => {
        const next = nextInstallmentDate(p.first_due_date, p.installments_paid);
        return (
          <li key={p.id} className="rounded-2xl bg-surface-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{p.description}</p>
                <p className="text-xs text-muted">
                  {t.debts.installmentOf(t.planKind[p.kind], Math.min(p.installments_paid + 1, p.installments_total), p.installments_total)}
                  {p.status === "active" ? t.debts.next(formatDay(next, lang)) : ""}
                </p>
              </div>
              {p.status === "paid" ? (
                <Badge tone="income">{t.debts.paid}</Badge>
              ) : (
                <span className="text-sm font-bold tabular-nums">{formatCOP(p.installment_amount)}</span>
              )}
            </div>
            <div className="mt-2">
              <Progress value={percent(p.installments_paid, p.installments_total)} tone="income" />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>{t.debts.remaining(formatCOP(remainingPlanDebt(p)))}</span>
              {p.status === "active" && (
                <form action={cancelPlan}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="hover:text-expense">{t.debts.removePlan}</button>
                </form>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
