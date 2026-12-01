"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Lightbulb, TriangleAlert } from "lucide-react";
import { createApiToken } from "@/app/actions/settings";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";

/* ───────────── Piezas reutilizables ───────────── */

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* el usuario puede seleccionar y copiar a mano */
    }
  };
  return { copied, copy };
}

/** Un valor para pegar en el atajo, con botón grande de copiar. */
function CopyValue({ label, value }: { label: string; value: string }) {
  const { t } = useT();
  const { copied, copy } = useCopy();
  const done = copied === value;
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-3">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      <div className="flex min-w-0 items-stretch gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded-xl bg-surface-2 px-3 py-2.5 font-mono text-[13px] leading-relaxed">
          {value}
        </code>
        <button
          type="button"
          onClick={() => copy(value)}
          className={cn(
            "flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold transition active:scale-95",
            done ? "bg-income text-white" : "bg-brand text-brand-ink",
          )}
        >
          {done ? <Check className="size-4" /> : <Copy className="size-4" />}
          {done ? t.common.copied : t.common.copy}
        </button>
      </div>
    </div>
  );
}

function Sub({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-text text-xs font-extrabold text-bg">{n}</span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-[15px] leading-relaxed">{children}</div>
    </li>
  );
}

function Tip({ tone = "tip", text }: { tone?: "tip" | "warn"; text: string }) {
  const Icon = tone === "warn" ? TriangleAlert : Lightbulb;
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed",
        tone === "warn" ? "bg-debt/12" : "bg-brand/25 dark:bg-brand/12",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "warn" ? "text-debt" : "text-brand-text")} />
      <div className="min-w-0">
        <Rich text={text} />
      </div>
    </div>
  );
}

function StepCard({
  n,
  title,
  subtitle,
  done,
  children,
}: {
  n: number;
  title: string;
  subtitle?: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold",
            done ? "bg-income text-white" : "bg-brand text-brand-ink",
          )}
        >
          {done ? <Check className="size-5" /> : n}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

/** Campo del JSON: clave, qué poner y (si aplica) valor para copiar. */
export function FieldRow({ k, how, value }: { k: string; how: string; value?: string }) {
  const { t } = useT();
  const s3 = t.shortcuts.s3;
  const { copied, copy } = useCopy();
  return (
    <li className="min-w-0 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{s3.key}</span>
        <code className="rounded-lg bg-surface-2 px-2 py-0.5 font-mono text-sm font-bold">{k}</code>
        <button
          type="button"
          onClick={() => copy(k)}
          className="ml-auto rounded-lg px-2 py-1 text-xs font-semibold text-brand-text hover:bg-surface-2"
        >
          {copied === k ? s3.copiedKey : s3.copyKey}
        </button>
      </div>
      <div className="mt-2 text-sm leading-relaxed">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{s3.value} · </span>
        <Rich text={how} />
      </div>
      {value && (
        <div className="mt-2">
          <CopyValue label={s3.pasteValue} value={value} />
        </div>
      )}
    </li>
  );
}

/* ───────────── Guía principal ───────────── */

