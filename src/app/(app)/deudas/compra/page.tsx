import Link from "next/link";
import { PurchasePlanForm } from "./purchase-form";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { loadCore } from "@/lib/data";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.debts.purchase.title };
}

export default async function CompraCuotas() {
  const [{ accounts, categories }, { t }] = await Promise.all([loadCore(), getT()]);
  const pu = t.debts.purchase;
  const options = accounts.filter((a) => a.type === "bnpl" || a.type === "credit_card");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={pu.title} subtitle={pu.subtitle} />
      {options.length === 0 ? (
        <EmptyState
          title={pu.needAccount}
          text={pu.needAccountText}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/cuentas/nueva?tipo=bnpl" className={buttonClass("brand")}>{t.debts.bnpl}</Link>
              <Link href="/cuentas/nueva?tipo=credit_card" className={buttonClass("outline")}>{t.debts.addCard}</Link>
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
