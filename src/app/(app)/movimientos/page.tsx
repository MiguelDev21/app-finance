import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { TxRow } from "@/components/tx-row";
import { buttonClass } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { loadCore, loadMonth } from "@/lib/data";
import { bogotaYearMonth, monthName } from "@/lib/dates";
import { monthFlow } from "@/lib/finance";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/cn";
import type { Transaction } from "@/lib/types";
import { getT } from "@/i18n/server";
import { formatLongDay } from "@/lib/dates";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.tx.listTitle };
}

const FILTERS = ["todos", "expense", "income", "debt_payment", "transfer"] as const;

export default async function Movimientos({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; tipo?: string; revisar?: string; cuenta?: string }>;
}) {
  const sp = await searchParams;
  const now = bogotaYearMonth();
  const [y, m] = (sp.mes ?? `${now.year}-${now.month}`).split("-").map(Number);
  const ref = new Date(Date.UTC(y, m - 1, 15, 12));
  const [{ accounts, categories }, all, { t, lang }] = await Promise.all([loadCore(), loadMonth(ref), getT()]);

  let txs = all;
  // "Transferencias" = movimientos entre tus cuentas + lo que le enviaste a otras personas
  const transferCat = categories.find((c) => c.name === "Transferencias" && c.kind === "expense")?.id;
  if (sp.tipo === "transfer") txs = txs.filter((t) => t.type === "transfer" || (!!transferCat && t.category_id === transferCat));
  else if (sp.tipo && sp.tipo !== "todos") txs = txs.filter((t) => t.type === sp.tipo);
  if (sp.revisar) txs = txs.filter((t) => t.needs_review);
  if (sp.cuenta) txs = txs.filter((t) => t.account_id === sp.cuenta || t.to_account_id === sp.cuenta);

  const flow = monthFlow(all, accounts);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${m - 1}`;
  const next = m === 12 ? `${y + 1}-1` : `${y}-${m + 1}`;
  const isCurrent = y === now.year && m === now.month;
  // Arma el enlace conservando mes, tipo y cuenta; un valor vacío quita ese filtro
  const qs = (extra: Record<string, string>) => {
    const base: Record<string, string> = {
      ...(sp.mes ? { mes: sp.mes } : {}),
      ...(sp.tipo ? { tipo: sp.tipo } : {}),
      ...(sp.cuenta ? { cuenta: sp.cuenta } : {}),
      ...extra,
    };
    const p = new URLSearchParams(Object.entries(base).filter(([, v]) => v !== ""));
    const s = p.toString();
    return s ? `?${s}` : "?";
  };
  // Filtro por cuenta o tarjeta: primero las que tienen movimientos este mes
  const used = new Map<string, number>();
  for (const tx of all) {
    used.set(tx.account_id, (used.get(tx.account_id) ?? 0) + 1);
    if (tx.to_account_id) used.set(tx.to_account_id, (used.get(tx.to_account_id) ?? 0) + 1);
  }
  const accountChips = [...accounts].sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0));
  const selected = sp.cuenta ? accounts.find((a) => a.id === sp.cuenta) : undefined;
  // Lo que salió y entró por esa cuenta en el mes (en una tarjeta: compras vs. pagos)
  const accountFlow = selected
    ? all.reduce(
        (s, tx) => {
          if (tx.account_id === selected.id && tx.type !== "income") s.out += tx.amount;
          if (tx.account_id === selected.id && tx.type === "income") s.in += tx.amount;
          if (tx.to_account_id === selected.id) s.in += tx.amount;
          return s;
        },
        { out: 0, in: 0 },
      )
    : null;

  const groups = groupByDay(txs, lang);

  return (
    <div>
      <PageHeader
        title={t.tx.listTitle}
        action={
          <Link href="/movimientos/nuevo" className={buttonClass("brand", "md", "hidden lg:inline-flex")}>
            <Plus className="size-4" /> {t.common.register}
          </Link>
        }
      />

      <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-surface p-2">
        <Link replace href={qs({ mes: prev })} className="rounded-xl p-2 hover:bg-surface-2" aria-label={t.tx.prevMonth}>
          <ChevronLeft className="size-5" />
        </Link>
        <span className="font-bold capitalize">{monthName(ref, lang)}</span>
        {isCurrent ? (
          <span className="size-9" />
        ) : (
          <Link replace href={qs({ mes: next })} className="rounded-xl p-2 hover:bg-surface-2" aria-label={t.tx.nextMonth}>
            <ChevronRight className="size-5" />
          </Link>
        )}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label={t.tx.income} value={flow.income} className="text-income" />
        <Stat label={t.tx.expenses} value={flow.expenses} />
        <Stat label={t.tx.debtPayments} value={flow.debtPayments} className="text-debt" />
      </div>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTERS.map((key) => {
          const active = (sp.tipo ?? "todos") === key && !sp.revisar;
          return (
            <Link
              key={key}
              replace
              href={qs({ tipo: key })}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
                active ? "border-text bg-text text-bg" : "border-border bg-surface text-muted",
              )}
            >
              {t.tx.filters[key]}
            </Link>
          );
        })}
        <Link
          replace
          href={qs({ revisar: "1", tipo: "" })}
          className={cn(
            "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
            sp.revisar ? "border-debt bg-debt text-white" : "border-border bg-surface text-muted",
          )}
        >
          {t.tx.toReview}
        </Link>
      </div>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <Link
          replace
          href={qs({ cuenta: "" })}
          className={cn(
            "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
            !sp.cuenta ? "border-brand bg-brand text-brand-ink" : "border-border bg-surface text-muted",
          )}
        >
          {t.tx.allAccounts}
        </Link>
        {accountChips.map((a) => {
          const active = sp.cuenta === a.id;
          return (
            <Link
              key={a.id}
              replace
              href={qs({ cuenta: a.id })}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold",
                active ? "border-brand bg-brand text-brand-ink" : "border-border bg-surface text-muted",
              )}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: a.color ?? "var(--muted)" }} />
              {a.name}
            </Link>
          );
        })}
      </div>

      {selected && accountFlow && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <Stat label={`${t.tx.accountOut} · ${selected.name}`} value={accountFlow.out} />
          <Stat label={`${t.tx.accountIn} · ${selected.name}`} value={accountFlow.in} className="text-income" />
        </div>
      )}

      {txs.length === 0 ? (
        <EmptyState title={t.tx.emptyTitle} text={t.tx.emptyText} />
      ) : (
        <div className="space-y-4">
          {groups.map(([day, list]) => (
            <Card key={day} className="p-3">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{day}</p>
              {list.map((tx) => (
                <TxRow key={tx.id} tx={tx} accounts={accounts} categories={categories} lang={lang} />
              ))}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("truncate text-sm font-extrabold tabular-nums sm:text-lg", className)}>{formatCOP(value)}</p>
    </div>
  );
}

function groupByDay(txs: Transaction[], lang: "es" | "en") {
  const map = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const k = formatLongDay(tx.occurred_at, lang);
    map.set(k, [...(map.get(k) ?? []), tx]);
  }
  return [...map.entries()];
}
