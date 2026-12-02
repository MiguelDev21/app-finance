"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";
import { ensureMyCode, getMyCode, rotateMyCode, type MyCode, adoptMyCode } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { cn } from "@/lib/cn";

/**
 * Tu código de conexión: uno solo para todos los atajos y el widget.
 * Se puede copiar cuando quieras; solo se cambia si tú lo pides.
 */
export function MyCodeCard({ onCode, compact = false }: { onCode?: (token: string) => void; compact?: boolean }) {
  const { t } = useT();
  const c = t.shortcuts.code;
  const [code, setCode] = useState<MyCode | null>(null);
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    getMyCode()
      .then(setCode)
      .catch(() => setCode({ token: null, legacy: false, error: t.common.error }));
  }, [t.common.error]);

  useEffect(() => {
    if (code?.token) onCode?.(code.token);
  }, [code?.token, onCode]);

  const copy = async () => {
    if (!code?.token) return;
    try {
      await navigator.clipboard.writeText(code.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setVisible(true); // si no se puede copiar, que al menos se vea para copiar a mano
    }
  };

  if (!code) return <div className="h-14 animate-pulse rounded-2xl bg-surface-2" />;

  const masked = code.token ? `${code.token.slice(0, 9)}${"•".repeat(14)}${code.token.slice(-4)}` : "";

  return (
    <div className="space-y-3">
      {code.token ? (
        <>
          {!compact && (
            <p className="text-sm text-muted">
              <Rich text={c.yours} />
            </p>
          )}
          <div className="flex min-w-0 items-stretch gap-2">
            <code className="flex min-w-0 flex-1 select-all items-center break-all rounded-xl bg-surface-2 px-3 py-2.5 font-mono text-[13px] leading-relaxed">
              {visible ? code.token : masked}
            </code>
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? c.hide : c.show}
              className="flex w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted hover:text-text"
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button
              type="button"
              onClick={copy}
              className={cn(
                "flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold transition active:scale-95",
                copied ? "bg-income text-white" : "bg-brand text-brand-ink",
              )}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? t.common.copied : t.common.copy}
            </button>
          </div>
        </>
      ) : code.legacy ? (
        <div className="space-y-3 rounded-2xl bg-debt/12 p-3.5">
          <p className="text-sm leading-relaxed">
            <Rich text={c.legacy} />
          </p>
          <form
            className="flex min-w-0 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("code")?.toString() ?? "";
              start(async () => {
                const r = await adoptMyCode(value);
                setCode(r);
                if (r.token) setNotice(c.adopted);
              });
            }}
          >
            <input
              name="code"
              required
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="pila_…"
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 font-mono text-[13px] outline-none focus:border-text"
            />
            <Button type="submit" variant="brand" disabled={pending}>
              {pending ? t.common.saving : c.adoptBtn}
            </Button>
          </form>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">{c.none}</p>
          <Button
            type="button"
            variant="brand"
            size="lg"
            className="w-full sm:w-auto"
            disabled={pending}
            onClick={() => start(async () => setCode(await ensureMyCode()))}
          >
            <KeyRound className="size-4" /> {pending ? t.shortcuts.s1.creating : c.createMine}
          </Button>
        </>
      )}

      {notice && <p className="text-sm font-semibold text-income">{notice}</p>}
      {code.error && <p className="text-sm text-expense">{code.error}</p>}

      {(code.token || code.legacy) &&
        (confirm ? (
          <div className="space-y-2 rounded-2xl border border-debt/40 bg-debt/10 p-3">
            <p className="text-sm">{c.rotateWarn}</p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" className="flex-1" onClick={() => setConfirm(false)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="flex-1"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await rotateMyCode();
                    setCode(r);
                    setConfirm(false);
                    setVisible(true);
                    if (r.token) setNotice(c.rotated);
                  })
                }
              >
                {c.rotateConfirm}
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text"
          >
            <RefreshCw className="size-3.5" /> {c.rotate}
          </button>
        ))}
    </div>
  );
}
