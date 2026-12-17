"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, ChevronRight, Inbox, Sparkles } from "lucide-react";
import { todayTip } from "@/app/actions/agent";
import { AgentText } from "@/components/agent/agent-text";
import { SectionLink } from "@/components/shell/nav-stack";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";

export type AgentAlert = { text: string; tone: "urgent" | "soon" | "info"; href: string };

/** El agente en el inicio: consejo del día, lo que está vigilando y atajos para preguntarle. */
export function AgentCard({
  initialTip,
  alerts,
  aiOn,
  inChat = false,
}: {
  initialTip: string | null;
  alerts: AgentAlert[];
  aiOn: boolean;
  inChat?: boolean;
}) {
  const { t } = useT();
  const a = t.agent;
  const [tip, setTip] = useState(initialTip);
  const [loading, setLoading] = useState(!initialTip);

  useEffect(() => {
    if (initialTip) return;
    let alive = true;
    todayTip()
      .then((x) => alive && setTip(x))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [initialTip]);

  const Icon = { urgent: AlertTriangle, soon: CalendarClock, info: Inbox };
  return (
    <section className="overflow-hidden rounded-card border border-brand/40 bg-gradient-to-br from-brand/15 via-surface to-surface">
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
            <Sparkles className="size-5" />
            {aiOn && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-income ring-2 ring-surface" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">{a.tipTitle}</p>
            <p className="truncate text-sm font-bold">{a.title}</p>
          </div>
        </div>

        <div className="mt-3 text-[15px]">
          {loading ? (
            <div className="space-y-2" aria-label={a.tipLoading}>
              <div className="h-3.5 w-11/12 animate-pulse rounded bg-surface-2" />
              <div className="h-3.5 w-8/12 animate-pulse rounded bg-surface-2" />
            </div>
          ) : tip ? (
            <AgentText text={tip} />
          ) : (
            <p className="text-muted">{a.allGood}</p>
          )}
        </div>

        {alerts.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{a.alertsTitle}</p>
            <ul className="space-y-1.5">
              {alerts.slice(0, 3).map((al, i) => {
                const I = Icon[al.tone];
                return (
                  <li key={i}>
                    <SectionLink
                      href={al.href}
                      className="flex items-center gap-2 rounded-xl bg-surface-2/70 px-3 py-2 text-sm active:scale-[0.99]"
                    >
                      <I className={cn("size-4 shrink-0", al.tone === "urgent" ? "text-expense" : al.tone === "soon" ? "text-debt" : "text-muted")} />
                      <span className="min-w-0 flex-1 truncate">{al.text}</span>
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </SectionLink>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {aiOn && !inChat && (
          <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5 [scrollbar-width:none]">
            {a.suggestions.slice(0, 3).map((q) => (
              <SectionLink
                key={q}
                href={`/agente?q=${encodeURIComponent(q)}`}
                className="shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold active:scale-95"
              >
                {q}
              </SectionLink>
            ))}
          </div>
        )}
      </div>
      {!inChat && (
      <SectionLink
        href="/agente"
        className="flex items-center justify-between border-t border-border/70 px-4 py-3 text-sm font-bold sm:px-5"
      >
        {a.talk} <ChevronRight className="size-4" />
      </SectionLink>
      )}
    </section>
  );
}
