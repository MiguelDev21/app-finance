import { NextResponse } from "next/server";
import { applyCardCharges } from "@/lib/card-charges";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Cargos mensuales de tarjetas (cuota de manejo e intereses). Vercel Cron, todos los días. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await applyCardCharges(createAdminClient());
  return NextResponse.json({ ok: true, ...result });
}
