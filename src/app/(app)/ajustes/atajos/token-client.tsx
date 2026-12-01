"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { createApiToken } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/** Texto largo (URL o token) que se parte en varias líneas en el celular y se copia con un toque. */
export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* el usuario puede seleccionar y copiar a mano */
    }
  };

  return (
    <div className="flex w-full min-w-0 items-stretch gap-2">
      <code className="min-w-0 flex-1 select-all break-all rounded-2xl bg-surface-2 px-4 py-3 font-mono text-[13px] leading-relaxed">
        {value}
      </code>
      <Button
        type="button"
        variant="outline"
        onClick={copy}
        aria-label="Copiar"
        className="h-auto min-h-12 w-12 shrink-0 rounded-2xl px-0"
      >
        {copied ? <Check className="size-5 text-income" /> : <Copy className="size-5" />}
      </Button>
    </div>
  );
}

export function NewTokenForm() {
  const [state, action, pending] = useActionState(createApiToken, null);
  if (state?.token) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-income">Token creado. Cópialo ahora: no se vuelve a mostrar.</p>
        <CopyField value={state.token} />
      </div>
    );
  }
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input name="name" placeholder="Nombre (ej. Mi iPhone)" className="min-w-0 sm:flex-1" />
        <Button type="submit" variant="brand" size="lg" className="w-full shrink-0 sm:w-auto" disabled={pending}>
          {pending ? "Creando…" : "Crear token"}
        </Button>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
    </form>
  );
}
