"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="Nombre">
        <Input name="full_name" defaultValue={profile.full_name ?? ""} />
      </Field>
      <Field label="Salario mensual neto">
        <MoneyInput name="monthly_income" defaultValue={Number(profile.monthly_income)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Día de pago">
          <Input name="pay_day_1" type="number" min={1} max={31} inputMode="numeric" defaultValue={profile.pay_days?.[0] ?? 30} />
        </Field>
        <Field label="2do pago (quincenal)" hint="Vacío si es mensual">
          <Input name="pay_day_2" type="number" min={1} max={31} inputMode="numeric" defaultValue={profile.pay_days?.[1] ?? ""} />
        </Field>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm text-income">{state.message}</p>}
      <Button type="submit" variant="brand" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
