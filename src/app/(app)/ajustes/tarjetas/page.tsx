import Link from "next/link";
import { BackLink } from "@/components/shell/nav-stack";
import { ChevronLeft, CreditCard, Info, Smartphone, Wallet } from "lucide-react";
import { Rich } from "@/i18n/rich";
import { unlinkWalletCard } from "@/app/actions/accounts";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { loadCore, loadWalletCards } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { LinkCardForm } from "./link-form";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.walletCards.title };
}

export default async function TarjetasWallet() {
  const [{ accounts }, cards, { t, lang }] = await Promise.all([loadCore(), loadWalletCards(), getT()]);
  const w = t.walletCards;
  const options = accounts
    .filter((a) => a.type !== "cash" && a.type !== "loan")
    .map((a) => ({ id: a.id, name: a.name, group: a.type === "credit_card" || a.type === "bnpl" ? "debt" : "asset" }));
  const pending = cards.filter((c) => !c.account_id);
  const linked = cards.filter((c) => c.account_id);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <BackLink href="/ajustes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <ChevronLeft className="size-4" /> {t.settings.title}
      </BackLink>
      <PageHeader title={w.title} subtitle={w.subtitle} />

      <div className="flex gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>{w.why}</p>
      </div>

      {cards.length === 0 && (
        <Card className="space-y-4">
          <CardHeader title={w.howTitle} subtitle={w.empty} />
          <ol className="space-y-3">
            {w.how.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-brand-ink">
                  {i + 1}
                </span>
                <p className="min-w-0 pt-0.5 text-[15px] leading-relaxed">
                  <Rich text={step} />
                </p>
              </li>
            ))}
          </ol>
          <Link href="/ajustes/atajos/apple-pay" className={buttonClass("brand", "md", "w-full sm:w-auto")}>
            <Smartphone className="size-4" /> {w.setup}
          </Link>
        </Card>
      )}

      {pending.map((c) => (
        <Card key={c.id} className="space-y-3 border-brand/60">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
              <CreditCard className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{c.wallet_name}</p>
              <p className="text-xs text-muted">{w.seen(c.tx_count, formatDateTime(c.last_seen_at, lang))}</p>
            </div>
          </div>
          {options.length > 0 && <LinkCardForm walletName={c.wallet_name} options={options} />}
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/cuentas/nueva?tipo=credit_card&wallet=${encodeURIComponent(c.wallet_name)}`}
              className={buttonClass("outline", "sm", "w-full")}
            >
              <CreditCard className="size-4" /> {w.createCard}
            </Link>
            <Link href={`/cuentas/nueva?wallet=${encodeURIComponent(c.wallet_name)}`} className={buttonClass("outline", "sm", "w-full")}>
              <Wallet className="size-4" /> {w.createAccount}
            </Link>
          </div>
        </Card>
      ))}

      {linked.length > 0 && (
        <Card className="p-2">
          <ul className="divide-y divide-border">
            {linked.map((c) => {
              const acc = accounts.find((a) => a.id === c.account_id);
              return (
                <li key={c.id} className="flex min-w-0 items-center gap-3 p-3">
                  <CreditCard className="size-5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.wallet_name}</p>
                    <Badge tone="income" className="mt-1">
                      {w.linkedTo(acc?.name ?? "—")}
                    </Badge>
                  </div>
                  <form action={unlinkWalletCard} className="shrink-0">
                    <input type="hidden" name="wallet_name" value={c.wallet_name} />
                    <button className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-expense">{w.unlink}</button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
