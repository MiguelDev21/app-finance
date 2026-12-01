"use client";

import { useActionState } from "react";
import { createPurchasePlan } from "@/app/actions/debts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import type { Account, Category } from "@/lib/types";

export function PurchasePlanForm({ accounts, categories }: { accounts: Account[]; categories: Category[] }) {
  const [state, action, pending] = useActionState(createPurchasePlan, null);
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="¿Dónde la hiciste?">
          <Select name="account_id" required defaultValue="">
            <option value="" disabled>Elegir…</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="¿Qué compraste?">
          <Input name="description" required placeholder="Ej. Celular en Addi, tenis" />
        </Field>
        <Field label="Valor de la compra">
          <MoneyInput name="principal" required />
        </Field>
        <Field label="Número de cuotas">
          <Input name="installments_total" type="number" min={1} max={120} inputMode="numeric" required defaultValue={3} />
        </Field>
        <Field label="Valor de cada cuota" hint="Si lo dejas vacío lo calculamos (compra ÷ cuotas).">
          <MoneyInput name="installment_amount" />
        </Field>
        <Field label="Fecha de la primera cuota">
          <Input name="first_due_date" type="date" required />
        </Field>
        <Field label="Cuotas ya pagadas">
          <Input name="installments_paid" type="number" min={0} max={120} inputMode="numeric" defaultValue={0} />
        </Field>
        <Field label="Tasa (% E.M.)" hint="Opcional">
          <Input name="interest_rate" inputMode="decimal" placeholder="0" />
        </Field>
        <Field label="Categoría del gasto" className="sm:col-span-2">
          <Select name="category_id" defaultValue="">
            <option value="">Sin categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4 text-sm">
        <input type="checkbox" name="register_expense" defaultChecked className="mt-0.5 size-5 accent-[var(--brand)]" />
        <span>
          <b>Es una compra nueva:</b> registrar el gasto y sumarlo a la deuda. Desmárcalo si la deuda ya estaba incluida en el saldo que pusiste.
        </span>
      </label>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar compra"}
      </Button>
    </form>
  );
}
