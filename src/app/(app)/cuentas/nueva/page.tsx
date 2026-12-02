import { AccountForm } from "@/components/account-form";
import { Card, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { loadCore, loadWalletCards } from "@/lib/data";
import type { AccountType } from "@/lib/types";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.accounts.newTitle };
}

export default async function NuevaCuenta({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: AccountType; wallet?: string }>;
}) {
  const { tipo, wallet } = await searchParams;
  const [{ institutions }, cards, { t }] = await Promise.all([loadCore(), loadWalletCards(), getT()]);
  const titles: Partial<Record<AccountType, string>> = {
    credit_card: t.accounts.newCard,
    bnpl: t.accounts.newBnpl,
    loan: t.accounts.newLoan,
    investment: t.invest.newTitle,
  };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={(tipo && titles[tipo]) ?? t.accounts.newTitle} />
      <Card>
        <AccountForm
          institutions={institutions}
          defaultType={tipo ?? "savings"}
          detectedCards={cards.filter((c) => !c.account_id).map((c) => c.wallet_name)}
          presetWalletName={wallet?.slice(0, 120)}
        />
      </Card>
    </div>
  );
}
