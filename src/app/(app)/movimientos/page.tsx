import Link from "next/link";
import { Plus } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { loadMonth, numAccount, requireUser } from "@/lib/data";
import { bogotaYearMonth, monthName } from "@/lib/dates";
import { monthFlow } from "@/lib/finance";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/cn";
import type { Category } from "@/lib/types";
import { getT } from "@/i18n/server";
import { MonthNav, MovementsView } from "./movements-view";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.tx.listTitle };
}

export default async function Movimientos({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; tipo?: string; revisar?: string; cuenta?: string }>;
}) {
  const sp = await searchParams;
  const now = bogotaYearMonth();
  const [y, m] = (sp.mes ?? `${now.year}-${now.month}`).split("-").map(Number);
  const ref = new Date(Date.UTC(y, m - 1, 15, 12));
  // Solo lo que esta pantalla necesita, todo en paralelo: cuentas, categorías y los movimientos del mes
  const { supabase } = await requireUser();
  const [{ data: accRows }, { data: catRows }, all, { t, lang }] = await Promise.all([
    supabase.from("accounts").select("*").eq("is_archived", false).order("created_at"),
    supabase.from("categories").select("*").order("sort"),
    loadMonth(ref),
    getT(),
  ]);
  const accounts = (accRows ?? []).map(numAccount);
  const categories = (catRows ?? []) as Category[];
  // "Transferencias" = movimientos entre tus cuentas + lo que le enviaste a otras personas
  const transferCat = categories.find((c) => c.name === "Transferencias" && c.kind === "expense")?.id ?? null;

  const flow = monthFlow(all, accounts);
  const isCurrent = y === now.year && m === now.month;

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

      <MonthNav
        label={monthName(ref, lang)}
        prev={m === 1 ? `${y - 1}-12` : `${y}-${m - 1}`}
        next={isCurrent ? null : m === 12 ? `${y + 1}-1` : `${y}-${m + 1}`}
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label={t.tx.income} value={flow.income} className="text-income" />
        <Stat label={t.tx.expenses} value={flow.expenses} />
        <Stat label={t.tx.debtPayments} value={flow.debtPayments} className="text-debt" />
      </div>

      <MovementsView
        key={`${y}-${m}`}
        txs={all}
        accounts={accounts}
        categories={categories}
        transferCatId={transferCat}
        initialTipo={sp.revisar ? "revisar" : (sp.tipo ?? "todos")}
        initialCuenta={sp.cuenta ?? ""}
      />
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
