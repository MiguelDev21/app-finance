import { NextResponse } from "next/server";
import { getDict, isLang } from "@/i18n";
import { ingest, parseBatch, type IngestPayload } from "@/lib/ingest";
import { createAdminClient } from "@/lib/supabase/server";
import { hashToken, readBearer } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KINDS = ["wallet", "sms", "notification", "quick"];

/**
 * Endpoint para Atajos de iPhone.
 *   POST /api/v1/ingest
 *   Token: encabezado "Authorization: Bearer pila_xxx" o campo "token" en el JSON.
 *   { "token": "pila_xxx", "kind": "wallet", "amount": "$12.500", "merchant": "Rappi", "card": "Nu" }
 *   { "kind": "sms", "text": "Bancolombia le informa compra por $45.000 en EXITO..." }
 *   { "kind": "quick", "amount": 20000, "description": "almuerzo" }
 * Responde { ok, message } — el atajo puede mostrar `message` como notificación.
 */
export async function POST(req: Request) {
  let body: IngestPayload & { token?: unknown; batch?: unknown; items?: unknown };
  try {
    body = (await req.json()) as IngestPayload & { token?: unknown; batch?: unknown; items?: unknown };
  } catch {
    return NextResponse.json({ ok: false, message: "JSON inválido" }, { status: 400 });
  }

  // El token puede venir en el encabezado Authorization o, más fácil para Atajos, como campo "token" del JSON.
  const fromBody = typeof body?.token === "string" ? body.token.trim() : null;
  const token = readBearer(req) ?? fromBody;
  if (!token || !token.startsWith("pila_")) {
    return NextResponse.json({ ok: false, message: "Falta el código de conexión (token)" }, { status: 401 });
  }

  const db = createAdminClient();
  const { data: tok } = await db
    .from("api_tokens")
    .select("id, user_id")
    .eq("token_hash", hashToken(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (!tok) return NextResponse.json({ ok: false, message: "Código de conexión inválido o revocado" }, { status: 401 });

  // ───── Lote de la cola sin conexión: { token, batch: "<texto con objetos JSON>" } o { token, items: [...] }
  const batchItems = Array.isArray(body?.items) ? body.items : typeof body?.batch === "string" ? parseBatch(body.batch) : null;
  if (batchItems) {
    const valid = batchItems
      .filter((x): x is IngestPayload => !!x && typeof x === "object" && KINDS.includes((x as { kind?: string }).kind ?? ""))
      .slice(0, 100);
    let created = 0;
    let queued = 0;
    let skipped = 0;
    for (const item of valid) {
      try {
        const r = await ingest(db, tok.user_id, item);
        if (r.duplicate) skipped++;
        else if (r.queued) queued++;
        else if (r.ok) created++;
      } catch (e) {
        console.error("[ingest] lote", e);
      }
    }
    await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id);
    const { data: loc } = await db.from("profiles").select("locale").eq("id", tok.user_id).maybeSingle();
    const t = getDict(isLang(loc?.locale) ? loc.locale : "es");
    return NextResponse.json({ ok: true, created, queued, skipped, message: t.inbox.batchResult(created, queued, skipped) });
  }

  if (!body || !KINDS.includes(body.kind)) {
    return NextResponse.json({ ok: false, message: "kind debe ser wallet, sms, notification o quick" }, { status: 400 });
  }
  if ((body.kind === "sms" || body.kind === "notification") && (typeof body.text !== "string" || body.text.length > 2000)) {
    return NextResponse.json({ ok: false, message: "Texto inválido" }, { status: 400 });
  }

  const result = await ingest(db, tok.user_id, body);
  await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id);
  return NextResponse.json(
    { ok: result.ok, message: result.message, id: result.id, duplicate: result.duplicate ?? false, queued: result.queued ?? false },
    { status: result.status },
  );
}

/** Prueba rápida del token desde el atajo o el navegador. */
export async function GET(req: Request) {
  const token = readBearer(req);
  if (!token) return NextResponse.json({ ok: false, message: "Falta el token" }, { status: 401 });
  const db = createAdminClient();
  const { data } = await db.from("api_tokens").select("id").eq("token_hash", hashToken(token)).is("revoked_at", null).maybeSingle();
  return NextResponse.json(
    { ok: !!data, message: data ? "Conectado con Pila ✅" : "Token inválido" },
    { status: data ? 200 : 401 },
  );
}
