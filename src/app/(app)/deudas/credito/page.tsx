import { LoanForm } from "./loan-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import { isDebt } from "@/lib/types";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.debts.loan.title };
}

export default async function CreditoEfectivo() {
  const [{ accounts, institutions }, { t }] = await Promise.all([loadCore(), getT()]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.debts.loan.title} subtitle={t.debts.loan.subtitle} />
      <Card>
        <LoanForm assets={accounts.filter((a) => !isDebt(a.type))} institutions={institutions} />
      </Card>
    </div>
  );
}
