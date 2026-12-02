import Link from "next/link";
import { ArrowLeftRight, Banknote, ChevronRight, Plus, Star, TrendingUp } from "lucide-react";
import { addCashAccount, setDefaultAccount } from "@/app/actions/accounts";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { InstitutionBadge } from "@/components/icon";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import { totals } from "@/lib/finance";
import { formatCOP } from "@/lib/money";
import { isDebt, type Priority } from "@/lib/types";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.accounts.title };
}

const ORDER: Record<string, number> = { principal: 0, secundario: 1, poco_uso: 2 };

export default async function Cuentas() {
  const [{ accounts, institutions, myInstitutions, profile }, { t }] = await Promise.all([loadCore(), getT()]);
  const investments = accounts.filter((a) => a.type === "investment");
  const investTotal = investments.reduce((s, a) => s + a.balance, 0);
  const hasCash = accounts.some((a) => a.type === "cash");
  const assets = accounts
    .filter((a) => !isDebt(a.type) && a.type !== "investment")
    .map((a) => ({ a, prio: (myInstitutions.find((m) => m.institution_id === a.institution_id)?.priority ?? "principal") as Priority }))
    .sort((x, y) => ORDER[x.prio] - ORDER[y.prio] || y.a.balance - x.a.balance);
  const tot = totals(accounts);

  return (
    <div>
      <PageHeader
        title={t.accounts.title}
        subtitle={t.accounts.subtitle}
        action={
          <div className="flex gap-2">
            <Link href="/movimientos/nuevo?tipo=mover" className={buttonClass("outline")}>
              <ArrowLeftRight className="size-4" /> <span className="hidden sm:inline">{t.cash.move}</span>
            </Link>
            <Link href="/cuentas/nueva" className={buttonClass("brand")}>
              <Plus className="size-4" /> {t.accounts.add}
            </Link>
          </div>
        }
      />

      <Card className="mb-5 bg-hero text-hero-text">
        <p className="text-sm text-hero-text/70">{t.accounts.total}</p>
        <p className="mt-1 text-3xl font-extrabold tabular-nums">{formatCOP(tot.assets - investTotal)}</p>
        {investTotal > 0 && (
          <p className="mt-1 text-sm text-hero-text/70">{t.invest.plusInvested(formatCOP(investTotal))}</p>
        )}
      </Card>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {!hasCash && (
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-income/15 text-income">
                <Banknote className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-bold">{t.cash.addTitle}</p>
                <p className="text-xs text-muted">{t.cash.addText}</p>
              </div>
            </div>
            <form action={addCashAccount} className="mt-3 flex gap-2">
              <MoneyInput name="balance" className="flex-1" />
              <Button type="submit" variant="brand">{t.common.add}</Button>
            </form>
          </Card>
        )}
        <Link href="/inversiones" className="block">
          <Card className="flex h-full items-center gap-3 p-4 transition hover:bg-surface-2 active:scale-[0.99]">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/20 text-brand-text">
              <TrendingUp className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t.invest.title}</p>
              <p className="truncate text-xs text-muted">
                {investments.length ? t.invest.summary(investments.length, formatCOP(investTotal)) : t.invest.emptyShort}
              </p>
            </div>
            <ChevronRight className="size-5 text-muted" />
          </Card>
        </Link>
      </div>

      {assets.length === 0 ? (
        <EmptyState title={t.accounts.emptyTitle} text={t.accounts.emptyText} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {assets.map(({ a, prio }) => {
            const inst = institutions.find((i) => i.id === a.institution_id);
            const isDefault = profile.default_account_id === a.id;
            return (
              <Card key={a.id} className={`p-4 ${prio === "poco_uso" ? "opacity-70" : ""}`}>
                <div className="flex items-start gap-3">
                  <InstitutionBadge name={inst?.name ?? a.name} color={a.color ?? inst?.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{a.name}</p>
                    <p className="truncate text-xs text-muted">{t.accountType[a.type]}</p>
                  </div>
                  <Link href={`/cuentas/${a.id}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2" aria-label={t.accounts.editAria(a.name)}>
                    <ChevronRight className="size-5" />
                  </Link>
                </div>
                <p className="mt-4 text-2xl font-extrabold tabular-nums">{formatCOP(a.balance)}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge tone={prio === "principal" ? "brand" : "neutral"}>{t.priority[prio]}</Badge>
                  {isDefault ? (
                    <Badge tone="income">
                      <Star className="size-3" /> {t.accounts.default}
                    </Badge>
                  ) : (
                    <form action={setDefaultAccount}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-xs font-semibold text-muted underline-offset-2 hover:underline">{t.accounts.useDefault}</button>
                    </form>
                  )}
                  <span className="ml-auto flex items-center gap-3">
                    {a.type !== "cash" && (
                      <Link href={`/movimientos/nuevo?tipo=retiro&de=${a.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-text">
                        <Banknote className="size-3.5" /> {t.cash.withdraw}
                      </Link>
                    )}
                    <Link href={`/movimientos?cuenta=${a.id}`} className="text-xs font-semibold text-brand-text">
                      {t.accounts.seeTx}
                    </Link>
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
