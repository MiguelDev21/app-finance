"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useState } from "react";
import { Check, ChevronDown, Copy, CreditCard, ExternalLink, Lightbulb, TriangleAlert, WifiOff } from "lucide-react";
import { MyCodeCard } from "@/components/my-code";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";

/* ═════════════ Piezas reutilizables ═════════════ */

const TokenCtx = createContext<{ token: string | null; setToken: (t: string) => void }>({ token: null, setToken: () => {} });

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
    <div className={cn("flex gap-2.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed", tone === "warn" ? "bg-debt/12" : "bg-brand/25 dark:bg-brand/12")}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "warn" ? "text-debt" : "text-brand-text")} />
      <div className="min-w-0">
        <Rich text={text} />
      </div>
    </div>
  );
}

function StepCard({ n, title, subtitle, done, children }: { n: number; title: string; subtitle?: string; done?: boolean; children: React.ReactNode }) {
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

/** Campo del JSON: clave, qué poner y valor para copiar. El campo "token" usa el código recién creado. */
function FieldRow({ k, how, value }: { k: string; how: string; value?: string }) {
  const { t } = useT();
  const { token } = useContext(TokenCtx);
  const s3 = t.shortcuts.s3;
  const { copied, copy } = useCopy();
  const shown = k === "token" ? (token ?? t.shortcuts.s1.pending) : value;
  return (
    <li className="min-w-0 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{s3.key}</span>
        <code className="rounded-lg bg-surface-2 px-2 py-0.5 font-mono text-sm font-bold">{k}</code>
        <button type="button" onClick={() => copy(k)} className="ml-auto rounded-lg px-2 py-1 text-xs font-semibold text-brand-text hover:bg-surface-2">
          {copied === k ? s3.copiedKey : s3.copyKey}
        </button>
      </div>
      <div className="mt-2 text-sm leading-relaxed">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{s3.value} · </span>
        <Rich text={how} />
      </div>
      {shown && (
        <div className="mt-2">
          <CopyValue label={s3.pasteValue} value={shown} />
        </div>
      )}
    </li>
  );
}

function Fields({ list }: { list: { k: string; how: string; value?: string }[] }) {
  return (
    <ul className="space-y-2">
      {list.map((f) => (
        <FieldRow key={f.k} {...f} />
      ))}
    </ul>
  );
}

/** Lista de pasos con los campos dentro del paso indicado. */
function Steps({ steps, fields, fieldsAt, tips }: { steps: string[]; fields?: { k: string; how: string; value?: string }[]; fieldsAt?: number; tips?: Record<number, { text: string; tone?: "tip" | "warn" }[]> }) {
  const at = fieldsAt ?? steps.length - 1;
  return (
    <ol className="space-y-4">
      {steps.map((s, i) => (
        <Sub key={i} n={i + 1}>
          <p>
            <Rich text={s} />
          </p>
          {fields && i === at && <Fields list={fields} />}
          {tips?.[i]?.map((tip, j) => <Tip key={j} {...tip} />)}
        </Sub>
      ))}
    </ol>
  );
}

/** Paso 1 de toda guía: tu código de conexión (el mismo para todos los atajos). */
function TokenStep({ n = 1 }: { n?: number }) {
  const { t } = useT();
  const { token, setToken } = useContext(TokenCtx);
  return (
    <StepCard n={n} title={t.shortcuts.code.title} subtitle={t.shortcuts.code.sub} done={!!token}>
      <MyCodeCard onCode={setToken} />
    </StepCard>
  );
}

function OpenShortcuts() {
  const { t } = useT();
  return (
    <a href="shortcuts://" className={buttonClass("outline", "md", "w-full sm:w-auto")}>
      <ExternalLink className="size-4" /> {t.shortcuts.openApp}
    </a>
  );
}

function Troubleshoot() {
  const { t } = useT();
  const s5 = t.shortcuts.s5;
  return (
    <details className="group rounded-2xl border border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold">
        {s5.trouble}
        <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
      </summary>
      <ul className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-muted">
        {s5.checks.map((c, i) => (
          <li key={i}>
            • <Rich text={c} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/* ═════════════ Guías por tipo ═════════════ */

export type GuideKind = "wallet" | "siri" | "sms" | "avisos" | "receipt" | "offline";

export function ShortcutGuide({ kind, endpoint }: { kind: GuideKind; endpoint: string }) {
  // Un solo código para todos los atajos: se carga desde tu cuenta (MyCodeCard) y llena los campos "token".
  const [token, setTokenState] = useState<string | null>(null);
  const setToken = useCallback((v: string) => setTokenState(v), []);
  return (
    <TokenCtx.Provider value={{ token, setToken }}>
      <div className="space-y-5">
        {kind === "wallet" && <WalletGuide endpoint={endpoint} />}
        {kind === "siri" && <SiriGuide endpoint={endpoint} />}
        {kind === "sms" && <SmsGuide endpoint={endpoint} />}
        {kind === "avisos" && <AvisosGuide endpoint={endpoint} />}
        {kind === "receipt" && <ReceiptGuide endpoint={endpoint} />}
        {kind === "offline" && <OfflineGuide endpoint={endpoint} />}
        <AllowNote />
      </div>
    </TokenCtx.Provider>
  );
}

/** En todos los atajos: la primera vez hay que darle "Permitir siempre". */
export function AllowNote() {
  const { t } = useT();
  return (
    <div className="space-y-2">
      <p className="px-1 text-sm font-bold">{t.shortcuts.allowTitle}</p>
      <Tip tone="warn" text={t.shortcuts.allowNote} />
    </div>
  );
}

function UrlStep({ endpoint }: { endpoint: string }) {
  return <CopyValue label="URL" value={endpoint} />;
}

function WalletGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const sc = t.shortcuts;
  return (
    <>
      <Card className="bg-hero text-hero-text">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">{sc.heroKicker}</p>
        <h2 className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">{sc.heroTitle}</h2>
        <p className="mt-2 text-sm text-hero-text/70">
          <Rich text={sc.heroText} />
        </p>
      </Card>

      <TokenStep n={1} />

      <StepCard n={2} title={sc.s2.title} subtitle={sc.s2.sub}>
        <OpenShortcuts />
        <Steps
          steps={sc.s2.steps}
          tips={{
            3: [{ text: sc.s2.tipCards, tone: "warn" }],
            5: [{ text: sc.s2.tipConfirm }],
            [sc.s2.steps.length - 1]: [{ text: sc.s2.tipIos26, tone: "warn" }],
          }}
        />
      </StepCard>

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
            <UrlStep endpoint={endpoint} />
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
            <Tip text={sc.s3.tipEnglish} />
            <Fields
              list={[
                { k: "token", how: sc.s3.fieldToken },
                { k: "kind", how: sc.s3.fieldKind, value: "wallet" },
                { k: "amount", how: sc.s3.fieldAmount },
                { k: "merchant", how: sc.s3.fieldMerchant },
                { k: "card", how: sc.s3.fieldCard },
              ]}
            />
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

      <StepCard n={4} title={sc.s5.title} subtitle={sc.s5.sub}>
        <p className="text-[15px]">
          <Rich text={sc.s5.text} />
        </p>
        <Troubleshoot />
      </StepCard>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/ajustes/tarjetas" className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 transition active:scale-[0.98] hover:bg-surface-2">
          <CreditCard className="size-6 shrink-0 text-brand-text" />
          <span className="min-w-0">
            <span className="block font-bold">{sc.s4.title}</span>
            <span className="block text-sm text-muted">{sc.s4.tip}</span>
          </span>
        </Link>
        <Link href="/ajustes/atajos/sin-conexion" className="flex items-center gap-3 rounded-card border border-brand/60 bg-surface p-4 transition active:scale-[0.98] hover:bg-surface-2">
          <WifiOff className="size-6 shrink-0 text-brand-text" />
          <span className="min-w-0">
            <span className="block font-bold">{t.inbox.offlineTitle}</span>
            <span className="block text-sm text-muted">{t.inbox.offlineBadge}</span>
          </span>
        </Link>
      </div>
    </>
  );
}

function SiriGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const x = t.shortcuts.extra;
  const h = t.shortcuts.hub;
  return (
    <>
      <Card className="bg-hero text-hero-text">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">{x.siri.badge}</p>
        <p className="mt-2 text-[15px] text-hero-text/85">{x.siri.intro}</p>
      </Card>
      <TokenStep n={1} />
      <StepCard n={2} title={h.stepBuild}>
        <OpenShortcuts />
        <UrlStep endpoint={endpoint} />
        <Steps
          steps={x.siri.steps}
          fieldsAt={2}
          fields={[
            { k: "token", how: x.sameToken },
            { k: "kind", how: x.word, value: "quick" },
            { k: "text", how: x.siri.text },
          ]}
        />
      </StepCard>
    </>
  );
}

function SmsGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const x = t.shortcuts.extra;
  const h = t.shortcuts.hub;
  return (
    <>
      <Card>
        <p className="text-[15px]">{x.sms.intro}</p>
      </Card>
      <TokenStep n={1} />
      <StepCard n={2} title={h.stepBuild}>
        <OpenShortcuts />
        <UrlStep endpoint={endpoint} />
        <Steps
          steps={x.sms.steps}
          fieldsAt={3}
          fields={[
            { k: "token", how: x.sameToken },
            { k: "kind", how: x.word, value: "sms" },
            { k: "text", how: x.sms.text },
            { k: "sender", how: x.sms.sender },
          ]}
        />
      </StepCard>
      <Card className="text-sm text-muted">
        <Link href="/ajustes/reglas" className="font-semibold text-brand-text">
          {t.settings.rules} →
        </Link>{" "}
        {t.settings.rulesSub}
      </Card>
    </>
  );
}

function AvisosGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const x = t.shortcuts.extra;
  const h = t.shortcuts.hub;
  return (
    <>
      <Card>
        <p className="text-[15px]">{x.notif.intro}</p>
      </Card>
      <TokenStep n={1} />
      <StepCard n={2} title={h.stepBuild}>
        <OpenShortcuts />
        <UrlStep endpoint={endpoint} />
        <Steps
          steps={x.notif.steps}
          fieldsAt={2}
          fields={[
            { k: "token", how: x.sameToken },
            { k: "kind", how: x.word, value: "notification" },
            { k: "title", how: x.notif.title2 },
            { k: "text", how: x.notif.body },
            { k: "sender", how: x.notif.app },
          ]}
        />
      </StepCard>
    </>
  );
}

function ReceiptGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const x = t.shortcuts.extra;
  const r = x.receipt;
  const h = t.shortcuts.hub;
  return (
    <>
      <Card>
        <p className="text-[15px]">{r.intro}</p>
      </Card>
      <TokenStep n={1} />
      <StepCard n={2} title={h.stepBuild}>
        <OpenShortcuts />
        <UrlStep endpoint={endpoint} />
        <Steps
          steps={r.steps}
          fieldsAt={3}
          fields={[
            { k: "token", how: x.sameToken },
            { k: "kind", how: x.word, value: "notification" },
            { k: "text", how: r.text },
            { k: "sender", how: x.word, value: "Comprobante" },
          ]}
          tips={{ 5: [{ text: r.tipOpen }, { text: r.tipShare }] }}
        />
      </StepCard>
    </>
  );
}

function OfflineGuide({ endpoint }: { endpoint: string }) {
  const { t } = useT();
  const ib = t.inbox;
  const x = t.shortcuts.extra;
  return (
    <>
      <Card className="bg-hero text-hero-text">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">{ib.offlineBadge}</p>
        <p className="mt-2 text-[15px] text-hero-text/85">{ib.offlineIntro}</p>
      </Card>
      <TokenStep n={1} />
      <StepCard n={2} title={ib.offlineTitle}>
        <OpenShortcuts />
        <UrlStep endpoint={endpoint} />
        <Steps
          steps={ib.offlineSteps}
          fieldsAt={5}
          fields={[
            { k: "token", how: x.sameToken },
            { k: "batch", how: ib.offlineTip },
          ]}
        />
      </StepCard>
      <StepCard n={3} title={ib.flushTitle} subtitle={ib.flushIntro}>
        <Steps steps={ib.flushSteps} />
      </StepCard>
    </>
  );
}
