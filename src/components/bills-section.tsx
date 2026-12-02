import Link from "next/link";
import { Pencil, Plus, RotateCcw } from "lucide-react";
import { undoBillPayment } from "@/app/actions/bills";
import { BillIcon } from "@/components/icon";
import { BillPayButton } from "@/components/bill-pay";
import { Badge, Card, EmptyState, Progress } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { getDict, type Lang } from "@/i18n";
import { formatDay } from "@/lib/dates";
import type { BillStatus } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { isDebt, type Account } from "@/lib/types";

/** Sección "Pagos fijos del mes": estado, días que faltan y botón para marcar pagado. */
export function BillsSection({ bills, accounts, lang }: { bills: BillStatus[]; accounts: Account[]; lang: Lang }) {
  const t = getDict(lang);
  const b = t.bills;
  const now = bills.filter((x) => x.thisMonth);
  const later = bills.filter((x) => !x.thisMonth);
  const paid = now.filter((x) => x.paid);
  const pendingTotal = now.filter((x) => !x.paid).reduce((s, x) => s + x.amount, 0);
  const payAccounts = accounts
    .filter((a) => !isDebt(a.type) || a.type === "credit_card")
    .map((a) => ({ id: a.id, name: a.name, debt: isDebt(a.type) }));

  return (
    <section id="fijos" className="scroll-mt-20">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{b.section}</h2>
          <p className="text-sm text-muted">{b.sectionSub}</p>
        </div>
        <Link href="/deudas/fijos/nuevo" className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-text">
          <Plus className="size-4" /> {t.debts.add}
        </Link>
      </div>

      {bills.length === 0 ? (
        <EmptyState
          title={b.section}
          text={b.empty}
          action={
            <Link href="/deudas/fijos/nuevo" className={buttonClass("brand")}>
              <Plus className="size-4" /> {b.add}
            </Link>
          }
        />
      ) : (
        <Card className="space-y-4">
          <div>
            <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-semibold">{b.paidCount(paid.length, now.length)}</span>
              <span className="text-muted">{pendingTotal > 0 ? b.remaining(formatCOP(pendingTotal)) : b.allPaid}</span>
            </div>
            <Progress value={percent(paid.length, now.length || 1)} tone="income" />
          </div>

          {[now, later].map((group, gi) =>
            group.length === 0 ? null : (
          <div key={gi} className="space-y-3">
          {gi === 1 && <p className="pt-1 text-xs font-bold uppercase tracking-wide text-muted">{b.later}</p>}
          <ul className="space-y-3">
            {group.map((bill) => {
              const late = !bill.paid && bill.inDays < 0;
              const soon = !bill.paid && bill.inDays >= 0 && bill.inDays <= 3;
              return (
                <li key={bill.id} className="rounded-2xl border border-border p-3">
                  <div className="flex items-center gap-3">
                    <BillIcon name={bill.icon} tone={bill.paid ? "done" : late ? "late" : "brand"} />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-bold ${bill.paid ? "text-muted line-through" : ""}`}>{bill.name}</p>
                      <p className={`truncate text-xs ${late ? "font-semibold text-expense" : soon ? "font-semibold text-debt" : "text-muted"}`}>
                        {bill.paid ? b.paidOn(formatDay(bill.paid.paid_at, lang)) : b.dueIn(formatDay(bill.dueDate, lang), bill.inDays)}
                      </p>
                      <p className="truncate text-[11px] text-muted">
                        {b.freq[bill.frequency ?? "monthly"]}
                        {bill.frequency === "biweekly" && ` · ${b.half(bill.period.endsWith("-1") ? 1 : 2)}`}
                        {bill.paid && ` · ${b.next(formatDay(bill.nextDate, lang))}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold tabular-nums">
                        {!bill.paid && bill.amount_varies ? "≈ " : ""}
                        {formatCOP(bill.paid ? bill.paid.amount : bill.amount)}
                      </p>
                      {late && <Badge tone="expense">{b.overdue}</Badge>}
                      {soon && !late && <Badge tone="debt">{t.common.inDays(bill.inDays)}</Badge>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {bill.paid ? (
                      <form action={undoBillPayment}>
                        <input type="hidden" name="payment_id" value={bill.paid.id} />
                        <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-text">
                          <RotateCcw className="size-3.5" /> {b.undo}
                        </button>
                      </form>
                    ) : (
                      <BillPayButton billId={bill.id} period={bill.period} amount={bill.amount} defaultAccountId={bill.account_id} accounts={payAccounts} />
                    )}
                    <Link
                      href={`/deudas/fijos/${bill.id}`}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-text"
                    >
                      <Pencil className="size-3.5" /> {b.edit}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          </div>
            ),
          )}
        </Card>
      )}
    </section>
  );
}
