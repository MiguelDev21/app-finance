"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { payBill } from "@/app/actions/bills";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { useT } from "@/i18n/client";

/** Botón "Marcar pagado" que se abre en un mini formulario (valor + cuenta). */
export function BillPayButton({
  billId,
  period,
  amount,
  defaultAccountId,
  accounts,
}: {
  billId: string;
  period: string;
  amount: number;
  defaultAccountId: string | null;
  accounts: { id: string; name: string; debt: boolean }[];
}) {
  const { t } = useT();
  const b = t.bills;
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(payBill, null);

  if (!open) {
    return (
      <Button type="button" variant="brand" size="sm" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        <Check className="size-4" /> {b.pay}
      </Button>
    );
  }

  return (
    <form action={action} className="w-full space-y-2 rounded-2xl bg-surface-2 p-3">
      <input type="hidden" name="bill_id" value={billId} />
      <input type="hidden" name="period" value={period} />
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-semibold text-muted">{b.payAmount}</span>
          <MoneyInput name="amount" defaultValue={amount} required />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-muted">{b.payFrom}</span>
          <Select name="account_id" defaultValue={defaultAccountId ?? ""} required>
            <option value="" disabled>
              {t.common.choose}
            </option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="md" className="flex-1" onClick={() => setOpen(false)}>
          {t.common.cancel}
        </Button>
        <Button type="submit" variant="brand" size="md" className="flex-1" disabled={pending}>
          {pending ? t.common.saving : b.payConfirm}
        </Button>
      </div>
    </form>
  );
}
