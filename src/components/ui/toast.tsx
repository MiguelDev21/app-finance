"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2 } from "lucide-react";

/** Aviso flotante arriba de la pantalla: "Guardado ✓", "Eliminando…". */
export function Toast({ text, loading }: { text: string; loading?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[80] flex justify-center px-4">
      <div className="flex animate-[sheet-up_.2s_ease-out] items-center gap-2 rounded-full bg-text px-5 py-3 text-sm font-bold text-bg shadow-2xl">
        {loading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {text}
      </div>
    </div>,
    document.body,
  );
}
