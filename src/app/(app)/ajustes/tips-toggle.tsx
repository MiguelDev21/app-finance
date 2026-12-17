"use client";

import { useState, useTransition } from "react";
import { Lightbulb } from "lucide-react";
import { setTipsEnabled } from "@/app/actions/agent";
import { cn } from "@/lib/cn";
import { useT } from "@/i18n/client";

/** Interruptor del consejo diario del agente (notificación de la mañana). */
export function TipsToggle({ initial }: { initial: boolean }) {
  const { t } = useT();
  const a = t.agent;
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = () =>
    start(async () => {
      const next = !on;
      setOn(next);
      const r = await setTipsEnabled(next);
      if (!r.ok) {
        setOn(!next);
        setError(r.error ?? null);
      }
    });
  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        role="switch"
        aria-checked={on}
        className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-surface-2"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2">
          <Lightbulb className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{a.tipsToggle}</span>
          <span className="block text-sm text-muted">{on ? a.tipsOn : a.tipsOff}</span>
        </span>
        <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition", on ? "bg-brand" : "bg-surface-2")}>
          <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", on ? "left-6" : "left-1")} />
        </span>
      </button>
      {error && <p className="px-3 text-xs text-expense">{error}</p>}
    </div>
  );
}
