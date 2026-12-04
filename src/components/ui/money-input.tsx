"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

const fmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** Campo de pesos con separador de miles mientras escribes. Envía el número limpio. */
export function MoneyInput({
  name,
  defaultValue,
  required,
  className,
  autoFocus,
  large,
  onValueChange,
}: {
  name: string;
  defaultValue?: number | null;
  required?: boolean;
  className?: string;
  autoFocus?: boolean;
  large?: boolean;
  /** Avisa el número limpio cada vez que cambia (para usarlo fuera de un formulario). */
  onValueChange?: (raw: string) => void;
}) {
  const [raw, setRaw] = useState(defaultValue ? String(Math.round(defaultValue)) : "");
  return (
    <div className={cn("relative", className)}>
      <span className={cn("pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted", large && "text-2xl")}>$</span>
      <input
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        required={required}
        value={raw ? fmt.format(Number(raw)) : ""}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 13);
          setRaw(v);
          onValueChange?.(v);
        }}
        placeholder="0"
        className={cn(
          "w-full rounded-2xl border border-border bg-surface pl-9 pr-4 font-semibold tabular-nums text-text outline-none transition focus:border-text/40 focus:ring-4 focus:ring-brand/30",
          large ? "h-16 pl-11 text-3xl" : "h-12 text-base",
        )}
      />
      <input type="hidden" name={name} value={raw} />
    </div>
  );
}
