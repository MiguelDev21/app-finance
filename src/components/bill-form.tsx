"use client";

import { useActionState, useState } from "react";
import { saveBill } from "@/app/actions/bills";
import { BILL_ICONS } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { catName } from "@/i18n";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { isDebt, type Account, type Category, type RecurringBill } from "@/lib/types";

export function BillForm({
  bill,
  accounts,
  categories,
}: {
  bill?: RecurringBill;
  accounts: Account[];
  categories: Category[];
}) {
  const { t } = useT();
  const b = t.bills;
  const [state, action, pending] = useActionState(saveBill, null);
  const [icon, setIcon] = useState(bill?.icon ?? "receipt");

  return (
    <form action={action} className="space-y-4">
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <input type="hidden" name="icon" value={icon} />

      <div className="space-y-2">
        <span className="text-sm font-medium">{b.icon}</span>
        <div className="grid grid-cols-7 gap-2">
          {Object.entries(BILL_ICONS).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={icon === key}
              onClick={() => setIcon(key)}
              className={cn(
                "flex aspect-square items-center justify-center rounded-2xl border transition active:scale-95",
                icon === key ? "border-text bg-brand text-brand-ink" : "border-border bg-surface text-muted",
              )}
            >
              <Icon className="size-5" />
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={b.name} className="sm:col-span-2">
          <Input name="name" required defaultValue={bill?.name} placeholder={b.namePh} />
        </Field>
        <Field label={b.amount} hint={b.amountHint}>
          <MoneyInput name="amount" required defaultValue={bill?.amount} />
        </Field>
        <Field label={b.dueDay}>
          <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" required defaultValue={bill?.due_day ?? 5} />
        </Field>
        <Field label={b.category}>
          <Select name="category_id" defaultValue={bill?.category_id ?? ""}>
            <option value="">{t.common.noCategory}</option>
            {categories
              .filter((c) => c.kind === "expense")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {catName(c.name, t)}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={b.account} hint={b.accountHint}>
          <Select name="account_id" defaultValue={bill?.account_id ?? ""}>
            <option value="">{t.common.choose}</option>
            <optgroup label={t.tx.yourMoney}>
              {accounts
                .filter((a) => !isDebt(a.type))
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label={t.tx.cardsAndLoans}>
              {accounts
                .filter((a) => a.type === "credit_card")
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </optgroup>
          </Select>
        </Field>
      </div>

      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? t.common.saving : b.save}
      </Button>
    </form>
  );
}
