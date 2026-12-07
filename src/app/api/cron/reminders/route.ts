import { NextResponse } from "next/server";
import { lastDebtPayments } from "@/lib/card-paid";
import { getDict, isLang } from "@/i18n";
import { numAccount } from "@/lib/data";
import { billPeriodsSince, periodKey } from "@/lib/dates";
import { billStatuses, upcomingPayments } from "@/lib/finance";
import { formatCOP } from "@/lib/money";
import { notifyPrefs, pushConfigured, sendPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/server";
import type { BillPayment, InstallmentPlan, RecurringBill } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Recordatorio diario (Vercel Cron, 8:00 a. m. hora Colombia — ver vercel.json).
 * Avisa de pagos fijos, tarjetas y cuotas que vencen hoy o en `remind_days` días,
 * y de pagos fijos que se vencieron ayer sin pagar.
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

  for (const userId of userIds) {
    try {
      const prefs = await notifyPrefs(db, userId);
      if (!prefs.bills) continue;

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
      const items = upcomingPayments(
        (accRows ?? []).map(numAccount),
        plans,
        prefs.remindDays,
        { card: t.home.cardPayment, installment: t.home.installment, bill: t.bills.label },
        bills,
        await lastDebtPayments(db, userId),
      ).filter((u) => u.inDays === prefs.remindDays || u.inDays === 0 || (u.kind === "bill" && u.inDays === -1));

      if (!items.length) continue;

      const when = (d: number) =>
        d < 0 ? t.push.whenOverdue : d === 0 ? t.push.whenToday : d === 1 ? t.push.whenTomorrow : t.push.whenIn(d);
      const body = items
        .slice(0, 4)
        .map((u) => t.push.remindItem(u.label, u.amount ? formatCOP(u.amount) : "", when(u.inDays)))
        .join("\n");

      const sent = await sendPush(db, userId, {
        title: t.push.remindTitle(items.length),
        body,
        url: items.some((u) => u.kind === "bill") ? "/deudas#fijos" : "/deudas",
        tag: `remind-${period}-${new Date().getUTCDate()}`,
      });
      if (sent) notified++;
    } catch (e) {
      console.error("[cron] usuario", userId, e);
    }
  }

  return NextResponse.json({ ok: true, users: userIds.length, notified });
}
