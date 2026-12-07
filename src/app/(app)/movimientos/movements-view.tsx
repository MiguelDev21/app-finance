"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { TxRow } from "@/components/tx-row";
import { Card, EmptyState } from "@/components/ui/card";
import { formatLongDay } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/cn";
import { isDebt, type Account, type Category, type Transaction } from "@/lib/types";
import { useT } from "@/i18n/client";

const TIPOS = ["todos", "expense", "income", "debt_payment", "transfer", "revisar"] as const;
type Tipo = (typeof TIPOS)[number];

/**
 * Lista de movimientos del mes con filtros por tipo y por cuenta.
 * El mes ya viene cargado: filtrar es instantáneo (sin volver al servidor).
 * Los filtros quedan en la URL para que atrás / recargar los mantengan.
 */
export function MovementsView({
  txs,
  accounts,
  categories,
  transferCatId,
  initialTipo,
  initialCuenta,
}: {
  txs: Transaction[];
  accounts: Account[];
  categories: Category[];
  transferCatId: string | null;
  initialTipo: string;
  initialCuenta: string;
}) {
  const { t, lang } = useT();
  const [tipo, setTipo] = useState<Tipo>((TIPOS as readonly string[]).includes(initialTipo) ? (initialTipo as Tipo) : "todos");
  const [cuenta, setCuenta] = useState(accounts.some((a) => a.id === initialCuenta) ? initialCuenta : "");

  const sync = (next: { tipo?: Tipo; cuenta?: string }) => {
    const p = new URLSearchParams(window.location.search);
    const nt = next.tipo ?? tipo;
    const nc = next.cuenta ?? cuenta;
    p.delete("revisar");
    if (nt === "todos") p.delete("tipo");
    else p.set("tipo", nt);
    if (nc) p.set("cuenta", nc);
    else p.delete("cuenta");
    const qs = p.toString();
    window.history.replaceState(window.history.state, "", qs ? `?${qs}` : window.location.pathname);
  };

  // Cuántos movimientos tiene cada cuenta este mes (para el selector)
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const tx of txs) {
      m.set(tx.account_id, (m.get(tx.account_id) ?? 0) + 1);
      if (tx.to_account_id) m.set(tx.to_account_id, (m.get(tx.to_account_id) ?? 0) + 1);
    }
    return m;
  }, [txs]);
  const reviewCount = useMemo(() => txs.filter((x) => x.needs_review).length, [txs]);

  const filtered = useMemo(() => {
    let list = txs;
    if (tipo === "transfer") list = list.filter((x) => x.type === "transfer" || (!!transferCatId && x.category_id === transferCatId));
    else if (tipo === "revisar") list = list.filter((x) => x.needs_review);
    else if (tipo !== "todos") list = list.filter((x) => x.type === tipo);
    if (cuenta) list = list.filter((x) => x.account_id === cuenta || x.to_account_id === cuenta);
    return list;
  }, [txs, tipo, cuenta, transferCatId]);

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const k = formatLongDay(tx.occurred_at, lang);
      map.set(k, [...(map.get(k) ?? []), tx]);
    }
    return [...map.entries()];
  }, [filtered, lang]);

  const selected = accounts.find((a) => a.id === cuenta);
  // Lo que salió y entró por esa cuenta en el mes (en una tarjeta: compras vs. pagos)
  const flow = useMemo(() => {
    if (!selected) return null;
    return txs.reduce(
      (s, tx) => {
        if (tx.account_id === selected.id && tx.type !== "income") s.out += tx.amount;
        if (tx.account_id === selected.id && tx.type === "income") s.in += tx.amount;
        if (tx.to_account_id === selected.id) s.in += tx.amount;
        return s;
      },
      { out: 0, in: 0 },
    );
  }, [txs, selected]);

  const byUse = (a: Account, b: Account) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name);
  const assets = accounts.filter((a) => !isDebt(a.type)).sort(byUse);
  const debts = accounts.filter((a) => isDebt(a.type)).sort(byUse);
  const label = (a: Account) => `${a.name}${counts.get(a.id) ? ` (${counts.get(a.id)})` : ""}`;
  const tipoLabel = (k: Tipo) => (k === "revisar" ? `${t.tx.toReview}${reviewCount ? ` (${reviewCount})` : ""}` : t.tx.filters[k]);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Picker
          label={t.tx.typeLabel}
          value={tipo}
          active={tipo !== "todos"}
          onChange={(v) => {
            setTipo(v as Tipo);
            sync({ tipo: v as Tipo });
          }}
        >
          {TIPOS.map((k) => (
            <option key={k} value={k}>
              {tipoLabel(k)}
            </option>
          ))}
        </Picker>
        <Picker
          label={t.tx.accountLabel}
          value={cuenta}
          active={!!cuenta}
          onChange={(v) => {
            setCuenta(v);
            sync({ cuenta: v });
          }}
        >
          <option value="">{t.tx.allAccounts}</option>
          {assets.length > 0 && (
            <optgroup label={t.tx.accountsGroup}>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {label(a)}
                </option>
              ))}
            </optgroup>
          )}
          {debts.length > 0 && (
            <optgroup label={t.tx.debtsGroup}>
              {debts.map((a) => (
                <option key={a.id} value={a.id}>
                  {label(a)}
                </option>
              ))}
            </optgroup>
          )}
        </Picker>
      </div>

      {selected && flow && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <Stat label={`${t.tx.accountOut} · ${selected.name}`} value={flow.out} />
          <Stat label={`${t.tx.accountIn} · ${selected.name}`} value={flow.in} className="text-income" />
        </div>
      )}

      {filtered.length === 0 ? (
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
    </>
  );
}

/** Selector nativo con estilo de la app (en el iPhone abre la ruleta/lista del sistema). */
function Picker({
  label,
  value,
  active,
  onChange,
  children,
}: {
  label: string;
  value: string;
  active: boolean;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block px-1 text-xs font-semibold text-muted">{label}</span>
      <span className="relative block">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-12 w-full appearance-none truncate rounded-2xl border pl-4 pr-10 text-[15px] font-semibold outline-none transition focus:ring-4 focus:ring-brand/30",
            active ? "border-brand bg-brand/15 text-text" : "border-border bg-surface text-text",
          )}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
      </span>
    </label>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-3">
      <p className="truncate text-xs text-muted">{label}</p>
      <p className={cn("truncate text-sm font-extrabold tabular-nums sm:text-lg", className)}>{formatCOP(value)}</p>
    </div>
  );
}

/** Mes anterior / siguiente, conservando los filtros que tengas puestos. */
export function MonthNav({ label, prev, next }: { label: string; prev: string; next: string | null }) {
  const { t } = useT();
  const router = useRouter();
  const go = (mes: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const p = new URLSearchParams(window.location.search);
    p.set("mes", mes);
    router.replace(`?${p.toString()}`, { scroll: false });
  };
  return (
    <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-surface p-2">
      <Link replace href={`?mes=${prev}`} onClick={go(prev)} className="rounded-xl p-2 hover:bg-surface-2" aria-label={t.tx.prevMonth}>
        <ChevronLeft className="size-5" />
      </Link>
      <span className="font-bold capitalize">{label}</span>
      {next ? (
        <Link replace href={`?mes=${next}`} onClick={go(next)} className="rounded-xl p-2 hover:bg-surface-2" aria-label={t.tx.nextMonth}>
          <ChevronRight className="size-5" />
        </Link>
      ) : (
        <span className="size-9" />
      )}
    </div>
  );
}
