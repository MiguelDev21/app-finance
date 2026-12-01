import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { buildSummary } from "@/lib/summary";
import { hashToken, readBearer } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Resumen para el widget de la pantalla de inicio.
 *   GET /api/v1/summary
 *   Authorization: Bearer pila_xxx
 */
export async function GET(req: Request) {
  const token = readBearer(req);
  if (!token || !token.startsWith("pila_")) {
    return NextResponse.json({ ok: false, message: "Falta el token" }, { status: 401 });
  }
  const db = createAdminClient();
  const { data: tok } = await db
    .from("api_tokens")
    .select("id, user_id")
    .eq("token_hash", hashToken(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (!tok) return NextResponse.json({ ok: false, message: "Token inválido" }, { status: 401 });

  const summary = await buildSummary(db, tok.user_id);
  await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id);
  return NextResponse.json({ ok: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
}
