import { NextResponse } from "next/server";
import { getDict, isLang } from "@/i18n";
import { ingest, parseBatch, type IngestPayload } from "@/lib/ingest";
import { readReceipt } from "@/lib/receipt";
import { createAdminClient } from "@/lib/supabase/server";
import { hashToken, readBearer } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KINDS = ["wallet", "sms", "notification", "quick"];

/** Nombre de la app que mandó la notificación, si viene dentro del objeto ("App", "bundleIdentifier"…). */
function appOf(v: unknown, depth = 0): string {
  if (!v || typeof v !== "object" || depth > 3) return "";
  if (Array.isArray(v)) {
    for (const x of v) {
      const a = appOf(x, depth + 1);
      if (a) return a;
    }
    return "";
  }
  const o = v as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    if (["app", "appname", "application", "applicationname", "bundleidentifier", "bundleid", "source", "sender"].includes(k.toLowerCase())) {
      const val = o[k];
      if (typeof val === "string" && val.trim()) return val.trim();
      if (val && typeof val === "object") {
        const inner = appOf(val, depth + 1) || asText(val, depth + 1);
        if (inner) return inner;
      }
    }
  }
  return "";
}

/**
 * Atajos a veces manda la notificación o el mensaje completo (un objeto) en vez del texto,
 * p. ej. si en el campo queda "Shortcut Input". Lo convertimos a texto en vez de rechazarlo.
 */
function asText(v: unknown, depth = 0): string {
  if (typeof v === "string") return v;
  if (v == null || depth > 3) return "";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((x) => asText(x, depth + 1)).filter(Boolean).join("\n");
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    const get = (...keys: string[]) => {
      for (const k of Object.keys(o)) if (keys.includes(k.toLowerCase())) return asText(o[k], depth + 1);
      return "";
    };
    const main = get("body", "message", "text", "content", "cuerpo", "mensaje", "subtitle");
    const head = get("title", "titulo", "título");
    if (main || head) return [head, main].filter(Boolean).join("\n");
    try {
      return JSON.stringify(v);
    } catch {
      return "";
    }
  }
  return "";
}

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
  if (body.kind === "quick") {
    // Lo dictado por Siri también puede llegar como objeto: lo pasamos a texto
    const q = body as { text?: unknown; description?: unknown };
    if (q.text !== undefined) q.text = asText(q.text).slice(0, 500) || undefined;
    if (q.description !== undefined) q.description = asText(q.description).slice(0, 300) || undefined;
  }
  let fromReceipt = false;
  if (body.kind === "sms" || body.kind === "notification") {
    const b = body as { text: unknown; title?: unknown; sender?: unknown };
    const text = asText(b.text).slice(0, 2000);
    const title = asText(b.title).slice(0, 300);
    // La app de origen: el campo "sender" o, si no viene, la que traiga la notificación completa
    const sender = (asText(b.sender) || appOf(b.text) || appOf(b.title)).slice(0, 120);
    // Si el texto repite el título (pasa cuando llega el objeto completo), no lo duplicamos
    b.text = title && text.startsWith(title) ? text.slice(title.length).trim() : text;
    b.title = title || undefined;
    b.sender = sender || undefined;
    if (!b.text && !b.title) {
      return NextResponse.json({ ok: false, message: "No llegó el texto del aviso" }, { status: 400 });
    }
    // Pantallazo de un comprobante (atajo "Pila · Comprobante"): "Para / ¿Cuánto? / Fecha…"
    // se convierte en un aviso normal, con la fecha y la referencia del comprobante.
    const rc = readReceipt([title, text].filter(Boolean).join("\n"));
    if (rc) {
      fromReceipt = true;
      b.text = rc.text;
      b.title = undefined;
      b.sender = rc.sender ?? b.sender;
      const c = body as { date?: string; client_id?: string };
      if (!c.date && rc.date) c.date = rc.date;
      if (!c.client_id && rc.ref) c.client_id = `rcpt:${rc.ref}`;
    } else if (/comprobante/i.test(sender)) {
      fromReceipt = true;
    }
  }

  // Pase lo que pase, el atajo siempre recibe JSON (si no, Atajos falla con
  // "couldn't convert from Text to Dictionary" y no se sabe qué pasó).
  let result: Awaited<ReturnType<typeof ingest>>;
  try {
    result = await ingest(db, tok.user_id, body);
  } catch (e) {
    console.error("[ingest] error", e);
    const detail = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, message: `Pila tuvo un error: ${detail}`.slice(0, 300) }, { status: 200 });
  }
  await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id);
  return NextResponse.json(
    {
      ok: result.ok,
      // Si se ignoró (publicidad, avisos sin monto), no va "message": así el "Si … tiene
      // cualquier valor" del atajo da falso y no sale ninguna notificación vacía.
      message: result.ignored
        ? fromReceipt
          ? "No encontré un comprobante en la pantalla. Ábrelo completo (Para, ¿Cuánto?, Fecha) y vuelve a intentar."
          : undefined
        : result.message,
      id: result.id,
      duplicate: result.duplicate ?? false,
      queued: result.queued ?? false,
      ignored: result.ignored ?? false,
    },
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
