"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { removeTransaction } from "@/app/actions/transactions";
import { goBack } from "@/components/shell/nav-stack";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";

/** Eliminar un movimiento: confirma, muestra "Eliminando…" y vuelve a la vista anterior. */
export function DeleteTx({ id, summary }: { id: string; summary: string }) {
  const { t } = useT();
  const d = t.tx.del;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      setError(null);
      const r = await removeTransaction(id);
      if (!r.ok) {
        setError(r.error ?? d.failed);
        return;
      }
      setOpen(false);
      setDone(true);
      setTimeout(() => goBack(router, "/movimientos"), 700);
    });

  return (
    <>
      <Button type="button" variant="ghost" className="w-full text-expense" onClick={() => setOpen(true)} disabled={done}>
        <Trash2 className="size-4" /> {t.tx.deleteTx}
      </Button>
      <Sheet open={open} onClose={() => !pending && setOpen(false)} title={d.title}>
        <p className="text-[15px]">{d.text}</p>
        <p className="mt-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm font-semibold">{summary}</p>
        <p className="mt-2 text-sm text-muted">{d.balance}</p>
        {error && <p className="mt-3 text-sm text-expense">{error}</p>}
        <div className="mt-5 flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)} disabled={pending}>
            {t.common.cancel}
          </Button>
          <Button type="button" variant="danger" className="flex-1" onClick={confirm} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {pending ? d.deleting : d.confirm}
          </Button>
        </div>
      </Sheet>
      {pending && !open && <Toast text={d.deleting} loading />}
      {done && <Toast text={d.done} />}
    </>
  );
}
