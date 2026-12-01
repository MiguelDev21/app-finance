import { notFound } from "next/navigation";
import { Archive } from "lucide-react";
import { archiveAccount } from "@/app/actions/accounts";
import { AccountForm } from "@/components/account-form";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore, loadWalletCards } from "@/lib/data";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.common.edit };
}

export default async function EditarCuenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ accounts, institutions }, cards, { t }] = await Promise.all([loadCore(), loadWalletCards(), getT()]);
  const account = accounts.find((a) => a.id === id);
  if (!account) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title={account.name} subtitle={t.accounts.editSubtitle} />
      <Card>
        <AccountForm
          institutions={institutions}
          account={account}
          detectedCards={cards.filter((c) => !c.account_id).map((c) => c.wallet_name)}
        />
      </Card>
      <form action={archiveAccount}>
        <input type="hidden" name="id" value={account.id} />
        <Button type="submit" variant="ghost" className="w-full text-muted">
          <Archive className="size-4" /> {t.accounts.archive}
        </Button>
      </form>
    </div>
  );
}
