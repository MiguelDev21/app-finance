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
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";
import type { Institution } from "@/lib/types";

export function OnboardingForm({ defaultName, institutions }: { defaultName: string; institutions: Institution[] }) {
  const [payMode, setPayMode] = useState<"monthly" | "biweekly">("monthly");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { t } = useT();
  const o = t.onboarding;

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
        <Step n={1} title={o.step1} />
        <Field label={o.name}>
          <Input name="full_name" defaultValue={defaultName} autoComplete="name" />
        </Field>
        <Field label={o.salary} hint={o.salaryHint}>
          <MoneyInput name="monthly_income" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={o.payFrequency}>
            <Select name="pay_mode" value={payMode} onChange={(e) => setPayMode(e.target.value as "monthly" | "biweekly")}>
              <option value="monthly">{o.monthly}</option>
              <option value="biweekly">{o.biweekly}</option>
            </Select>
          </Field>
          {payMode === "monthly" ? (
            <Field label={o.payDay}>
              <Input name="pay_day" type="number" min={1} max={31} defaultValue={30} inputMode="numeric" />
            </Field>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label={o.pay1}>
                <Input name="pay_day_1" type="number" min={1} max={31} defaultValue={15} inputMode="numeric" />
              </Field>
              <Field label={o.pay2}>
                <Input name="pay_day_2" type="number" min={1} max={31} defaultValue={30} inputMode="numeric" />
              </Field>
            </div>
          )}
        </div>
      </Card>

      <Card className="space-y-4">
        <Step n={2} title={o.step2} />
        <p className="-mt-2 text-sm text-muted">
          <Rich text={o.step2Hint} />
        </p>
        {institutions.length === 0 && (
          <p className="rounded-2xl border border-expense/30 bg-expense/10 px-4 py-3 text-sm text-expense">
            {o.noInstitutions}
          </p>
        )}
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
          <Step n={3} title={o.step3} />
          <p className="-mt-2 text-sm text-muted">{o.step3Hint}</p>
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
                  <Field label={i.kind === "bnpl" ? o.currentDebt : o.balance}>
                    <MoneyInput name={`bal_${i.id}`} />
                  </Field>
                  {i.kind === "bnpl" && (
                    <Field label={o.limit}>
                      <MoneyInput name={`limit_${i.id}`} />
                    </Field>
                  )}
                  <Field label={o.usage}>
                    <Select name={`prio_${i.id}`} defaultValue={i.id === "falabella" ? "poco_uso" : "principal"}>
                      <option value="principal">{t.priority.principal}</option>
                      <option value="secundario">{t.priority.secundario}</option>
                      <option value="poco_uso">{t.priority.poco_uso}</option>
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
  const { t } = useT();
  return (
    <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
      {pending ? t.common.saving : t.onboarding.finish}
    </Button>
  );
}
