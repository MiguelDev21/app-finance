import { AccountForm } from "@/components/account-form";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import type { AccountType } from "@/lib/types";

export const metadata = { title: "Nueva cuenta" };

const TITLES: Partial<Record<AccountType, string>> = {
  credit_card: "Nueva tarjeta de crédito",
  bnpl: "Nueva cuenta Addi / Sistecrédito",
  loan: "Nuevo crédito",
};

export default async function NuevaCuenta({ searchParams }: { searchParams: Promise<{ tipo?: AccountType }> }) {
  const { tipo } = await searchParams;
  const { institutions } = await loadCore();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={(tipo && TITLES[tipo]) ?? "Nueva cuenta"} />
      <Card>
        <AccountForm institutions={institutions} defaultType={tipo ?? "savings"} />
      </Card>
    </div>
  );
}
