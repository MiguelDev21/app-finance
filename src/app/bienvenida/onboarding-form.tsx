"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { completeOnboarding } from "@/app/actions/onboarding";
import { InstitutionBadge } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { cn } from "@/lib/cn";
import type { Institution } from "@/lib/types";

export function OnboardingForm({ defaultName, institutions }: { defaultName: string; institutions: Institution[] }) {
  const [payMode, setPayMode] = useState<"monthly" | "biweekly">("monthly");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <form action={completeOnboarding} className="mt-8 space-y-6">
      <Card className="space-y-4">
        <Step n={1} title="Tú y tu salario" />
        <Field label="¿Cómo te llamamos?">
          <Input name="full_name" defaultValue={defaultName} autoComplete="name" />
        </Field>
        <Field label="Salario mensual (lo que te llega)" hint="Neto, después de descuentos. Sirve para calcular cuánto te queda libre.">
          <MoneyInput name="monthly_income" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿Cada cuánto te pagan?">
            <Select name="pay_mode" value={payMode} onChange={(e) => setPayMode(e.target.value as "monthly" | "biweekly")}>
              <option value="monthly">Mensual</option>
              <option value="biweekly">Quincenal</option>
            </Select>
          </Field>
          {payMode === "monthly" ? (
            <Field label="Día de pago">
              <Input name="pay_day" type="number" min={1} max={31} defaultValue={30} inputMode="numeric" />
            </Field>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="1er pago">
                <Input name="pay_day_1" type="number" min={1} max={31} defaultValue={15} inputMode="numeric" />
              </Field>
              <Field label="2do pago">
                <Input name="pay_day_2" type="number" min={1} max={31} defaultValue={30} inputMode="numeric" />
              </Field>
            </div>
          )}
        </div>
      </Card>

      <Card className="space-y-4">
        <Step n={2} title="¿Qué bancos y billeteras usas?" />
        <p className="-mt-2 text-sm text-muted">
          Marca cuáles usas y qué tanto. Las de “poco uso” no te llenan el panel. Tus tarjetas de crédito y créditos los agregas después en <b>Deudas</b>.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {institutions
            .filter((i) => i.id !== "otro")
            .map((i) => {
              const on = selected.has(i.id);
              return (
                <button
                  type="button"
                  key={i.id}
                  onClick={() => toggle(i.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-3 text-left transition",
                    on ? "border-text bg-surface-2" : "border-border hover:bg-surface-2",
                  )}
                  aria-pressed={on}
                >
                  <InstitutionBadge name={i.name} color={i.color} size="sm" />
                  <span className="flex-1 text-sm font-semibold">{i.name}</span>
                  <span className={cn("flex size-6 items-center justify-center rounded-full", on ? "bg-brand text-brand-ink" : "bg-surface-2")}>
                    {on && <Check className="size-4" />}
                  </span>
                </button>
              );
            })}
        </div>
      </Card>

      {selected.size > 0 && (
        <Card className="space-y-4">
          <Step n={3} title="¿Cuánto tienes hoy?" />
          <p className="-mt-2 text-sm text-muted">Saldo actual de cada una. En Addi o Sistecrédito pon lo que debes hoy y tu cupo.</p>
          {institutions
            .filter((i) => selected.has(i.id))
            .map((i) => (
              <div key={i.id} className="rounded-2xl border border-border p-4">
                <input type="hidden" name={`inst_${i.id}`} value="on" />
                <div className="mb-3 flex items-center gap-3">
                  <InstitutionBadge name={i.name} color={i.color} size="sm" />
                  <span className="font-semibold">{i.name}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label={i.kind === "bnpl" ? "Deuda actual" : "Saldo"}>
                    <MoneyInput name={`bal_${i.id}`} />
                  </Field>
                  {i.kind === "bnpl" && (
                    <Field label="Cupo">
                      <MoneyInput name={`limit_${i.id}`} />
                    </Field>
                  )}
                  <Field label="¿Qué tanto la usas?">
                    <Select name={`prio_${i.id}`} defaultValue={i.id === "falabella" ? "poco_uso" : "principal"}>
                      <option value="principal">Principal</option>
                      <option value="secundario">Secundaria</option>
                      <option value="poco_uso">Poco uso</option>
                    </Select>
                  </Field>
                </div>
              </div>
            ))}
        </Card>
      )}

      <Submit />
    </form>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-brand-ink">{n}</span>
      <h2 className="text-lg font-bold">{title}</h2>
    </div>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
      {pending ? "Guardando…" : "Listo, ver mi panel"}
    </Button>
  );
}
