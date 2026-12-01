"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Download, Lightbulb } from "lucide-react";
import { createApiToken } from "@/app/actions/settings";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";
import { widgetScript } from "@/lib/widget-script";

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
  const [state, action, pending] = useActionState(createApiToken, null);
  const [copied, setCopied] = useState(false);
  const token = state?.token;
  const script = token ? widgetScript(site, token, w.error) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* seleccionar a mano */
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
            {!token && (
              <form action={action}>
                <input type="hidden" name="name" value="Widget" />
                <Button type="submit" variant="brand" size="lg" className="w-full sm:w-auto" disabled={pending}>
                  {pending ? t.shortcuts.s1.creating : t.shortcuts.s1.create}
                </Button>
                {state?.error && <p className="mt-2 text-sm text-expense">{state.error}</p>}
              </form>
            )}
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
                <pre className="max-h-40 overflow-auto rounded-2xl bg-surface-2 p-3 font-mono text-[11px] leading-snug text-muted">
                  {script}
                </pre>
              </div>
            ) : (
              <p className="text-sm text-muted">{w.s3Pending}</p>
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
        </ol>
      </Card>

      <div className="flex gap-2.5 rounded-2xl bg-brand/25 px-4 py-3 text-sm dark:bg-brand/12">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-text" />
        <p>{w.tip}</p>
      </div>
    </div>
  );
}
