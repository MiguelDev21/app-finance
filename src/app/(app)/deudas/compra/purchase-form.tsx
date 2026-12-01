"use client";

import { useActionState } from "react";
import { createPurchasePlan } from "@/app/actions/debts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import type { Account, Category } from "@/lib/types";
import { catName } from "@/i18n";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

export function PurchasePlanForm({ accounts, categories }: { accounts: Account[]; categories: Category[] }) {
  const [state, action, pending] = useActionState(createPurchasePlan, null);
  const { t } = useT();
  const pu = t.debts.purchase;
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={pu.where}>
          <Select name="account_id" required defaultValue="">
            <option value="" disabled>{t.common.choose}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={pu.what}>
          <Input name="description" required placeholder={pu.whatPh} />
        </Field>
        <Field label={pu.value}>
          <MoneyInput name="principal" required />
        </Field>
        <Field label={pu.count}>
          <Input name="installments_total" type="number" min={1} max={120} inputMode="numeric" required defaultValue={3} />
        </Field>
        <Field label={pu.each} hint={pu.eachHint}>
          <MoneyInput name="installment_amount" />
        </Field>
        <Field label={pu.firstDate}>
          <Input name="first_due_date" type="date" required />
        </Field>
        <Field label={pu.paidCount}>
          <Input name="installments_paid" type="number" min={0} max={120} inputMode="numeric" defaultValue={0} />
        </Field>
        <Field label={pu.rate} hint={t.common.optional}>
          <Input name="interest_rate" inputMode="decimal" placeholder="0" />
        </Field>
        <Field label={pu.category} className="sm:col-span-2">
          <Select name="category_id" defaultValue="">
            <option value="">{t.common.noCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {catName(c.name, t)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4 text-sm">
        <input type="checkbox" name="register_expense" defaultChecked className="mt-0.5 size-5 accent-[var(--brand)]" />
        <span>
          <Rich text={pu.isNew} />
        </span>
      </label>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? t.common.saving : pu.submit}
      </Button>
    </form>
  );
}
