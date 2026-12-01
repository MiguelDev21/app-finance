import Link from "next/link";
import { ChevronRight, CreditCard, HandCoins, Plus, ShoppingBag } from "lucide-react";
import { cancelPlan } from "@/app/actions/debts";
import { DebtBars } from "@/components/charts";
import { InstitutionBadge } from "@/components/icon";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Progress } from "@/components/ui/card";
import { loadCore, loadPlans } from "@/lib/data";
import { daysUntil, formatDay, nextDateForDay, nextInstallmentDate } from "@/lib/dates";
import { remainingPlanDebt, totals } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { PLAN_KIND_LABEL, type Account, type InstallmentPlan, type Institution } from "@/lib/types";

export const metadata = { title: "Deudas" };

export default async function Deudas() {
  const [{ accounts, institutions }, plans] = await Promise.all([loadCore(), loadPlans()]);
  const t = totals(accounts);
  const cards = accounts.filter((a) => a.type === "credit_card");
  const bnpl = accounts.filter((a) => a.type === "bnpl");
  const loans = accounts.filter((a) => a.type === "loan");
  const active = plans.filter((p) => p.status === "active");
  const monthlyInstallments = active.reduce((s, p) => s + p.installment_amount, 0);
  const colorOf = (a: Account) => a.color ?? institutions.find((i) => i.id === a.institution_id)?.color ?? "var(--debt)";

  return (
    <div className="space-y-5">
      <PageHeader title="Deudas" subtitle="Tarjetas, compras a cuotas y créditos" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-card bg-hero p-6 text-hero-text lg:col-span-2">
          <p className="text-sm text-hero-text/70">Debes en total</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums">{formatCOP(t.debt)}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Mini label="Tarjetas" value={t.byKind.credit_card} />
            <Mini label="Addi / Sistecrédito" value={t.byKind.bnpl} />
            <Mini label="Créditos" value={t.byKind.loan} />
            <Mini label="Cuotas al mes" value={monthlyInstallments} />
          </div>
        </div>
        <Card className="grid grid-cols-1 gap-2">
          <p className="text-sm font-bold">Agregar</p>
          <Link href="/cuentas/nueva?tipo=credit_card" className={buttonClass("outline", "md", "justify-start")}>
            <CreditCard className="size-4" /> Tarjeta de crédito
          </Link>
          <Link href="/deudas/compra" className={buttonClass("outline", "md", "justify-start")}>
            <ShoppingBag className="size-4" /> Compra a cuotas (Addi, Sistecrédito, TC)
          </Link>
          <Link href="/deudas/credito" className={buttonClass("outline", "md", "justify-start")}>
            <HandCoins className="size-4" /> Crédito en efectivo
          </Link>
        </Card>
      </section>

      {t.debt > 0 && (
        <Card>
          <CardHeader title="¿A quién le debes?" />
          <DebtBars
            data={accounts
              .filter((a) => ["credit_card", "bnpl", "loan"].includes(a.type) && a.balance > 0)
              .sort((a, b) => b.balance - a.balance)
              .map((a) => ({ name: a.name, value: a.balance, color: colorOf(a) }))}
          />
        </Card>
      )}

      <Section title="Tarjetas de crédito" empty="Agrega tus tarjetas para ver cupo usado y fechas de pago." newHref="/cuentas/nueva?tipo=credit_card">
        {cards.map((a) => {
          const used = percent(a.balance, a.credit_limit ?? 0);
          const due = a.due_day ? nextDateForDay(a.due_day) : null;
          return (
            <DebtCard key={a.id} account={a} institutions={institutions}>
              {a.credit_limit ? (
                <>
                  <Progress value={used} tone={used > 80 ? "expense" : used > 50 ? "debt" : "brand"} />
                  <p className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>{Math.round(used)}% del cupo</span>
                    <span>Disponible {formatCOP(Math.max(0, a.credit_limit - a.balance))}</span>
                  </p>
                </>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {a.statement_day && <Badge>Corte día {a.statement_day}</Badge>}
                {due && (
                  <Badge tone={daysUntil(due) <= 5 ? "expense" : "neutral"}>
                    Pago {formatDay(due)} · {daysUntil(due) === 0 ? "hoy" : `en ${daysUntil(due)} d`}
                  </Badge>
                )}
                {a.interest_rate != null && <Badge>{a.interest_rate}% E.M.</Badge>}
              </div>
              <PlanList plans={active.filter((p) => p.account_id === a.id)} />
            </DebtCard>
          );
        })}
      </Section>

      <Section title="Addi, Sistecrédito y compras a cuotas" empty="Registra tus compras a cuotas para saber cuánto te falta." newHref="/deudas/compra">
        {bnpl.map((a) => (
          <DebtCard key={a.id} account={a} institutions={institutions}>
            {a.credit_limit ? (
              <p className="text-xs text-muted">Cupo disponible {formatCOP(Math.max(0, a.credit_limit - a.balance))}</p>
            ) : null}
            <PlanList plans={active.filter((p) => p.account_id === a.id)} />
          </DebtCard>
        ))}
      </Section>

      <Section title="Créditos en efectivo" empty="¿Tienes un préstamo de libre inversión o un crédito rápido? Regístralo aquí." newHref="/deudas/credito">
        {loans.map((a) => (
          <DebtCard key={a.id} account={a} institutions={institutions}>
            <PlanList plans={plans.filter((p) => p.account_id === a.id && p.status !== "cancelled")} />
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

function Section({ title, empty, newHref, children }: { title: string; empty: string; newHref: string; children: React.ReactNode[] }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <Link href={newHref} className="flex items-center gap-1 text-sm font-semibold text-brand-text">
          <Plus className="size-4" /> Agregar
        </Link>
      </div>
      {children.length === 0 ? (
        <EmptyState title="Nada por aquí" text={empty} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">{children}</div>
      )}
    </section>
  );
}

function DebtCard({ account, institutions, children }: { account: Account; institutions: Institution[]; children: React.ReactNode }) {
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
        <Link href={`/cuentas/${account.id}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2" aria-label="Editar">
          <ChevronRight className="size-5" />
        </Link>
      </div>
      {children}
      <Link
        href={`/movimientos/nuevo?pagar=${account.id}`}
        className={buttonClass("outline", "sm", "mt-3 w-full")}
      >
        Registrar pago
      </Link>
    </Card>
  );
}

function PlanList({ plans }: { plans: InstallmentPlan[] }) {
  if (!plans.length) return null;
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
                  {PLAN_KIND_LABEL[p.kind]} · cuota {Math.min(p.installments_paid + 1, p.installments_total)}/{p.installments_total}
                  {p.status === "active" ? ` · próxima ${formatDay(next)}` : ""}
                </p>
              </div>
              {p.status === "paid" ? (
                <Badge tone="income">Pagado</Badge>
              ) : (
                <span className="text-sm font-bold tabular-nums">{formatCOP(p.installment_amount)}</span>
              )}
            </div>
            <div className="mt-2">
              <Progress value={percent(p.installments_paid, p.installments_total)} tone="income" />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>Te faltan {formatCOP(remainingPlanDebt(p))}</span>
              {p.status === "active" && (
                <form action={cancelPlan}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="hover:text-expense">Quitar plan</button>
                </form>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
