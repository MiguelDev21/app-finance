import Link from "next/link";
import { lastDebtPayments } from "@/lib/card-paid";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, ChevronRight, CreditCard } from "lucide-react";
import { DebtBars, MonthFlowChart, SpendingDonut } from "@/components/charts";
import { CategoryIcon, InstitutionBadge } from "@/components/icon";
import { TxRow } from "@/components/tx-row";
import { Badge, Card, CardHeader, EmptyState, Progress } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { loadBills, loadBudgets, loadCore, loadMonth, loadPlans, pendingCount, requireUser } from "@/lib/data";
import { applyCardCharges } from "@/lib/card-charges";
import { createAdminClient } from "@/lib/supabase/server";
import { formatDay, monthName, monthRange, periodKey, dayOfMonth, monthShort } from "@/lib/dates";
import { billStatuses, byCategory, dailySeries, freeToSpend, monthFlow, totals, upcomingPayments } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { isDebt } from "@/lib/types";
import { catName } from "@/i18n";
import { Rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";
import { AgentCard } from "@/components/agent/agent-card";
import { aiAvailable } from "@/lib/ai/llm";
import { agentAlerts } from "@/lib/ai/alerts";
import { todayCO } from "@/lib/ai/assistant";

export const maxDuration = 60;

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.nav.home };
}

