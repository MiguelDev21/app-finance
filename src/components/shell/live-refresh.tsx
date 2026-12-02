"use client";

/**
 * Pila en tiempo real:
 *  • Cuando un atajo (Apple Pay, SMS, aviso de Nu/Nequi, Siri) registra algo, la app se
 *    actualiza sola si está abierta (Supabase Realtime) y muestra un aviso arriba.
 *  • Al volver a la app (desde otra app o la pantalla de inicio) siempre trae lo último.
 * Supabase solo envía los cambios de TUS filas (respeta la seguridad por usuario).
 */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BellRing } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCOP } from "@/lib/money";
import { useT } from "@/i18n/client";

type Row = { amount?: number | string; merchant?: string | null; description?: string | null; type?: string; source?: string };

export function LiveRefresh({ userId }: { userId: string }) {
  const router = useRouter();
  const { t } = useT();
  const [toast, setToast] = useState<string | null>(null);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Refresca sin repetir (los cambios llegan a veces en ráfaga)
    const refresh = (force = false) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (!force && Date.now() - last.current < 1500) return;
        last.current = Date.now();
        router.refresh();
      }, 400);
    };

    // 1) Volver a la app → datos frescos
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(true);
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) refresh(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("online", onVisible);

    // 2) Cambios en vivo mientras está abierta
    const supabase = createClient();
    const channel = supabase
      .channel(`pila-live-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "transactions", filter: `user_id=eq.${userId}` }, (p) => {
        const r = p.new as Row;
        // Solo avisamos lo que llega de afuera (atajos); lo que registras en la app ya lo ves
        if (r.source && r.source !== "manual") {
          const what = r.merchant || r.description || "";
          setToast(`${t.live.newTx} ${formatCOP(Number(r.amount ?? 0))}${what ? ` · ${what}` : ""}`);
          setTimeout(() => setToast(null), 4500);
        }
        refresh(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions", filter: `user_id=eq.${userId}` }, () => refresh())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "inbox_items", filter: `user_id=eq.${userId}` }, (p) => {
        const r = p.new as Row;
        setToast(`${t.live.pending}${r.amount ? ` ${formatCOP(Number(r.amount))}` : ""}`);
        setTimeout(() => setToast(null), 4500);
        refresh(true);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "inbox_items", filter: `user_id=eq.${userId}` }, () => refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "accounts", filter: `user_id=eq.${userId}` }, () => refresh())
      .subscribe();

    // 3) Red de seguridad: cada 60 s mientras la tengas a la vista (por si el canal en vivo se cae)
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60_000);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("online", onVisible);
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [router, userId, t]);

  if (!toast) return null;
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4">
      <div className="mt-3 flex max-w-sm items-center gap-2.5 rounded-2xl bg-hero px-4 py-3 text-sm font-semibold text-hero-text shadow-xl animate-[page-in_.25s_ease-out]">
        <BellRing className="size-4 shrink-0 text-brand" />
        <span className="truncate">
          {toast}
        </span>
      </div>
    </div>
  );
}
