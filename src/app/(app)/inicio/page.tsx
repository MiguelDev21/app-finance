import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, ChevronRight } from "lucide-react";
import { DebtBars, MonthFlowChart, SpendingDonut } from "@/components/charts";
import { CategoryIcon, InstitutionBadge } from "@/components/icon";
import { TxRow } from "@/components/tx-row";
import { Badge, Card, CardHeader, EmptyState, Progress } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { loadBudgets, loadCore, loadMonth, loadPlans } from "@/lib/data";
import { formatDay, monthName, monthRange } from "@/lib/dates";
import { byCategory, dailySeries, freeToSpend, monthFlow, totals, upcomingPayments } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { isDebt } from "@/lib/types";

export const metadata = { title: "Inicio" };

export default async function Inicio() {
  const [{ profile, accounts, categories, institutions, myInstitutions }, txs, plans, budgets] = await Promise.all([
    loadCore(),
    loadMonth(),
    loadPlans(),
    loadBudgets(),
  ]);

  const { daysInMonth, today } = monthRange();
  const daysLeft = daysInMonth - today + 1;
  const t = totals(accounts);
  const flow = monthFlow(txs, accounts);
  const cats = byCategory(txs, categories);
  const upcoming = upcomingPayments(accounts, plans, 35);
  const free = freeToSpend({
    expectedIncome: Number(profile.monthly_income),
    income: flow.income,
    cashExpenses: flow.cashExpenses,
    debtPayments: flow.debtPayments,
    upcoming,
    daysLeft,
  });
  const usedPct = percent(free.spent + free.committed, free.base);
  const lowUse = new Set(myInstitutions.filter((m) => m.priority === "poco_uso").map((m) => m.institution_id));
  const assetAccounts = accounts.filter((a) => !isDebt(a.type) && !(lowUse.has(a.institution_id ?? "") && a.balance === 0));
  const debtAccounts = accounts.filter((a) => isDebt(a.type) && a.balance > 0);
  const review = txs.filter((x) => x.needs_review).length;
  const firstName = profile.full_name?.split(" ")[0];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted">Hola{firstName ? `, ${firstName}` : ""} 👋</p>
        <h1 className="text-2xl font-extrabold capitalize tracking-tight lg:text-3xl">{monthName()}</h1>
      </div>

      {review > 0 && (
        <Link href="/movimientos?revisar=1" className="flex items-center gap-3 rounded-2xl border border-debt/30 bg-debt/10 px-4 py-3 text-sm">
          <AlertTriangle className="size-5 text-debt" />
          <span className="flex-1">
            Tienes <b>{review}</b> movimiento{review > 1 ? "s" : ""} automático{review > 1 ? "s" : ""} por revisar.
          </span>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Hero: libre para gastar */}
        <section className="relative overflow-hidden rounded-card bg-hero p-6 text-hero-text lg:col-span-2">
          <p className="text-sm text-hero-text/70">Libre para gastar este mes</p>
          <p className={`mt-1 text-4xl font-extrabold tabular-nums tracking-tight sm:text-5xl ${free.free < 0 ? "text-[#FF8A8E]" : ""}`}>
            {formatCOP(free.free)}
          </p>
          <p className="mt-1 text-sm text-hero-text/70">
            ≈ {formatCOP(Math.max(0, free.perDay))} por día · quedan {daysLeft} días
          </p>
          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-brand" style={{ width: `${100 - usedPct}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
            <HeroStat label="Ingresos" value={free.base} />
            <HeroStat label="Ya salió" value={free.spent} />
            <HeroStat label="Por pagar" value={free.committed} />
          </div>
          <div aria-hidden className="pointer-events-none absolute -right-6 -top-6 flex items-end gap-2 opacity-20">
            <span className="h-16 w-6 rounded-full bg-brand" />
            <span className="h-24 w-6 rounded-full bg-brand" />
            <span className="h-32 w-6 rounded-full bg-brand" />
          </div>
        </section>

        {/* Patrimonio */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Card className="p-4">
            <p className="flex items-center gap-1 text-xs font-medium text-muted">
              <ArrowUpRight className="size-3.5 text-income" /> Tienes
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">{formatCOP(t.assets)}</p>
          </Card>
          <Link href="/deudas" className="block">
            <Card className="h-full p-4 transition hover:bg-surface-2">
              <p className="flex items-center gap-1 text-xs font-medium text-muted">
                <ArrowDownRight className="size-3.5 text-debt" /> Debes
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-debt">{formatCOP(t.debt)}</p>
            </Card>
          </Link>
          <Card className="col-span-2 p-4 lg:col-span-1">
            <p className="text-xs font-medium text-muted">Patrimonio neto</p>
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${t.net < 0 ? "text-expense" : ""}`}>{formatCOP(t.net)}</p>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Así va el mes" subtitle="Acumulado de ingresos y gastos" />
          <MonthFlowChart data={dailySeries(txs, daysInMonth)} />
        </Card>
        <Card>
          <CardHeader title="¿En qué se va?" action={<Link href="/presupuestos" className="text-sm font-semibold text-brand-text">Presupuestos</Link>} />
          <SpendingDonut data={cats} total={flow.expenses} />
          <ul className="mt-4 space-y-2">
            {cats.slice(0, 4).map((c) => {
              const b = budgets.find((x) => x.category_id === c.id);
              return (
                <li key={c.id} className="flex items-center gap-3">
                  <CategoryIcon name={c.icon} color={c.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="tabular-nums">{formatCOP(c.value)}</span>
                    </div>
                    {b && <Progress value={percent(c.value, b.amount)} tone={c.value > b.amount ? "expense" : "brand"} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title="Próximos pagos" subtitle="Tarjetas y cuotas" action={<CalendarClock className="size-5 text-muted" />} />
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted">Nada por pagar en las próximas semanas.</p>
          ) : (
            <ul className="space-y-3">
              {upcoming.slice(0, 5).map((u) => (
                <li key={u.id} className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 leading-none">
                    <span className="text-[10px] uppercase text-muted">{formatDay(u.date).split(" ")[1]}</span>
                    <span className="text-base font-extrabold">{u.date.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{u.label}</p>
                    <p className="truncate text-xs text-muted">{u.detail}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">{u.amount ? formatCOP(u.amount) : "—"}</p>
                    <Badge tone={u.inDays <= 3 ? "expense" : u.inDays <= 7 ? "debt" : "neutral"}>
                      {u.inDays === 0 ? "Hoy" : `en ${u.inDays} d`}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Tus cuentas" action={<Link href="/cuentas" className="text-sm font-semibold text-brand-text">Ver todas</Link>} />
          {assetAccounts.length === 0 ? (
            <p className="text-sm text-muted">Agrega tus cuentas en Cuentas.</p>
          ) : (
            <ul className="space-y-3">
              {assetAccounts.slice(0, 6).map((a) => {
                const inst = institutions.find((i) => i.id === a.institution_id);
                return (
                  <li key={a.id} className="flex items-center gap-3">
                    <InstitutionBadge name={inst?.name ?? a.name} color={a.color ?? inst?.color} size="sm" />
                    <span className="flex-1 truncate text-sm font-semibold">{a.name}</span>
                    <span className="text-sm font-bold tabular-nums">{formatCOP(a.balance)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Lo que debes" action={<Link href="/deudas" className="text-sm font-semibold text-brand-text">Detalle</Link>} />
          {debtAccounts.length === 0 ? (
            <p className="text-sm text-muted">Sin deudas registradas. 🎉</p>
          ) : (
            <DebtBars
              data={debtAccounts.map((a) => ({
                name: a.name,
                value: a.balance,
                color: a.color ?? institutions.find((i) => i.id === a.institution_id)?.color ?? "var(--debt)",
              }))}
            />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Últimos movimientos"
          action={<Link href="/movimientos" className="text-sm font-semibold text-brand-text">Ver todos</Link>}
        />
        {txs.length === 0 ? (
          <EmptyState
            title="Aún no hay movimientos este mes"
            text="Registra uno a mano o configura el atajo de Apple Pay para que se registren solos."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/movimientos/nuevo" className={buttonClass("brand")}>Registrar</Link>
                <Link href="/ajustes/atajos" className={buttonClass("outline")}>Configurar atajos</Link>
              </div>
            }
          />
        ) : (
          <div className="-mx-2">
            {txs.slice(0, 8).map((tx) => (
              <TxRow key={tx.id} tx={tx} accounts={accounts} categories={categories} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs text-hero-text/60">{label}</p>
      <p className="font-bold tabular-nums">{formatCOP(value)}</p>
    </div>
  );
}
