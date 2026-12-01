import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteBill } from "@/app/actions/bills";
import { BillForm } from "@/components/bill-form";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { loadCore } from "@/lib/data";
import type { RecurringBill } from "@/lib/types";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.bills.editTitle };
}

export default async function EditarPagoFijo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ supabase, accounts, categories }, { t }] = await Promise.all([loadCore(), getT()]);
  const { data } = await supabase.from("recurring_bills").select("*").eq("id", id).single();
  if (!data) notFound();
  const bill = { ...(data as RecurringBill), amount: Number(data.amount) };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title={t.bills.editTitle} subtitle={bill.name} />
      <Card>
        <BillForm bill={bill} accounts={accounts} categories={categories} />
      </Card>
      <form action={deleteBill}>
        <input type="hidden" name="id" value={bill.id} />
        <Button type="submit" variant="ghost" className="w-full text-expense">
          <Trash2 className="size-4" /> {t.bills.delete}
        </Button>
        <p className="mt-1 text-center text-xs text-muted">{t.bills.deleteHint}</p>
      </form>
    </div>
  );
}
