"use client";

import { useActionState } from "react";
import { createRule, testMessage } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";

export function TestMessage() {
  const [state, action, pending] = useActionState(testMessage, null);
  return (
    <form action={action} className="space-y-3">
      <Textarea name="text" placeholder="Ej. Bancolombia: Compraste $45.000,00 en EXITO CALLE 80 con tu T.Deb *1234 el 01/12…" />
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        Ver qué entiende Pila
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
  return (
    <form action={action} className="space-y-3">
      <Field label="Nombre">
        <Input name="name" required placeholder="Ej. Compra Bancolombia" />
      </Field>
      <Field label="Patrón" hint="Ejemplo: Compraste \$(?<amount>[\d.,]+) en (?<merchant>.+?) con">
        <Input name="pattern" required className="font-mono text-sm" spellCheck={false} autoCapitalize="off" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo">
          <Select name="tx_type" defaultValue="expense">
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </Select>
        </Field>
        <Field label="Entidad">
          <Select name="institution_id" defaultValue="">
            <option value="">Detectar</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cuenta" hint="Opcional: fuerza la cuenta">
          <Select name="account_id" defaultValue="">
            <option value="">Detectar</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prioridad" hint="Menor = se prueba primero">
          <Input name="priority" type="number" defaultValue={100} inputMode="numeric" />
        </Field>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm text-income">{state.message}</p>}
      <Button type="submit" variant="brand" className="w-full" disabled={pending}>
        Guardar regla
      </Button>
    </form>
  );
}
