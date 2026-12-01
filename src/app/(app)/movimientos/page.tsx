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

export const metadata = { title: "Movimientos" };

const FILTERS = [
  { key: "todos", label: "Todos" },
  { key: "expense", label: "Gastos" },
  { key: "income", label: "Ingresos" },
  { key: "debt_payment", label: "Pagos de deuda" },
  { key: "transfer", label: "Transferencias" },
];

export default async function Movimientos({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; tipo?: string; revisar?: string; cuenta?: string }>;
}) {
  const sp = await searchParams;
  const now = bogotaYearMonth();
  const [y, m] = (sp.mes ?? `${now.year}-${now.month}`).split("-").map(Number);
  const ref = new Date(Date.UTC(y, m - 1, 15, 12));
  const [{ accounts, categories }, all] = await Promise.all([loadCore(), loadMonth(ref)]);

  let txs = all;
  if (sp.tipo && sp.tipo !== "todos") txs = txs.filter((t) => t.type === sp.tipo);
  if (sp.revisar) txs = txs.filter((t) => t.needs_review);
  if (sp.cuenta) txs = txs.filter((t) => t.account_id === sp.cuenta || t.to_account_id === sp.cuenta);

  const flow = monthFlow(all, accounts);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${m - 1}`;
  const next = m === 12 ? `${y + 1}-1` : `${y}-${m + 1}`;
  const isCurrent = y === now.year && m === now.month;
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(sp.mes ? { mes: sp.mes } : {}), ...(sp.tipo ? { tipo: sp.tipo } : {}), ...extra });
    return `?${p.toString()}`;
  };

  const groups = groupByDay(txs);

  return (
    <div>
      <PageHeader
        title="Movimientos"
        action={
          <Link href="/movimientos/nuevo" className={buttonClass("brand", "md", "hidden lg:inline-flex")}>
            <Plus className="size-4" /> Registrar
          </Link>
        }
      />

      <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-surface p-2">
        <Link href={qs({ mes: prev })} className="rounded-xl p-2 hover:bg-surface-2" aria-label="Mes anterior">
          <ChevronLeft className="size-5" />
        </Link>
        <span className="font-bold capitalize">{monthName(ref)}</span>
        {isCurrent ? (
          <span className="size-9" />
        ) : (
          <Link href={qs({ mes: next })} className="rounded-xl p-2 hover:bg-surface-2" aria-label="Mes siguiente">
            <ChevronRight className="size-5" />
          </Link>
        )}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Ingresos" value={flow.income} className="text-income" />
        <Stat label="Gastos" value={flow.expenses} />
        <Stat label="Abonos a deudas" value={flow.debtPayments} className="text-debt" />
      </div>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTERS.map((f) => {
          const active = (sp.tipo ?? "todos") === f.key && !sp.revisar;
          return (
            <Link
              key={f.key}
              href={qs({ tipo: f.key })}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
                active ? "border-text bg-text text-bg" : "border-border bg-surface text-muted",
              )}
            >
              {f.label}
            </Link>
          );
        })}
        <Link
          href={qs({ revisar: "1" })}
          className={cn(
            "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
            sp.revisar ? "border-debt bg-debt text-white" : "border-border bg-surface text-muted",
          )}
        >
          Por revisar
        </Link>
      </div>

      {txs.length === 0 ? (
        <EmptyState title="Sin movimientos" text="No hay movimientos con estos filtros." />
      ) : (
        <div className="space-y-4">
          {groups.map(([day, list]) => (
            <Card key={day} className="p-3">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{day}</p>
              {list.map((tx) => (
                <TxRow key={tx.id} tx={tx} accounts={accounts} categories={categories} />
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

function groupByDay(txs: Transaction[]) {
  const fmt = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" });
  const map = new Map<string, Transaction[]>();
  for (const t of txs) {
    const k = fmt.format(new Date(t.occurred_at));
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return [...map.entries()];
}
