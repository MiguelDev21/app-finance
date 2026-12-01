import { BillForm } from "@/components/bill-form";
import { Card, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { loadCore } from "@/lib/data";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.bills.newTitle };
}

export default async function NuevoPagoFijo() {
  const [{ accounts, categories }, { t }] = await Promise.all([loadCore(), getT()]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.bills.newTitle} subtitle={t.bills.sectionSub} />
      <Card>
        <BillForm accounts={accounts} categories={categories} />
      </Card>
    </div>
  );
}
