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
import { BILL_FREQUENCIES, isDebt, type Account, type BillFrequency, type Category, type RecurringBill } from "@/lib/types";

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
  const [freq, setFreq] = useState<BillFrequency>(bill?.frequency ?? "monthly");
  const now = new Date();
  const thisPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const everyFew = freq !== "monthly" && freq !== "biweekly";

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
        <div className="space-y-2 sm:col-span-2">
          <span className="text-sm font-medium">{b.frequency}</span>
          <input type="hidden" name="frequency" value={freq} />
          <div className="grid grid-cols-3 gap-2">
            {BILL_FREQUENCIES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={freq === f}
                onClick={() => setFreq(f)}
                className={cn(
                  "rounded-2xl border px-2 py-2.5 text-sm font-semibold transition active:scale-95",
                  freq === f ? "border-text bg-text text-bg" : "border-border bg-surface text-muted",
                )}
              >
                {b.freq[f]}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{b.freqHint[freq]}</p>
        </div>
        <Field label={freq === "monthly" ? b.amount : b.amountEach} hint={b.amountHint} className="min-w-0">
          <MoneyInput name="amount" required defaultValue={bill?.amount} />
        </Field>
        <Field label={freq === "biweekly" ? b.dueDayFirst : b.dueDay} className="min-w-0">
          <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" required defaultValue={bill?.due_day ?? (freq === "biweekly" ? 15 : 5)} />
        </Field>
        {freq === "biweekly" && (
          <Field label={b.dueDaySecond} className="min-w-0">
            <Input name="due_day2" type="number" min={1} max={31} inputMode="numeric" required defaultValue={bill?.due_day2 ?? 30} />
          </Field>
        )}
        {everyFew && (
          <Field label={b.startPeriod} hint={b.startPeriodHint} className="min-w-0">
            <Input name="start_period" type="month" required defaultValue={bill?.start_period ?? thisPeriod} />
          </Field>
        )}
        <label className="flex items-start gap-3 rounded-2xl border border-border p-3 sm:col-span-2">
          <input type="checkbox" name="amount_varies" defaultChecked={bill?.amount_varies ?? false} className="mt-0.5 size-5 accent-[var(--brand)]" />
          <span className="text-sm">
            <span className="font-semibold">{b.varies}</span>
            <span className="block text-xs text-muted">{b.variesHint}</span>
          </span>
        </label>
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