export default async function Inicio() {
  const period = periodKey();
  // Cargos del mes de las tarjetas (cuota de manejo / intereses), por si el cron diario no ha corrido.
  // Si ya se cobraron, no hace nada. Nunca bloquea el inicio.
  try {
    const { user } = await requireUser();
    await applyCardCharges(createAdminClient(), user.id);
  } catch {
    /* sin migración 0011 o sin service role: se ignora */
  }
  const [{ supabase, profile, accounts, categories, institutions, myInstitutions }, txs, plans, budgets, { t, lang }, billData] =
    await Promise.all([loadCore(), loadMonth(), loadPlans(), loadBudgets(), getT(), loadBills(period)]);
  const bills = billStatuses(billData.bills, billData.payments, period);
  // Tarjetas de Wallet detectadas sin vincular (si la migración 0003 no está, simplemente da 0)
  const { count: unlinkedCards } = await supabase
    .from("wallet_cards")
    .select("id", { count: "exact", head: true })
    .is("account_id", null);

  const cardPaid = await lastDebtPayments(supabase);
  const { daysInMonth, today } = monthRange();
  const daysLeft = daysInMonth - today + 1;
  const tot = totals(accounts);
  const flow = monthFlow(txs, accounts);
  const cats = byCategory(txs, categories).map((c) => ({ ...c, name: catName(c.name, t) }));
  const upcoming = upcomingPayments(
    accounts,
    plans,
    35,
    { card: t.home.cardPayment, installment: t.home.installment, bill: t.bills.label },
    bills,
    cardPaid,
  );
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
  const review = await pendingCount();
  const firstName = profile.full_name?.split(" ")[0];
  const { data: tipRow } = await supabase.from("agent_messages").select("content").eq("kind", "tip").eq("day", todayCO()).maybeSingle();
  const aiOn = (profile as { ai_enabled?: boolean }).ai_enabled !== false && aiAvailable();
  const alerts = agentAlerts(
    upcoming.map((u) => ({
      label: u.label,
      amountText: u.amount ? formatCOP(u.amount) : "",
      inDays: u.inDays,
      inDaysText: u.inDays < 0 ? t.bills.overdue : t.common.inDays(u.inDays),
      kind: u.kind,
    })),
    0, // Pendientes ya tiene su propio aviso en el inicio
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted">{t.home.hello(firstName)}</p>
        <h1 className="text-2xl font-extrabold capitalize tracking-tight lg:text-3xl">{monthName(new Date(), lang)}</h1>
      </div>

      <AgentCard initialTip={(tipRow?.content as string) ?? null} alerts={alerts} aiOn={aiOn} />

      {review > 0 && (
        <Link href="/pendientes" className="flex items-center gap-3 rounded-2xl border border-debt/30 bg-debt/10 px-4 py-3 text-sm">
          <AlertTriangle className="size-5 text-debt" />
          <span className="flex-1">
            <Rich text={t.inbox.banner(review)} />
          </span>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      )}

      {(unlinkedCards ?? 0) > 0 && (
        <Link href="/ajustes/tarjetas" className="flex items-center gap-3 rounded-2xl border border-brand/50 bg-brand/15 px-4 py-3 text-sm">
          <CreditCard className="size-5 text-brand-text" />
          <span className="flex-1">{t.walletCards.pending(unlinkedCards ?? 0)}</span>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Hero: libre para gastar */}
        <section className="relative overflow-hidden rounded-card bg-hero p-6 text-hero-text lg:col-span-2">
          <p className="text-sm text-hero-text/70">{t.home.freeToSpend}</p>
          <p className={`mt-1 text-4xl font-extrabold tabular-nums tracking-tight sm:text-5xl ${free.free < 0 ? "text-[#FF8A8E]" : ""}`}>
            {formatCOP(free.free)}
          </p>
          <p className="mt-1 text-sm text-hero-text/70">
            {t.home.perDay(formatCOP(Math.max(0, free.perDay)), daysLeft)}
          </p>
          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-brand" style={{ width: `${100 - usedPct}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
            <HeroStat label={t.home.income} value={free.base} />
            <HeroStat label={t.home.spent} value={free.spent} />
            <HeroStat label={t.home.toPay} value={free.committed} />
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
              <ArrowUpRight className="size-3.5 text-income" /> {t.home.youHave}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">{formatCOP(tot.assets)}</p>
          </Card>
          <Link href="/deudas" className="block">
            <Card className="h-full p-4 transition hover:bg-surface-2">
              <p className="flex items-center gap-1 text-xs font-medium text-muted">
                <ArrowDownRight className="size-3.5 text-debt" /> {t.home.youOwe}
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-debt">{formatCOP(tot.debt)}</p>
            </Card>
          </Link>
          <Card className="col-span-2 p-4 lg:col-span-1">
            <p className="text-xs font-medium text-muted">{t.home.netWorth}</p>
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${tot.net < 0 ? "text-expense" : ""}`}>{formatCOP(tot.net)}</p>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t.home.monthFlow} subtitle={t.home.monthFlowSub} />
          <MonthFlowChart data={dailySeries(txs, daysInMonth)} />
        </Card>
        <Card>
          <CardHeader title={t.home.whereGoes} action={<Link href="/presupuestos" className="text-sm font-semibold text-brand-text">{t.nav.budgets}</Link>} />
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
          <CardHeader title={t.home.upcoming} subtitle={t.home.upcomingSub} action={<Link href="/deudas#fijos" aria-label={t.bills.section}><CalendarClock className="size-5 text-muted" /></Link>} />
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted">{t.home.nothingDue}</p>
          ) : (
            <ul className="space-y-3">
              {upcoming.slice(0, 5).map((u) => (
                <li key={u.id} className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 leading-none">
                    <span className="text-[10px] font-semibold uppercase text-muted">{monthShort(u.date, lang)}</span>
                    <span className="text-base font-extrabold">{dayOfMonth(u.date)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{u.label}</p>
                    <p className="truncate text-xs text-muted">{u.detail}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">{u.amount ? formatCOP(u.amount) : "—"}</p>
                    <Badge tone={u.inDays <= 3 ? "expense" : u.inDays <= 7 ? "debt" : "neutral"}>
                      {u.inDays < 0 ? t.bills.overdue : t.common.inDays(u.inDays)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={t.home.yourAccounts} action={<Link href="/cuentas" className="text-sm font-semibold text-brand-text">{t.common.seeAll}</Link>} />
          {assetAccounts.length === 0 ? (
            <p className="text-sm text-muted">{t.home.addAccountsHint}</p>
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
          <CardHeader title={t.home.whatYouOwe} action={<Link href="/deudas" className="text-sm font-semibold text-brand-text">{t.common.details}</Link>} />
          {debtAccounts.length === 0 ? (
            <p className="text-sm text-muted">{t.home.noDebts}</p>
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
          title={t.home.latest}
          action={<Link href="/movimientos" className="text-sm font-semibold text-brand-text">{t.common.seeAll}</Link>}
        />
        {txs.length === 0 ? (
          <EmptyState
            title={t.home.emptyTitle}
            text={t.home.emptyText}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/movimientos/nuevo" className={buttonClass("brand")}>{t.common.register}</Link>
                <Link href="/ajustes/atajos" className={buttonClass("outline")}>{t.home.setupShortcuts}</Link>
              </div>
            }
          />
        ) : (
          <div className="-mx-2">
            {txs.slice(0, 8).map((tx) => (
              <TxRow key={tx.id} tx={tx} accounts={accounts} categories={categories} lang={lang} />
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
