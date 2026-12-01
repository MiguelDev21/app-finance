"use client";

import { useActionState } from "react";
import { linkWalletCardAction } from "@/app/actions/accounts";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { useT } from "@/i18n/client";

export function LinkCardForm({
  walletName,
  options,
}: {
  walletName: string;
  options: { id: string; name: string; group: string }[];
}) {
  const { t } = useT();
  const [state, action, pending] = useActionState(linkWalletCardAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="wallet_name" value={walletName} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select name="account_id" required defaultValue="" className="min-w-0 sm:flex-1">
          <option value="" disabled>
            {t.walletCards.linkTo}
          </option>
          <optgroup label={t.tx.yourMoney}>
            {options
              .filter((o) => o.group === "asset")
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
          </optgroup>
          <optgroup label={t.tx.cardsAndLoans}>
            {options
              .filter((o) => o.group === "debt")
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
          </optgroup>
        </Select>
        <Button type="submit" variant="brand" size="lg" className="w-full shrink-0 sm:w-auto" disabled={pending}>
          {pending ? t.common.saving : t.walletCards.link}
        </Button>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm text-income">{state.message}</p>}
    </form>
  );
}
