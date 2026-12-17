import { NextResponse } from "next/server";
import { lastDebtPayments } from "@/lib/card-paid";
import { getDict, isLang } from "@/i18n";
import { numAccount } from "@/lib/data";
import { billPeriodsSince, periodKey } from "@/lib/dates";
import { billStatuses, upcomingPayments } from "@/lib/finance";
import { formatCOP } from "@/lib/money";
import { notifyPrefs, pushConfigured, sendPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/server";
import { ensureDailyTip } from "@/lib/ai/assistant";
import type { BillPayment, InstallmentPlan, RecurringBill } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Quita el markdown para que el consejo se lea bien en la notificación. */
const plain = (t: string) =>
  t
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Recordatorio diario (Vercel Cron, 8:00 a. m. hora Colombia — ver vercel.json).
 * Avisa de pagos fijos, tarjetas y cuotas que vencen hoy o en `remind_days` días,
 * y de pagos fijos que se vencieron ayer sin pagar. Además, el agente de Pila prepara el consejo del día
 * de cada persona (con IA si está activa) y lo manda en la MISMA notificación: una sola por la mañana.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (!pushConfigured()) return NextResponse.json({ ok: true, skipped: "push no configurado" });

  const db = createAdminClient();
  const { data: subs } = await db.from("push_subscriptions").select("user_id");
  const userIds = [...new Set(((subs ?? []) as { user_id: string }[]).map((s) => s.user_id))];
  const period = periodKey();
  let notified = 0;

  const runUser = async (userId: string) => {
    try {
      const prefs = await notifyPrefs(db, userId);
      const { data: tipPref } = await db.from("profiles").select("notify_tips").eq("id", userId).maybeSingle();
      const wantsTip = (tipPref as { notify_tips?: boolean } | null)?.notify_tips !== false;
      if (!prefs.bills && !wantsTip) return;

      const [{ data: loc }, { data: accRows }, { data: planRows }, { data: billRows }, { data: payRows }] = await Promise.all([
        db.from("profiles").select("locale").eq("id", userId).maybeSingle(),
        db.from("accounts").select("*").eq("user_id", userId).eq("is_archived", false),
        db.from("installment_plans").select("*").eq("user_id", userId).eq("status", "active"),
        db.from("recurring_bills").select("*").eq("user_id", userId).eq("is_active", true),
        db.from("bill_payments").select("*").eq("user_id", userId).gte("period", billPeriodsSince()),
      ]);
      const lang = isLang(loc?.locale) ? loc.locale : "es";
      const t = getDict(lang);

      const bills = billStatuses(
        ((billRows ?? []) as RecurringBill[]).map((b) => ({ ...b, amount: Number(b.amount) })),
        ((payRows ?? []) as BillPayment[]).map((p) => ({ ...p, amount: Number(p.amount) })),
        period,
      );
      const plans = ((planRows ?? []) as InstallmentPlan[]).map((p) => ({ ...p, installment_amount: Number(p.installment_amount) }));
      const items = prefs.bills
        ? upcomingPayments(
            (accRows ?? []).map(numAccount),
            plans,
            prefs.remindDays,
            { card: t.home.cardPayment, installment: t.home.installment, bill: t.bills.label },
            bills,
            await lastDebtPayments(db, userId),
          ).filter((u) => u.inDays === prefs.remindDays || u.inDays === 0 || (u.kind === "bill" && u.inDays === -1))
        : [];

      const when = (d: number) =>
        d < 0 ? t.push.whenOverdue : d === 0 ? t.push.whenToday : d === 1 ? t.push.whenTomorrow : t.push.whenIn(d);
      const remindLines = items.slice(0, 4).map((u) => t.push.remindItem(u.label, u.amount ? formatCOP(u.amount) : "", when(u.inDays)));

      // Los recordatorios también quedan en la conversación con el agente.
      if (remindLines.length) {
        await db.from("agent_messages").insert({
          user_id: userId,
          role: "agent",
          kind: "alert",
          content: `${remindLines.map((l) => `- ${l}`).join("\n")}\n\n[${t.bills.label}](${items.some((u) => u.kind === "bill") ? "/deudas#fijos" : "/deudas"})`,
        });
      }

      const tip = wantsTip ? await ensureDailyTip(db, userId) : null;
      if (!tip && !remindLines.length) return;

      const body = [tip ? plain(tip.content) : null, ...remindLines.slice(0, tip ? 2 : 4)].filter(Boolean).join("\n");
      const sent = await sendPush(db, userId, {
        title: remindLines.length ? t.push.remindTitle(items.length) : t.agent.notifTitle,
        body,
        url: tip && !remindLines.length ? "/agente" : items.some((u) => u.kind === "bill") ? "/deudas#fijos" : "/deudas",
        tag: `remind-${period}-${new Date().getUTCDate()}`,
      });
      if (sent) notified++;
    } catch (e) {
      console.error("[cron] usuario", userId, e);
    }
  };

  // De a 3 personas a la vez: la IA tarda unos segundos por consejo.
  for (let i = 0; i < userIds.length; i += 3) await Promise.all(userIds.slice(i, i + 3).map(runUser));

  return NextResponse.json({ ok: true, users: userIds.length, notified });
}
