"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { setAiEnabled } from "@/app/actions/settings";
import { cn } from "@/lib/cn";
import { useT } from "@/i18n/client";

/** Interruptor del asistente con IA. */
export function AiToggle({ initial, available }: { initial: boolean; available: boolean }) {
  const { t } = useT();
  const a = t.settings.ai;
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = () =>
    start(async () => {
      const next = !on;
      setOn(next);
      const r = await setAiEnabled(next);
      if (!r.ok) {
        setOn(!next);
        setError(r.error ?? null);
      }
    });
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-surface-2"
        role="switch"
        aria-checked={on}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
          <Sparkles className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{a.title}</span>
          <span className="block text-sm text-muted">{on ? a.on : a.off}</span>
        </span>
        <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition", on ? "bg-brand" : "bg-surface-2")}>
          <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", on ? "left-6" : "left-1")} />
        </span>
      </button>
      {!available && <p className="px-3 text-xs text-debt">{a.noKey}</p>}
      {error && <p className="px-3 text-xs text-expense">{error}</p>}
      <p className="px-3 text-xs leading-relaxed text-muted">{a.privacy}</p>
    </div>
  );
}
