"use client";

import { useTransition } from "react";
import { setLanguage } from "@/app/actions/language";
import { LANGS, type Lang } from "@/i18n";
import { cn } from "@/lib/cn";

export function LanguageSwitch({ current }: { current: Lang }) {
  const [pending, start] = useTransition();
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup">
      {LANGS.map((l) => {
        const active = l.value === current;
        return (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={pending}
            onClick={() => {
              if (active) return;
              const fd = new FormData();
              fd.set("lang", l.value);
              start(() => setLanguage(fd));
            }}
            className={cn(
              "flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 font-semibold transition active:scale-[0.98] disabled:opacity-60",
              active ? "border-text bg-text text-bg" : "border-border bg-surface hover:bg-surface-2",
            )}
          >
            <span className="text-lg" aria-hidden>
              {l.flag}
            </span>
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
