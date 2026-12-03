"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { removeSubscription, saveNotifyPrefs, saveSubscription, sendTestPush } from "@/app/actions/push";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useT } from "@/i18n/client";
import { PUSH_OFF_KEY } from "@/components/shell/push-keeper";
import { Rich } from "@/i18n/rich";

type Status = "loading" | "unsupported" | "needInstall" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushSetup({ publicKey, serverReady }: { publicKey: string; serverReady: boolean }) {
  const { t } = useT();
  const p = t.push;
  const [status, setStatus] = useState<Status>("loading");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
        const standalone =
          window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
        setStatus(ios && !standalone ? "needInstall" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        // Confirmarle a Pila esta suscripción (por si el servidor la había borrado)
        saveSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent).catch(() => {});
      }
      setStatus(sub ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  const enable = () =>
    start(async () => {
      setMsg(null);
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return setStatus(perm === "denied" ? "denied" : "off");
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
        const res = await saveSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
        if (!res.ok) throw new Error(res.error ?? "save");
        try {
          localStorage.removeItem(PUSH_OFF_KEY);
        } catch {}
        setStatus("on");
      } catch (e) {
        console.error(e);
        setMsg(t.common.error);
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removeSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      // Las apagaste tú: que Pila no las vuelva a prender sola
      try {
        localStorage.setItem(PUSH_OFF_KEY, "1");
      } catch {}
      setStatus("off");
    });

  const test = () =>
    start(async () => {
      const r = await sendTestPush();
      setMsg(r.message);
    });

  if (!serverReady || !publicKey) return <p className="text-sm text-muted">{p.notConfigured}</p>;
  if (status === "loading") return <div className="h-12 animate-pulse rounded-2xl bg-surface-2" />;
  if (status === "needInstall")
    return (
      <p className="text-sm leading-relaxed">
        <Rich text={p.needInstall} />
      </p>
    );
  if (status === "unsupported") return <p className="text-sm text-muted">{p.unsupported}</p>;
  if (status === "denied") return <p className="text-sm text-expense">{p.denied}</p>;

  return (
    <div className="space-y-3">
      {status === "on" ? (
        <>
          <p className="flex items-center gap-2 font-semibold text-income">
            <Bell className="size-5" /> {p.enabled}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="brand" onClick={test} disabled={pending} className="w-full sm:w-auto">
              <Send className="size-4" /> {p.test}
            </Button>
            <Button type="button" variant="ghost" onClick={disable} disabled={pending} className="w-full text-muted sm:w-auto">
              <BellOff className="size-4" /> {p.disable}
            </Button>
          </div>
        </>
      ) : (
        <Button type="button" variant="brand" size="lg" onClick={enable} disabled={pending} className="w-full">
          <Bell className="size-5" /> {pending ? p.enabling : p.enable}
        </Button>
      )}
      {msg && <p className="text-sm text-muted">{msg}</p>}
    </div>
  );
}

export function NotifyPrefsForm({ prefs }: { prefs: { tx: boolean; bills: boolean; budget: boolean; remindDays: number } }) {
  const { t } = useT();
  const p = t.push;
  const [state, action, pending] = useActionState(saveNotifyPrefs, null);
  const Row = ({ name, label, checked }: { name: string; label: string; checked: boolean }) => (
    <label className="flex items-center justify-between gap-4 py-3">
      <span className="text-[15px]">{label}</span>
      <input type="checkbox" name={name} defaultChecked={checked} className="size-6 shrink-0 accent-[var(--brand)]" />
    </label>
  );
  return (
    <form action={action} className="space-y-2">
      <div className="divide-y divide-border">
        <Row name="notify_tx" label={p.prefTx} checked={prefs.tx} />
        <Row name="notify_bills" label={p.prefBills} checked={prefs.bills} />
        <Row name="notify_budget" label={p.prefBudget} checked={prefs.budget} />
        <label className="flex items-center justify-between gap-4 py-3">
          <span className="text-[15px]">{p.remindDays}</span>
          <Input name="remind_days" type="number" min={0} max={10} inputMode="numeric" defaultValue={prefs.remindDays} className="w-20 text-center" />
        </label>
      </div>
      {state?.error && <p className="text-sm text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm text-income">{state.message}</p>}
      <Button type="submit" variant="brand" className="w-full" disabled={pending}>
        {pending ? t.common.saving : t.common.save}
      </Button>
    </form>
  );
}
