import { notFound } from "next/navigation";
import { DeleteTx } from "@/components/delete-tx";
import { TxForm } from "@/components/tx-form";
import { formatCOP } from "@/lib/money";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadPlans, numTx } from "@/lib/data";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.tx.editTitle };
}

export default async function MovimientoDetalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ supabase, accounts, categories }, plans, { t }] = await Promise.all([loadCore(), loadPlans(), getT()]);
  const { data } = await supabase.from("transactions").select("*").eq("id", id).single();
  if (!data) notFound();
  const tx = numTx(data);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title={t.tx.editTitle}
        action={<Badge tone={tx.needs_review ? "debt" : "neutral"}>{tx.needs_review ? t.tx.reviewPrefix : ""}{t.source[tx.source]}</Badge>}
      />
      {data.raw && (
        <Card className="bg-surface-2 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t.tx.original}</p>
          <p className="whitespace-pre-wrap break-words">{data.raw}</p>
          {data.ai_note && <p className="mt-2 border-t border-border pt-2 text-xs text-muted">✨ {data.ai_note}</p>}
        </Card>
      )}
      <Card>
        <TxForm accounts={accounts} categories={categories} plans={plans} tx={tx} />
      </Card>
      <DeleteTx id={tx.id} summary={[formatCOP(tx.amount), tx.merchant ?? tx.description].filter(Boolean).join(" · ")} />
    </div>
  );
}
