"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Download, FileText, ShieldCheck, Trash2 } from "lucide-react";
import { deleteAccount } from "@/app/actions/legal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useT } from "@/i18n/client";

/** Ajustes → Tus datos: política, términos, descargar copia y eliminar cuenta (Ley 1581). */
export function TusDatos({ aceptado }: { aceptado: string | null }) {
  const { t } = useT();
  const d = t.settings.data;
  const [abierto, setAbierto] = useState(false);
  const [state, action, pending] = useActionState(deleteAccount, null);
  const fila = "flex items-center gap-3 rounded-2xl p-3 transition hover:bg-surface-2 active:bg-surface-2";
  return (
    <div className="space-y-1">
      <Link href="/privacidad" className={fila}>
        <ShieldCheck className="size-5 shrink-0 text-muted" />
        <span className="flex-1 font-semibold">{d.privacy}</span>
      </Link>
      <Link href="/terminos" className={fila}>
        <FileText className="size-5 shrink-0 text-muted" />
        <span className="flex-1 font-semibold">{d.terms}</span>
      </Link>
      <a href="/api/mis-datos" className={fila} download>
        <Download className="size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{d.download}</span>
          <span className="block text-sm text-muted">{d.downloadSub}</span>
        </span>
      </a>
      {aceptado && <p className="px-3 pt-1 text-xs text-muted">{d.accepted(aceptado)}</p>}

      <div className="mt-3 rounded-2xl border border-expense/30 p-4">
        {!abierto ? (
          <button type="button" onClick={() => setAbierto(true)} className="flex w-full items-center gap-3 text-left text-expense">
            <Trash2 className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{d.delete}</span>
              <span className="block text-sm opacity-80">{d.deleteSub}</span>
            </span>
          </button>
        ) : (
          <form action={action} className="space-y-3">
            <p className="font-bold text-expense">{d.deleteTitle}</p>
            <p className="text-sm text-muted">{d.deleteWarn}</p>
            <Input name="confirmacion" placeholder="ELIMINAR" autoCapitalize="characters" autoComplete="off" />
            {state?.error && <p className="text-sm text-expense">{state.error}</p>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setAbierto(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" variant="danger" className="flex-1" disabled={pending}>
                {pending ? d.deleting : d.deleteConfirm}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
