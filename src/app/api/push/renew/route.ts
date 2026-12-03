import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * El service worker llama aquí cuando iOS renueva la suscripción push
 * (evento pushsubscriptionchange). Cambia la vieja por la nueva, solo para el usuario con sesión.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const body = (await req.json().catch(() => null)) as {
    old?: string | null;
    sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  } | null;
  const sub = body?.sub;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return NextResponse.json({ ok: false }, { status: 400 });
  if (body?.old && body.old !== sub.endpoint) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", body.old).eq("user_id", user.id);
  }
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300),
    },
    { onConflict: "endpoint" },
  );
  return NextResponse.json({ ok: !error });
}
