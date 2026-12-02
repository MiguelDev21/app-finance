import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Pencil, Plus, TrendingUp } from "lucide-react";
import { InstitutionBadge } from "@/components/icon";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Progress } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { daysUntil, formatDay, monthRange } from "@/lib/dates";
import { investStats } from "@/lib/finance";
import { loadCore, loadInvestFlows } from "@/lib/data";
import { formatCOP, percent } from "@/lib/money";
import { GoalForm, ValueForm } from "./forms";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.invest.title };
}

export default async function Inversiones() {
  const [{ accounts, institutions, profile }, { t, lang }] = await Promise.all([loadCore(), getT()]);
  const inv = accounts.filter((a) => a.type === "investment");
  const flows = await loadInvestFlows(inv.map((a) => a.id));
  const { start } = monthRange();
  const st = investStats(accounts, flows, start);
  const goal = Number(profile.invest_goal ?? 0);
  const i = t.invest;
  const sign = (n: number) => (n >= 0 ? "+" : "−");

  return (
    <div>
      <PageHeader
        title={i.title}
        subtitle={i.subtitle}
        action={
          <Link href="/cuentas/nueva?tipo=investment" className={buttonClass("brand")}>
            <Plus className="size-4" /> {i.add}
          </Link>
        }
      />

      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        <Card className="bg-hero text-hero-text lg:col-span-2">
          <p className="text-sm text-hero-text/70">{i.valueToday}</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums">{formatCOP(st.value)}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-hero-text/70">{i.contributed}</p>
              <p className="font-bold tabular-nums">{formatCOP(st.contributed)}</p>
            </div>
            <div>
              <p className="text-hero-text/70">{i.gain}</p>
              <p className={`font-bold tabular-nums ${st.gain >= 0 ? "text-brand" : "text-expense"}`}>
                {sign(st.gain)} {formatCOP(Math.abs(st.gain))}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <p className="text-sm font-semibold">{i.goalTitle}</p>
          {goal > 0 ? (
            <>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {formatCOP(Math.max(0, st.thisMonth))} <span className="text-sm font-semibold text-muted">/ {formatCOP(goal)}</span>
              </p>
              <div className="mt-2">
                <Progress value={percent(Math.max(0, st.thisMonth), goal)} tone={st.thisMonth >= goal ? "income" : "brand"} />
              </div>
              <p className="mt-1.5 text-xs text-muted">{st.thisMonth >= goal ? i.goalDone : i.goalLeft(formatCOP(goal - Math.max(0, st.thisMonth)))}</p>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted">{i.goalEmpty}</p>
          )}
          <GoalForm goal={goal} />
        </Card>
      </div>

      {inv.length === 0 ? (
        <EmptyState
          title={i.emptyTitle}
          text={i.emptyText}
          action={
            <Link href="/cuentas/nueva?tipo=investment" className={buttonClass("brand")}>
              <Plus className="size-4" /> {i.add}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {st.items.map(({ account: a, contributed, gain, gainPct }) => {
            const inst = institutions.find((x) => x.id === a.institution_id);
            const left = a.maturity_date ? daysUntil(new Date(`${a.maturity_date}T12:00:00`)) : null;
            return (
              <Card key={a.id} className="p-4">
                <div className="flex items-start gap-3">
                  <InstitutionBadge name={inst?.name ?? a.name} color={a.color ?? inst?.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{a.name}</p>
                    <p className="truncate text-xs text-muted">
                      {i.kinds[a.invest_kind ?? "otro"]}
                      {a.interest_rate ? ` · ${i.rateShort(a.interest_rate)}` : ""}
                    </p>
                  </div>
                  <Link href={`/cuentas/${a.id}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2" aria-label={t.common.edit}>
                    <Pencil className="size-4" />
                  </Link>
                </div>

                <p className="mt-4 text-2xl font-extrabold tabular-nums">{formatCOP(a.balance)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">{i.contributedShort(formatCOP(contributed))}</span>
                  <Badge tone={gain >= 0 ? "income" : "expense"}>
                    <TrendingUp className="size-3" /> {sign(gain)} {formatCOP(Math.abs(gain))}
                    {contributed > 0 ? ` (${gainPct.toFixed(1)}%)` : ""}
                  </Badge>
                </div>
                {a.maturity_date && left !== null && (
                  <p className={`mt-2 flex items-center gap-1.5 text-xs ${left <= 7 ? "font-semibold text-debt" : "text-muted"}`}>
                    <CalendarClock className="size-3.5" />
                    {left < 0 ? i.matured(formatDay(`${a.maturity_date}T12:00:00`, lang)) : i.maturesIn(formatDay(`${a.maturity_date}T12:00:00`, lang), left)}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link href={`/movimientos/nuevo?tipo=mover&a=${a.id}`} className={buttonClass("brand", "sm", "w-full")}>
                    <ArrowDownLeft className="size-4" /> {i.contribute}
                  </Link>
                  <Link href={`/movimientos/nuevo?tipo=mover&de=${a.id}`} className={buttonClass("outline", "sm", "w-full")}>
                    <ArrowUpRight className="size-4" /> {i.withdraw}
                  </Link>
                </div>
                <ValueForm id={a.id} value={a.balance} />
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-muted">{i.footnote}</p>
    </div>
  );
}