export function AtajosWizard({ endpoint, installUrl }: { endpoint: string; installUrl?: string }) {
  const { t } = useT();
  const sc = t.shortcuts;
  const [state, action, pending] = useActionState(createApiToken, null);
  const token = state?.token;

  return (
    <div className="space-y-5">
      <Card className="bg-hero text-hero-text">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">{sc.heroKicker}</p>
        <h2 className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">{sc.heroTitle}</h2>
        <p className="mt-2 text-sm text-hero-text/70">
          <Rich text={sc.heroText} />
        </p>
        <a href="shortcuts://" className={buttonClass("brand", "md", "mt-4 w-full sm:w-auto")}>
          <ExternalLink className="size-4" /> {sc.openApp}
        </a>
      </Card>

      {installUrl && (
        <Card className="border-brand">
          <Badge tone="brand">{sc.easier}</Badge>
          <h2 className="mt-2 text-lg font-bold">{sc.installTitle}</h2>
          <p className="mt-1 text-sm text-muted">{sc.installText}</p>
          <a href={installUrl} className={buttonClass("brand", "md", "mt-3 w-full sm:w-auto")}>
            {sc.installBtn}
          </a>
        </Card>
      )}

      {/* PASO 1 */}
      <StepCard n={1} title={sc.s1.title} subtitle={sc.s1.sub} done={!!token}>
        {token ? (
          <>
            <CopyValue label={sc.s1.label} value={token} />
            <Tip tone="warn" text={sc.s1.warn} />
          </>
        ) : (
          <form action={action} className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input name="name" placeholder={sc.s1.ph} className="min-w-0 sm:flex-1" />
              <Button type="submit" variant="brand" size="lg" className="w-full shrink-0 sm:w-auto" disabled={pending}>
                {pending ? sc.s1.creating : sc.s1.create}
              </Button>
            </div>
            {state?.error && <p className="text-sm text-expense">{state.error}</p>}
            <p className="text-xs text-muted">{sc.s1.hint}</p>
          </form>
        )}
      </StepCard>

      {/* PASO 2 */}
      <StepCard n={2} title={sc.s2.title} subtitle={sc.s2.sub}>
        <ol className="space-y-4">
          {sc.s2.steps.map((text, i) => (
            <Sub key={i} n={i + 1}>
              <p>
                <Rich text={text} />
              </p>
              {i === 3 && <Tip tone="warn" text={sc.s2.tipCards} />}
              {i === 5 && <Tip text={sc.s2.tipConfirm} />}
              {i === sc.s2.steps.length - 1 && <Tip tone="warn" text={sc.s2.tipIos26} />}
            </Sub>
          ))}
        </ol>
      </StepCard>

      {/* PASO 3 */}
      <StepCard n={3} title={sc.s3.title} subtitle={sc.s3.sub}>
        <ol className="space-y-4">
          <Sub n={1}>
            <p>
              <Rich text={sc.s3.step1} />
            </p>
          </Sub>
          <Sub n={2}>
            <p>
              <Rich text={sc.s3.step2} />
            </p>
            <CopyValue label="URL" value={endpoint} />
          </Sub>
          <Sub n={3}>
            <p>
              <Rich text={sc.s3.step3} />
            </p>
          </Sub>
          <Sub n={4}>
            <p>
              <Rich text={sc.s3.step4} />
            </p>
          </Sub>
          <Sub n={5}>
            <p>
              <Rich text={sc.s3.step5} />
            </p>
            <Tip text={sc.s3.tipHeaders} />
            <Tip text={sc.s3.tipEnglish} />
            <ul className="space-y-2">
              <FieldRow k="token" how={sc.s3.fieldToken} value={token ?? sc.s1.pending} />
              <FieldRow k="kind" how={sc.s3.fieldKind} value="wallet" />
              <FieldRow k="amount" how={sc.s3.fieldAmount} />
              <FieldRow k="merchant" how={sc.s3.fieldMerchant} />
              <FieldRow k="card" how={sc.s3.fieldCard} />
            </ul>
            <Tip tone="warn" text={sc.s3.tipVariable} />
            <Tip text={sc.s3.tipNames} />
          </Sub>
          <Sub n={6}>
            <p>
              <Rich text={sc.s3.step6} />
            </p>
          </Sub>
        </ol>
      </StepCard>

      {/* PASO 4 */}
      <StepCard n={4} title={sc.s4.title} subtitle={sc.s4.sub}>
        <p className="text-[15px] leading-relaxed">
          <Rich text={sc.s4.text} />
        </p>
        <Tip text={sc.s4.tip} />
        <Link href="/ajustes/tarjetas" className={buttonClass("outline", "md", "w-full sm:w-auto")}>
          {sc.s4.go}
        </Link>
      </StepCard>

      {/* PASO 5 */}
      <StepCard n={5} title={sc.s5.title} subtitle={sc.s5.sub}>
        <p className="text-[15px]">
          <Rich text={sc.s5.text} />
        </p>
        <details className="group rounded-2xl border border-border">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold">
            {sc.s5.trouble}
            <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
          </summary>
          <ul className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-muted">
            {sc.s5.checks.map((c, i) => (
              <li key={i}>
                • <Rich text={c} />
              </li>
            ))}
          </ul>
        </details>
      </StepCard>
    </div>
  );
}

/* ───────────── Guías extra (SMS, notificaciones, Siri) ───────────── */

export function ExtraGuide({
  title,
  badge,
  intro,
  steps,
  fields,
  fieldsAt,
  open,
}: {
  title: string;
  badge: string;
  intro: string;
  steps: string[];
  fields: { k: string; how: string; value?: string }[];
  /** Índice del paso después del cual se muestran los campos (por defecto, el último). */
  fieldsAt?: number;
  open?: boolean;
}) {
  const at = fieldsAt ?? steps.length - 1;
  const fieldList =
    fields.length > 0 ? (
      <ul className="space-y-2">
        {fields.map((f) => (
          <FieldRow key={f.k} k={f.k} how={f.how} value={f.value} />
        ))}
      </ul>
    ) : null;
  return (
    <details open={open} className="group min-w-0 rounded-card border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">{title}</h3>
            <Badge>{badge}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{intro}</p>
        </div>
        <ChevronDown className="mt-1 size-5 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-4 pb-5 sm:px-5">
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <Sub key={i} n={i + 1}>
              <p>
                <Rich text={s} />
              </p>
              {i === at && fieldList}
            </Sub>
          ))}
        </ol>
      </div>
    </details>
  );
}
