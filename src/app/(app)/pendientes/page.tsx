import Link from "next/link";
import { Check, Inbox, MessageSquare, Mic, Smartphone, X } from "lucide-react";
import { discardInbox } from "@/app/actions/inbox";
import { markReviewed } from "@/app/actions/transactions";
import { TxRow } from "@/components/tx-row";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { loadCore, loadInbox, numTx } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { formatCOP } from "@/lib/money";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.inbox.title };
}

const SOURCE_ICON: Record<string, typeof Mic> = { siri: Mic, wallet: Smartphone, sms: MessageSquare, notification: MessageSquare };

export default async function Pendientes() {
  const [{ supabase, accounts, categories }, inbox, { t, lang }] = await Promise.all([loadCore(), loadInbox(), getT()]);
  const { data: reviewRows } = await supabase
    .from("transactions")
    .select("*")
    .eq("needs_review", true)
    .order("occurred_at", { ascending: false })
    .limit(100);
  const review = (reviewRows ?? []).map(numTx);
  const ib = t.inbox;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={ib.title} subtitle={ib.subtitle} />

      {inbox.length === 0 && review.length === 0 && <EmptyState title={ib.title} text={ib.empty} />}

      {inbox.length > 0 && (
        <Card>
          <CardHeader title={`${ib.toComplete} (${inbox.length})`} subtitle={ib.toCompleteSub} />
          <ul className="space-y-3">
            {inbox.map((item) => {
              const Icon = SOURCE_ICON[item.source] ?? Inbox;
              return (
                <li key={item.id} className="rounded-2xl border border-border p-3">
                  <div className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-debt/15 text-debt">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{item.merchant ?? item.note ?? ib.reasons[item.reason ?? "manual"]}</p>
                      <p className="truncate text-xs text-muted">
                        {formatDateTime(item.occurred_at, lang)} · {ib.reasons[item.reason ?? "manual"] ?? item.reason}
                      </p>
                      {item.raw && <p className="mt-1 line-clamp-2 break-words text-xs text-muted">“{item.raw}”</p>}
                    </div>
                    <span className="shrink-0 font-bold tabular-nums">
                      {item.amount ? formatCOP(item.amount) : <Badge tone="debt">{ib.noAmount}</Badge>}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Link href={`/movimientos/nuevo?pendiente=${item.id}`} className={buttonClass("brand", "sm", "flex-1")}>
                      <Check className="size-4" /> {ib.complete}
                    </Link>
                    <form action={discardInbox}>
                      <input type="hidden" name="id" value={item.id} />
                      <button className={buttonClass("ghost", "sm", "text-muted")}>
                        <X className="size-4" /> {ib.discard}
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {review.length > 0 && (
        <Card>
          <CardHeader title={`${ib.toReview} (${review.length})`} subtitle={ib.toReviewSub} />
          <ul className="divide-y divide-border">
            {review.map((tx) => (
              <li key={tx.id} className="flex min-w-0 items-center gap-1 py-1">
                <div className="-mx-2 min-w-0 flex-1">
                  <TxRow tx={tx} accounts={accounts} categories={categories} lang={lang} />
                </div>
                <form action={markReviewed} className="shrink-0">
                  <input type="hidden" name="id" value={tx.id} />
                  <button className="rounded-xl p-2 text-income hover:bg-surface-2" aria-label={ib.reviewed} title={ib.reviewed}>
                    <Check className="size-5" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
