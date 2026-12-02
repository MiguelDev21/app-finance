"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Lightbulb, Share } from "lucide-react";
import { getMyCode } from "@/app/actions/settings";
import { MyCodeCard } from "@/components/my-code";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";
import { WIDGET_DESIGNS, widgetScript } from "@/lib/widget-script";

function Step({ n, done, children }: { n: number; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
          done ? "bg-income text-white" : "bg-brand text-brand-ink",
        )}
      >
        {done ? <Check className="size-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 space-y-3 pt-1 text-[15px] leading-relaxed">{children}</div>
    </li>
  );
}

export function WidgetSetup({ site }: { site: string }) {
  const { t } = useT();
  const w = t.widget;
  const [token, setTokenState] = useState<string | null>(null);
  const setToken = useCallback((v: string) => setTokenState(v), []);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const script = token ? widgetScript(site, token, w.error) : "";

  // El script no depende solo del paso 2: si ya tienes código, se busca de una vez.
  useEffect(() => {
    setCanShare(typeof navigator.share === "function");
    getMyCode()
      .then((c) => c.token && setTokenState((cur) => cur ?? c.token))
      .catch(() => {});
  }, []);

  const done = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      return done();
    } catch {
      // Safari a veces no deja usar el portapapeles moderno: plan B con el cuadro de texto
    }
    const el = area.current;
    if (el) {
      el.focus();
      el.select();
      el.setSelectionRange(0, script.length);
      if (document.execCommand?.("copy")) return done();
    }
    setManual(true); // queda seleccionado: el usuario toca "Copiar" en el menú de iOS
  };

  const share = async () => {
    try {
      await navigator.share({ text: script });
    } catch {
      /* canceló */
    }
  };

  return (
    <div className="space-y-5">
      {/* Vista previa */}
      <Card className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{w.preview}</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex size-36 flex-col justify-between rounded-[26px] bg-[#0F1A14] p-3.5 text-[#F4F8EF] shadow-lg">
            <div className="flex items-center gap-1.5 text-sm font-extrabold">
              <span className="flex items-end gap-[2px]">
                <span className="h-2 w-[4px] rounded-full bg-[#C6F24E]/55" />
                <span className="h-3 w-[4px] rounded-full bg-[#C6F24E]/80" />
                <span className="h-4 w-[4px] rounded-full bg-[#C6F24E]" />
              </span>
              pila
            </div>
            <div>
              <p className="text-[9px] text-white/60">{t.home.freeToSpend}</p>
              <p className="text-xl font-extrabold leading-tight">$1.284.500</p>
              <div className="mt-2 h-1.5 rounded-full bg-white/15">
                <div className="h-full w-2/3 rounded-full bg-[#C6F24E]" />
              </div>
            </div>
          </div>
          <p className="max-w-[16rem] text-sm text-muted">
            <Rich text={w.why} />
          </p>
        </div>
      </Card>

      <Card>
        <ol className="space-y-6">
          <Step n={1}>
            <p>
              <Rich text={w.s1} />
            </p>
            <a
              href="https://apps.apple.com/app/scriptable/id1405459188"
              target="_blank"
              rel="noreferrer"
              className={buttonClass("outline", "md", "w-full sm:w-auto")}
            >
              <Download className="size-4" /> {w.s1Btn}
            </a>
          </Step>

          <Step n={2} done={!!token}>
            <p>
              <Rich text={w.s2} />
            </p>
            <MyCodeCard onCode={setToken} compact />
          </Step>

          <Step n={3} done={copied}>
            <p>
              <Rich text={w.s3} />
            </p>
            {token ? (
              <div className="space-y-2">
                <Button type="button" variant={copied ? "outline" : "brand"} size="lg" className="w-full" onClick={copy}>
                  {copied ? <Check className="size-5 text-income" /> : <Copy className="size-5" />}
                  {copied ? t.common.copied : `${t.common.copy} · ${w.s3Label}`}
                </Button>
                {canShare && (
                  <Button type="button" variant="outline" className="w-full" onClick={share}>
                    <Share className="size-4" /> {w.shareScript}
                  </Button>
                )}
                {manual && <p className="text-sm font-medium text-debt">{w.manualCopy}</p>}
                <textarea
                  ref={area}
                  readOnly
                  value={script}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-40 w-full resize-none rounded-2xl bg-surface-2 p-3 font-mono text-[11px] leading-snug text-muted"
                />
              </div>
            ) : (
              <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">{w.s3Pending}</p>
            )}
          </Step>

          <Step n={4}>
            <p>
              <Rich text={w.s4} />
            </p>
          </Step>
          <Step n={5}>
            <p>
              <Rich text={w.s5} />
            </p>
          </Step>
          <Step n={6}>
            <p>
              <Rich text={w.s6} />
            </p>
          </Step>
          <Step n={7}>
            <p>
              <Rich text={w.s7} />
            </p>
            <DesignPicker />
          </Step>
        </ol>
      </Card>

      <div className="flex gap-2.5 rounded-2xl bg-brand/25 px-4 py-3 text-sm dark:bg-brand/12">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-text" />
        <p>{w.tip}</p>
      </div>
    </div>
  );
}

/** Lista de diseños: toca uno para copiar su nombre y pegarlo en "Parameter". */
function DesignPicker() {
  const { t } = useT();
  const w = t.widget;
  const [copied, setCopied] = useState<string | null>(null);
  const [theme, setTheme] = useState<"" | "claro" | "auto">("");
  const copy = async (name: string) => {
    const value = theme ? `${name} ${theme}` : name;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      /* sin portapapeles: el nombre se ve en pantalla igual */
    }
    setCopied(value);
    setTimeout(() => setCopied(null), 1800);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(["", "claro", "auto"] as const).map((th) => (
          <button
            key={th || "oscuro"}
            type="button"
            aria-pressed={theme === th}
            onClick={() => setTheme(th)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              theme === th ? "border-text bg-text text-bg" : "border-border text-muted"
            }`}
          >
            {w.themes[th || "oscuro"]}
          </button>
        ))}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {WIDGET_DESIGNS.map((name) => {
          const value = theme ? `${name} ${theme}` : name;
          return (
            <li key={name}>
              <button
                type="button"
                onClick={() => copy(name)}
                className="flex w-full items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-left transition hover:bg-surface-2 active:scale-[0.98]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-sm font-bold">{value}</span>
                  <span className="block text-xs text-muted">{w.designs[name]}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-brand-text">
                  {copied === value ? t.common.copied : t.common.copy}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
