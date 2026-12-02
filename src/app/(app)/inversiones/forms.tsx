"use client";

import { useActionState, useState } from "react";
import { RefreshCw } from "lucide-react";
import { setInvestGoal, updateInvestValue } from "@/app/actions/investments";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { useT } from "@/i18n/client";

/** "Actualizar valor": lo que dice hoy la app del banco (la ganancia se calcula sola). */
export function ValueForm({ id, value }: { id: string; value: number }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(updateInvestValue, null);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text"
      >
        <RefreshCw className="size-3.5" /> {t.invest.updateValue}
      </button>
    );
  }
  return (
    <form action={action} className="mt-3 space-y-2 rounded-2xl bg-surface-2 p-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-xs text-muted">{t.invest.updateHint}</p>
      <div className="flex gap-2">
        <MoneyInput name="value" defaultValue={value} className="flex-1" required />
        <Button type="submit" variant="brand" disabled={pending}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      </div>
      {state?.error && <p className="text-xs text-expense">{state.error}</p>}
      {state?.ok && <p className="text-xs text-income">{state.message}</p>}
    </form>
  );
}

/** Meta mensual de inversión. */
export function GoalForm({ goal }: { goal: number }) {
  const { t } = useT();
  return (
    <form action={setInvestGoal} className="mt-3 flex gap-2">
      <MoneyInput name="amount" defaultValue={goal || undefined} className="flex-1" />
      <Button type="submit" variant="outline">
        {goal ? t.budgets.update : t.invest.setGoal}
      </Button>
    </form>
  );
}
