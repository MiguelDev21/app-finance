import Link from "next/link";
import { ChevronRight, Plus, Star } from "lucide-react";
import { setDefaultAccount } from "@/app/actions/accounts";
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
  const assets = accounts
    .filter((a) => !isDebt(a.type))
    .map((a) => ({ a, prio: (myInstitutions.find((m) => m.institution_id === a.institution_id)?.priority ?? "principal") as Priority }))
    .sort((x, y) => ORDER[x.prio] - ORDER[y.prio] || y.a.balance - x.a.balance);
  const tot = totals(accounts);

  return (
    <div>
      <PageHeader
        title={t.accounts.title}
        subtitle={t.accounts.subtitle}
        action={
          <Link href="/cuentas/nueva" className={buttonClass("brand")}>
            <Plus className="size-4" /> {t.accounts.add}
          </Link>
        }
      />

      <Card className="mb-5 bg-hero text-hero-text">
        <p className="text-sm text-hero-text/70">{t.accounts.total}</p>
        <p className="mt-1 text-3xl font-extrabold tabular-nums">{formatCOP(tot.assets)}</p>
      </Card>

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
                  <Link href={`/movimientos?cuenta=${a.id}`} className="ml-auto text-xs font-semibold text-brand-text">
                    {t.accounts.seeTx}
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
