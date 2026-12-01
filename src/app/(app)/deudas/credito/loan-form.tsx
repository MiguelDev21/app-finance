"use client";

import { useActionState, useState } from "react";
import { createCashLoan } from "@/app/actions/debts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import type { Account, Institution } from "@/lib/types";
import { useT } from "@/i18n/client";

export function LoanForm({ assets, institutions }: { assets: Account[]; institutions: Institution[] }) {
  const [state, action, pending] = useActionState(createCashLoan, null);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const { t } = useT();
  const l = t.debts.loan;

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1">
        {(["new", "existing"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-xl py-2 text-sm font-semibold ${mode === m ? "bg-surface shadow-sm" : "text-muted"}`}
          >
            {m === "new" ? l.justGot : l.alreadyPaying}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={l.name}>
          <Input name="name" required placeholder={l.namePh} />
        </Field>
        <Field label={l.lender}>
          <Select name="institution_id" defaultValue="">
            <option value="">{l.otherLender}</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={l.amount}>
          <MoneyInput name="principal" required />
        </Field>
        <Field label={l.count}>
          <Input name="installments_total" type="number" min={1} max={360} inputMode="numeric" required defaultValue={12} />
        </Field>
        <Field label={l.each}>
          <MoneyInput name="installment_amount" required />
        </Field>
        <Field label={l.firstDate}>
          <Input name="first_due_date" type="date" required />
        </Field>
        <Field label={l.rate} hint={t.common.optional}>
          <Input name="interest_rate" inputMode="decimal" placeholder="1.8" />
        </Field>

        {mode === "new" ? (
          <Field label={l.disbursed} hint={l.disbursedHint}>
            <Select name="disbursed_to" defaultValue="">
              <option value="">{l.noAccount}</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <>
            <Field label={l.paidCount}>
              <Input name="installments_paid" type="number" min={0} inputMode="numeric" defaultValue={0} />
            </Field>
            <Field label={l.owe} hint={l.oweHint}>
              <MoneyInput name="current_debt" />
            </Field>
          </>
        )}
      </div>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? t.common.saving : l.submit}
      </Button>
    </form>
  );
}
