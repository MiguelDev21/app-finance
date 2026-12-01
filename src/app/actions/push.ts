"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { int, type ActionState } from "@/lib/form";
import { pushConfigured, sendPush } from "@/lib/push";

/** Guarda la suscripción push de este dispositivo. */
export async function saveSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string) {
  const { supabase, user } = await requireUser();
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: userAgent.slice(0, 300),
    },
    { onConflict: "endpoint" },
  );
  return { ok: !error, error: error?.message };
}

export async function removeSubscription(endpoint: string) {
  const { supabase } = await requireUser();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: true };
}

export async function sendTestPush() {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  if (!pushConfigured()) return { ok: false, message: t.push.notConfigured };
  const sent = await sendPush(supabase, user.id, { title: t.push.testTitle, body: t.push.testBody, url: "/ajustes/notificaciones" });
  return { ok: sent > 0, message: sent > 0 ? t.push.testSent : t.common.error };
}

export async function saveNotifyPrefs(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const { error } = await supabase
    .from("profiles")
    .update({
      notify_tx: fd.get("notify_tx") === "on",
      notify_bills: fd.get("notify_bills") === "on",
      notify_budget: fd.get("notify_budget") === "on",
      remind_days: int(fd, "remind_days", 0, 10) ?? 2,
    })
    .eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/ajustes/notificaciones");
  return { ok: true, message: t.push.saved };
}
