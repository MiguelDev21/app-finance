"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { createApiToken } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <code className="flex h-12 min-w-0 flex-1 items-center overflow-x-auto whitespace-nowrap rounded-2xl bg-surface-2 px-4 text-sm">
        {value}
      </code>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-12 rounded-2xl"
        aria-label="Copiar"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* el usuario puede copiar a mano */
          }
        }}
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
    <form action={action} className="flex gap-2">
      <Input name="name" placeholder="Nombre (ej. Mi iPhone)" className="flex-1" />
      <Button type="submit" variant="brand" className="h-12" disabled={pending}>
        Crear token
      </Button>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
    </form>
  );
}
