"use client";

import { useActionState } from "react";
import { createRule, testMessage } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useT } from "@/i18n/client";

export function TestMessage() {
  const [state, action, pending] = useActionState(testMessage, null);
  const { t } = useT();
  return (
    <form action={action} className="space-y-3">
      <Textarea name="text" placeholder={t.rules.testPh} />
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        {t.rules.testBtn}
      </Button>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <pre className="whitespace-pre-wrap rounded-2xl bg-surface-2 p-4 font-sans text-sm">{state.message}</pre>}
    </form>
  );
}

export function RuleForm({
  institutions,
  accounts,
}: {
  institutions: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(createRule, null);
  const { t } = useT();
  const r_ = t.rules;
  return (
    <form action={action} className="space-y-3">
      <Field label={r_.name}>
        <Input name="name" required placeholder={r_.namePh} />
      </Field>
      <Field label={r_.pattern} hint={r_.patternHint}>
        <Input name="pattern" required className="font-mono text-sm" spellCheck={false} autoCapitalize="off" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={r_.type}>
          <Select name="tx_type" defaultValue="expense">
            <option value="expense">{t.txType.expense}</option>
            <option value="income">{t.txType.income}</option>
          </Select>
        </Field>
        <Field label={r_.institution}>
          <Select name="institution_id" defaultValue="">
            <option value="">{r_.detect}</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={r_.account} hint={r_.accountHint}>
          <Select name="account_id" defaultValue="">
            <option value="">{r_.detect}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={r_.priority} hint={r_.priorityHint}>
          <Input name="priority" type="number" defaultValue={100} inputMode="numeric" />
        </Field>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm text-income">{state.message}</p>}
      <Button type="submit" variant="brand" className="w-full" disabled={pending}>
        {r_.save}
      </Button>
    </form>
  );
}
