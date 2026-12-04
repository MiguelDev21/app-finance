"use client";

import { useActionState, useState } from "react";
import { acceptTerms } from "@/app/actions/legal";
import { Button } from "@/components/ui/button";

export function AceptarForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(acceptTerms, null);
  const [ok, setOk] = useState(false);
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex cursor-pointer gap-3 rounded-2xl border border-border p-4 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="acepto"
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]"
        />
        <span>
          Soy mayor de edad, acepto los Términos y condiciones y <strong>autorizo de forma previa, expresa e informada</strong> el
          tratamiento de mis datos personales según la Política de privacidad, incluida su transmisión a los proveedores que se indican
          allí.
        </span>
      </label>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={!ok || pending}>
        {pending ? "Guardando…" : "Aceptar y continuar"}
      </Button>
    </form>
  );
}
