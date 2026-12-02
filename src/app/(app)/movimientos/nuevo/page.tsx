import { TxForm } from "@/components/tx-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadPlans } from "@/lib/data";
import { isDebt } from "@/lib/types";
import { NEW_CASH } from "@/lib/cash";
import { guessCategory } from "@/lib/categorize";
import { formatCOP } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.tx.newTitle };
}

export default async function NuevoMovimiento({
  searchParams,
}: {
  searchParams: Promise<{ pagar?: string; pendiente?: string; tipo?: string; de?: string; a?: string }>;
}) {
  const { pagar, pendiente, tipo, de, a } = await searchParams;
  const [{ supabase, accounts, categories, profile }, plans, { t, lang }] = await Promise.all([loadCore(), loadPlans(), getT()]);
  const debt = accounts.find((a) => a.id === pagar && isDebt(a.type));

  // Completar un pendiente (Siri, mensaje no entendido…)
  const { data: item } = pendiente
    ? await supabase.from("inbox_items").select("*").eq("id", pendiente).eq("status", "pending").maybeSingle()
    : { data: null };
  const cardAccount = item?.card
    ? accounts.find((a) => a.wallet_names?.some((w) => w.toLowerCase() === String(item.card).toLowerCase()))
    : undefined;
  const prefill = item
    ? {
        inboxId: item.id as string,
        amount: item.amount === null ? null : Number(item.amount),
        type: (item.type === "income" ? "income" : "expense") as "expense" | "income",
        merchant: item.merchant as string | null,
        note: item.note as string | null,
        occurred_at: item.occurred_at as string,
        accountId: cardAccount?.id ?? null,
        categoryId: guessCategory(`${item.merchant ?? ""} ${item.note ?? ""} ${item.raw ?? ""}`, categories, item.type === "income" ? "income" : "expense"),
      }
    : undefined;
  // ?tipo=retiro&de=<cuenta>  → retiro de cajero a efectivo
  // ?tipo=mover&de=<cuenta>&a=<cuenta> → aportar / retirar de una inversión, mover entre cuentas
  const owns = (id?: string) => (id && accounts.some((x) => x.id === id) ? id : null);
  const cash = accounts.find((x) => x.type === "cash");
  const preset =
    tipo === "retiro"
      ? { type: "transfer" as const, from: owns(de), to: cash?.id ?? NEW_CASH, note: t.cash.atmNote }
      : tipo === "mover"
        ? { type: "transfer" as const, from: owns(de), to: owns(a) }
        : undefined;
  const title = prefill
    ? t.inbox.completing
    : debt
      ? t.tx.payTitle(debt.name)
      : tipo === "retiro"
        ? t.cash.atmTitle
        : tipo === "mover"
          ? t.cash.moveTitle
          : t.tx.newTitle;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={title}
        subtitle={t.tx.newSubtitle}
      />
      {item && (
        <Card className="mb-4 bg-surface-2 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t.inbox.original}</p>
          <p className="break-words">
            {[item.amount ? formatCOP(Number(item.amount)) : null, item.merchant, item.note, item.card].filter(Boolean).join(" · ")}
          </p>
          {item.raw && <p className="mt-1 whitespace-pre-wrap break-words text-muted">{item.raw}</p>}
          <p className="mt-1 text-xs text-muted">{formatDateTime(item.occurred_at, lang)}</p>
        </Card>
      )}
      <Card>
        <TxForm
          accounts={accounts}
          categories={categories}
          plans={plans}
          defaultAccountId={profile.default_account_id}
          payDebtId={debt?.id}
          prefill={prefill}
          preset={preset}
        />
      </Card>
    </div>
  );
}
