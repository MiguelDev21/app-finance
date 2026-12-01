import Link from "next/link";
import { ArrowLeftRight, CreditCard, Smartphone, MessageSquare, Mic } from "lucide-react";
import { CategoryIcon } from "@/components/icon";
import { formatCOP } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { catName, getDict, type Lang } from "@/i18n";
import type { Account, Category, Transaction } from "@/lib/types";

const SOURCE_ICON = { wallet: Smartphone, sms: MessageSquare, notification: MessageSquare, siri: Mic } as const;

export function TxRow({
  tx,
  accounts,
  categories,
  lang = "es",
}: {
  tx: Transaction;
  accounts: Account[];
  categories: Category[];
  lang?: Lang;
}) {
  const t = getDict(lang);
  const cat = categories.find((c) => c.id === tx.category_id);
  const from = accounts.find((a) => a.id === tx.account_id);
  const to = accounts.find((a) => a.id === tx.to_account_id);
  const SourceIcon = SOURCE_ICON[tx.source as keyof typeof SOURCE_ICON];

  const title =
    tx.type === "transfer"
      ? `${from?.name ?? "?"} → ${to?.name ?? "?"}`
      : tx.type === "debt_payment"
        ? t.tx.paymentOf(to?.name ?? "")
        : (tx.merchant ?? tx.description ?? (cat ? catName(cat.name, t) : t.tx.movement));

  const sign = tx.type === "income" ? "+" : tx.type === "expense" ? "−" : "";
  const tone = tx.type === "income" ? "text-income" : tx.type === "expense" ? "text-text" : "text-muted";

  return (
    <Link href={`/movimientos/${tx.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-surface-2">
      {tx.type === "transfer" || tx.type === "debt_payment" ? (
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-muted">
          {tx.type === "transfer" ? <ArrowLeftRight className="size-5" /> : <CreditCard className="size-5" />}
        </span>
      ) : (
        <CategoryIcon name={cat?.icon} color={cat?.color} />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-semibold">
          <span className="truncate">{title}</span>
          {tx.needs_review && <span className="size-2 shrink-0 rounded-full bg-debt" title={t.tx.toReview} />}
        </p>
        <p className="flex items-center gap-1 truncate text-xs text-muted">
          {SourceIcon && <SourceIcon className="size-3 shrink-0" />}
          {formatDateTime(tx.occurred_at, lang)} ·{" "}
          {tx.type === "transfer" ? t.tx.ownTransfer : tx.type === "debt_payment" ? t.tx.fromAccount(from?.name ?? "") : (from?.name ?? "")}
        </p>
      </div>
      <span className={cn("shrink-0 font-bold tabular-nums", tone)}>
        {sign}
        {formatCOP(tx.amount)}
      </span>
    </Link>
  );
}
