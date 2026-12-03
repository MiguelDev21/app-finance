"use client";

/**
 * Mantiene vivos los avisos push. Cada vez que abres Pila (o vuelves a ella):
 *  1. Deja instalado el service worker.
 *  2. Si diste permiso de notificaciones y no las apagaste en Ajustes, revisa que este iPhone
 *     siga suscrito. Si iOS borró la suscripción, la vuelve a crear sola.
 *  3. Le confirma a Pila la suscripción actual (por si el servidor la había borrado).
 * Si iOS pide un toque para reactivarlas, muestra un aviso pequeño con un botón.
 */

import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { saveSubscription } from "@/app/actions/push";
import { useT } from "@/i18n/client";

export const PUSH_OFF_KEY = "pila_push_off";

function keyBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function ensure(publicKey: string, interactive: boolean) {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    if (interactive && Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return false;
    }
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  }
  const r = await saveSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
  return r.ok;
}

export function PushKeeper({ publicKey }: { publicKey: string }) {
  const { t } = useT();
  const [needTap, setNeedTap] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported() || !publicKey) return;
    let last = 0;
    const check = () => {
      if (Date.now() - last < 60_000) return; // como mucho una vez por minuto
      last = Date.now();
      (async () => {
        let off = false;
        try {
          off = localStorage.getItem(PUSH_OFF_KEY) === "1";
        } catch {}
        if (off || Notification.permission !== "granted") {
          // Igual dejamos el service worker al día
          await navigator.serviceWorker.register("/sw.js").catch(() => {});
          return;
        }
        try {
          await ensure(publicKey, false);
          setNeedTap(false);
        } catch {
          // iOS a veces exige un toque para suscribir de nuevo
          setNeedTap(true);
        }
      })();
    };
    check();
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [publicKey]);

  if (!needTap) return null;
  return (
    <div className="pt-safe fixed inset-x-0 top-0 z-50 flex justify-center px-4">
      <div className="mt-3 flex w-full max-w-sm items-center gap-3 rounded-2xl bg-hero px-4 py-3 text-sm text-hero-text shadow-xl">
        <BellRing className="size-4 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">{t.push.lost}</span>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              if (await ensure(publicKey, true)) setNeedTap(false);
            } catch {
              /* sigue visible */
            }
            setBusy(false);
          }}
          className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-brand-ink active:scale-95"
        >
          {t.push.reactivate}
        </button>
        <button type="button" aria-label={t.common.cancel} onClick={() => setNeedTap(false)} className="shrink-0 text-hero-text/60">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
