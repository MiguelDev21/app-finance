"use client";

import { useActionState, useState } from "react";
import { createCashLoan } from "@/app/actions/debts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import type { Account, Institution } from "@/lib/types";

export function LoanForm({ assets, institutions }: { assets: Account[]; institutions: Institution[] }) {
  const [state, action, pending] = useActionState(createCashLoan, null);
  const [mode, setMode] = useState<"new" | "existing">("new");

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
            {m === "new" ? "Me lo acaban de dar" : "Ya lo vengo pagando"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre">
          <Input name="name" required placeholder="Ej. Libre inversión Bancolombia" />
        </Field>
        <Field label="Entidad">
          <Select name="institution_id" defaultValue="">
            <option value="">Otra / persona</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Monto prestado">
          <MoneyInput name="principal" required />
        </Field>
        <Field label="Número de cuotas">
          <Input name="installments_total" type="number" min={1} max={360} inputMode="numeric" required defaultValue={12} />
        </Field>
        <Field label="Valor de la cuota">
          <MoneyInput name="installment_amount" required />
        </Field>
        <Field label="Fecha de la primera cuota">
          <Input name="first_due_date" type="date" required />
        </Field>
        <Field label="Tasa (% E.M.)" hint="Opcional">
          <Input name="interest_rate" inputMode="decimal" placeholder="Ej. 1.8" />
        </Field>

        {mode === "new" ? (
          <Field label="¿A qué cuenta te llegó la plata?" hint="Suma el dinero a esa cuenta y crea la deuda.">
            <Select name="disbursed_to" defaultValue="">
              <option value="">No llegó a ninguna (efectivo/otro)</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <>
            <Field label="Cuotas ya pagadas">
              <Input name="installments_paid" type="number" min={0} inputMode="numeric" defaultValue={0} />
            </Field>
            <Field label="¿Cuánto debes hoy?" hint="Si no sabes, lo estimamos con las cuotas que faltan.">
              <MoneyInput name="current_debt" />
            </Field>
          </>
        )}
      </div>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar crédito"}
      </Button>
    </form>
  );
}
