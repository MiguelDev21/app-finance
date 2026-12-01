import { TxForm } from "@/components/tx-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadPlans } from "@/lib/data";
import { isDebt } from "@/lib/types";

export const metadata = { title: "Registrar" };

export default async function NuevoMovimiento({ searchParams }: { searchParams: Promise<{ pagar?: string }> }) {
  const { pagar } = await searchParams;
  const [{ accounts, categories, profile }, plans] = await Promise.all([loadCore(), loadPlans()]);
  const debt = accounts.find((a) => a.id === pagar && isDebt(a.type));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={debt ? `Pagar ${debt.name}` : "Registrar movimiento"}
        subtitle="Los pagos con Apple Pay se pueden registrar solos con el atajo."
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
