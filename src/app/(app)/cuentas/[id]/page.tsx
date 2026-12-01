import { notFound } from "next/navigation";
import { Archive } from "lucide-react";
import { archiveAccount } from "@/app/actions/accounts";
import { AccountForm } from "@/components/account-form";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";

export const metadata = { title: "Editar cuenta" };

export default async function EditarCuenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { accounts, institutions } = await loadCore();
  const account = accounts.find((a) => a.id === id);
  if (!account) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title={account.name} subtitle="Editar datos y saldo" />
      <Card>
        <AccountForm institutions={institutions} account={account} />
      </Card>
      <form action={archiveAccount}>
        <input type="hidden" name="id" value={account.id} />
        <Button type="submit" variant="ghost" className="w-full text-muted">
          <Archive className="size-4" /> Archivar (se oculta, no se borra el historial)
        </Button>
      </form>
    </div>
  );
}
