"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUp, Sparkles, Trash2 } from "lucide-react";
import { askAgentChat, clearAgentChat } from "@/app/actions/agent";
import { AgentText } from "@/components/agent/agent-text";
import type { AgentMessage } from "@/lib/ai/assistant";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";

function Avatar() {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-ink">
      <Sparkles className="size-4" />
    </span>
  );
}

/** Conversación con el agente. */
export function AgentChat({
  initial,
  firstName,
  aiOn,
  autoAsk,
}: {
  initial: AgentMessage[];
  firstName: string;
  aiOn: boolean;
  autoAsk?: string;
}) {
  const { t } = useT();
  const a = t.agent;
  const [msgs, setMsgs] = useState<AgentMessage[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: msgs.length > initial.length ? "smooth" : "auto", block: "end" });
  }, [msgs, pending, initial.length]);

  const send = (q: string) => {
    const question = q.trim();
    if (!question || pending || !aiOn) return;
    setError(null);
    setText("");
    setMsgs((m) => [...m, { id: `u${Date.now()}`, role: "user", kind: "chat", content: question, created_at: new Date().toISOString() }]);
    start(async () => {
      const r = await askAgentChat(question);
      if (r.ok) setMsgs((m) => [...m, r.reply]);
      else setError(r.error);
    });
  };

  // Pregunta que viene desde el inicio (/agente?q=…)
  useEffect(() => {
    if (autoAsk && !asked.current) {
      asked.current = true;
      window.history.replaceState(null, "", "/agente");
      send(autoAsk);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAsk]);

  const clear = () =>
    start(async () => {
      await clearAgentChat();
      setMsgs((m) => m.filter((x) => x.kind !== "chat"));
    });

  const hasChat = msgs.some((m) => m.kind === "chat");

  return (
    <div className="flex min-h-[60dvh] flex-col">
      <div className="flex-1 space-y-4 pb-4">
        <div className="flex gap-2.5">
          <Avatar />
          <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-surface px-3.5 py-2.5 text-[15px]">{a.hello(firstName)}</div>
        </div>

        {msgs.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-text px-3.5 py-2.5 text-[15px] text-bg">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={m.id} className="flex gap-2.5">
              <Avatar />
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[15px]",
                  m.kind === "tip" ? "border border-brand/40 bg-brand/10" : m.kind === "alert" ? "border border-debt/40 bg-debt/10" : "bg-surface",
                )}
              >
                {m.kind !== "chat" && (
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">
                    {m.kind === "tip" ? a.tipTitle : a.remindTitle} ·{" "}
                    {new Date(m.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </p>
                )}
                <AgentText text={m.content} />
              </div>
            </div>
          ),
        )}

        {pending && (
          <div className="flex gap-2.5">
            <Avatar />
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-surface px-4 py-3" aria-label={a.thinking}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          </div>
        )}
        {error && <p className="rounded-xl bg-expense/10 px-3 py-2 text-sm text-expense">{error}</p>}

        {!hasChat && aiOn && !pending && (
          <div className="flex flex-wrap gap-2 pt-1">
            {a.suggestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-semibold transition active:scale-95"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex items-end gap-2 rounded-3xl border border-border bg-surface/95 p-2 shadow-lg backdrop-blur-xl lg:bottom-4"
      >
        {hasChat && (
          <button type="button" onClick={clear} disabled={pending} aria-label={a.clear} className="p-2 text-muted hover:text-text">
            <Trash2 className="size-5" />
          </button>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          rows={1}
          maxLength={1000}
          disabled={!aiOn}
          placeholder={aiOn ? a.placeholder : a.offline}
          className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={!text.trim() || pending || !aiOn}
          aria-label={a.send}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-ink transition active:scale-90 disabled:opacity-40"
        >
          <ArrowUp className="size-5" strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
}
