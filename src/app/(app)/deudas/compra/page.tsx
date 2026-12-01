import Link from "next/link";
import { PurchasePlanForm } from "./purchase-form";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { loadCore } from "@/lib/data";

export const metadata = { title: "Compra a cuotas" };

export default async function CompraCuotas() {
  const { accounts, categories } = await loadCore();
  const options = accounts.filter((a) => a.type === "bnpl" || a.type === "credit_card");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Compra a cuotas" subtitle="Addi, Sistecrédito o una compra diferida con tarjeta de crédito" />
      {options.length === 0 ? (
        <EmptyState
          title="Primero agrega dónde la hiciste"
          text="Crea tu cuenta de Addi o Sistecrédito, o tu tarjeta de crédito."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/cuentas/nueva?tipo=bnpl" className={buttonClass("brand")}>Addi / Sistecrédito</Link>
              <Link href="/cuentas/nueva?tipo=credit_card" className={buttonClass("outline")}>Tarjeta de crédito</Link>
            </div>
          }
        />
      ) : (
        <Card>
          <PurchasePlanForm accounts={options} categories={categories.filter((c) => c.kind === "expense")} />
        </Card>
      )}
    </div>
  );
}
