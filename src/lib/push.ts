import "server-only";
import webpush from "web-push";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let configured: boolean | null = null;

/** Configura web-push con las claves VAPID. Si faltan, las notificaciones quedan desactivadas sin romper nada. */
export function pushConfigured() {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@pila.app", pub, priv);
    configured = true;
  } catch (e) {
    console.error("[push] claves VAPID inválidas", e);
    configured = false;
  }
  return configured;
}

/**
 * Envía una notificación a todos los dispositivos del usuario.
 * Las suscripciones vencidas (404/410) se borran solas.
 * Nunca lanza error: una notificación fallida no debe romper el registro de un pago.
 */
export async function sendPush(db: Db, userId: string, payload: PushPayload) {
  if (!pushConfigured()) return 0;
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  await Promise.all(
    ((subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[]).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12, urgency: "normal" },
        );
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
        else console.error("[push] error enviando", status);
      }
    }),
  );
  return sent;
}

/** Preferencias de notificación (valores por defecto si la migración 0004 aún no está). */
export async function notifyPrefs(db: Db, userId: string) {
  const { data } = await db
    .from("profiles")
    .select("notify_tx, notify_bills, notify_budget, remind_days")
    .eq("id", userId)
    .maybeSingle();
  return {
    tx: data?.notify_tx ?? true,
    bills: data?.notify_bills ?? true,
    budget: data?.notify_budget ?? true,
    remindDays: typeof data?.remind_days === "number" ? data.remind_days : 2,
  };
}
