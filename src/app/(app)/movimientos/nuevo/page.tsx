import { TxForm } from "@/components/tx-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadPlans } from "@/lib/data";
import { isDebt } from "@/lib/types";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.tx.newTitle };
}

export default async function NuevoMovimiento({ searchParams }: { searchParams: Promise<{ pagar?: string }> }) {
  const { pagar } = await searchParams;
  const [{ accounts, categories, profile }, plans, { t }] = await Promise.all([loadCore(), loadPlans(), getT()]);
  const debt = accounts.find((a) => a.id === pagar && isDebt(a.type));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={debt ? t.tx.payTitle(debt.name) : t.tx.newTitle}
        subtitle={t.tx.newSubtitle}
      />
      <Card>
        <TxForm
          accounts={accounts}
          categories={categories}
          plans={plans}
          defaultAccountId={profile.default_account_id}
          payDebtId={debt?.id}
        />
      </Card>
    </div>
  );
}
