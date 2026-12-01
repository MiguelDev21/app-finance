import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteTransaction } from "@/app/actions/transactions";
import { TxForm } from "@/components/tx-form";
import { Button } from "@/components/ui/button";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadPlans, numTx } from "@/lib/data";

export const metadata = { title: "Movimiento" };

const SOURCE_LABEL: Record<string, string> = {
  manual: "Registrado a mano",
  wallet: "Apple Pay (atajo)",
  sms: "SMS del banco (atajo)",
  notification: "Notificación (atajo)",
  siri: "Siri",
  import: "Importado",
};

export default async function MovimientoDetalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ supabase, accounts, categories }, plans] = await Promise.all([loadCore(), loadPlans()]);
  const { data } = await supabase.from("transactions").select("*").eq("id", id).single();
  if (!data) notFound();
  const tx = numTx(data);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title="Editar movimiento"
        action={<Badge tone={tx.needs_review ? "debt" : "neutral"}>{tx.needs_review ? "Por revisar · " : ""}{SOURCE_LABEL[tx.source]}</Badge>}
      />
      {data.raw && (
        <Card className="bg-surface-2 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Texto original</p>
          <p className="whitespace-pre-wrap break-words">{data.raw}</p>
        </Card>
      )}
      <Card>
        <TxForm accounts={accounts} categories={categories} plans={plans} tx={tx} />
      </Card>
      <form action={deleteTransaction}>
        <input type="hidden" name="id" value={tx.id} />
        <Button type="submit" variant="ghost" className="w-full text-expense">
          <Trash2 className="size-4" /> Eliminar movimiento
        </Button>
      </form>
    </div>
  );
}
