import { LoanForm } from "./loan-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import { isDebt } from "@/lib/types";

export const metadata = { title: "Crédito en efectivo" };

export default async function CreditoEfectivo() {
  const { accounts, institutions } = await loadCore();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Crédito en efectivo" subtitle="Préstamos de libre inversión, avances o créditos rápidos" />
      <Card>
        <LoanForm assets={accounts.filter((a) => !isDebt(a.type))} institutions={institutions} />
      </Card>
    </div>
  );
}
