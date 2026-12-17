import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureCashAccount } from "@/lib/cash";
import { guessCategory } from "@/lib/categorize";
import { numAccount } from "@/lib/data";
import { formatCOP, parseAmount } from "@/lib/money";
import { parseMessage, looksLikeMovement, detectInstitution, isOwnName, isDeclined, lenderOf } from "@/lib/parsers";
import { parseSpoken } from "@/lib/spoken";
import { aiAvailable, askAgent, type AgentResult } from "@/lib/ai/agent";
import { catName, getDict, isLang } from "@/i18n";
import { monthRange } from "@/lib/dates";
import { notifyPrefs, sendPush } from "@/lib/push";
import { isDebt, type Account, type Category, type ParseRule, type TxSource, type TxType } from "@/lib/types";

type Common = { date?: string; client_id?: string };
export type IngestPayload =
  | ({ kind: "wallet"; amount: unknown; merchant?: string; card?: string; name?: string } & Common)
  | ({ kind: "sms" | "notification"; text: string; sender?: string; title?: string } & Common)
  | ({
      kind: "quick";
      /** Frase completa dictada a Siri: "20 mil en almuerzo con Nequi". Alternativa a amount + description. */
      text?: string;
      amount?: unknown;
      description?: string;
      account?: string;
      type?: "expense" | "income";
      /** true = mandarlo a Pendientes en vez de registrarlo (por defecto se registra de una vez) */
      queue?: boolean;
    } & Common);

export interface IngestResult {
  ok: boolean;
  status: number;
  message: string; // texto corto que el atajo muestra como notificación
  id?: string;
  duplicate?: boolean;
  queued?: boolean; // quedó en la bandeja de Pendientes
  ignored?: boolean; // publicidad o aviso que no es un movimiento: no se guarda nada
}

const DEDUPE_MINUTES = 20;
/** Avisos que suenan a mover plata (transferencias, llaves, Bre-B), no a una compra */
const TRANSFER_LIKE = /(transfer|enviaste|te envi|env[ií]o|te lleg|recibiste|llave|bre-?b|consignaci|abono a tu cuenta|desde tu (cuenta|producto)|a tu cuenta|en tu cuenta)/i;
const PURCHASE_LIKE = /(compra|compraste|pagaste en|pago en|pse|factura)/i;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/**
 * Huella de un envío que viene de la cola sin conexión (trae fecha).
 * Si el atajo lo reenvía, se reconoce y no se registra dos veces.
 */
function fingerprint(p: IngestPayload) {
  if (p.client_id) return String(p.client_id).slice(0, 120);
  if (!p.date) return null;
  const parts =
    p.kind === "wallet"
      ? [p.kind, p.date, String(p.amount ?? ""), p.merchant ?? "", p.card ?? ""]
      : p.kind === "quick"
        ? [p.kind, p.date, String(p.amount ?? ""), p.description ?? "", p.text ?? ""]
        : [p.kind, p.date, p.text ?? ""];
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 40);
}

/**
 * Registra un movimiento que llega desde Atajos.
 * Usa el cliente admin (sin RLS), así que TODA consulta filtra por userId.
 * Regla de oro: NADA se pierde. Lo que no se puede registrar va a la bandeja de Pendientes.
 */
export async function ingest(db: SupabaseClient, userId: string, p: IngestPayload): Promise<IngestResult> {
  const [{ data: accRows }, { data: catRows }, { data: profile }, { data: ruleRows }] = await Promise.all([
    db.from("accounts").select("*").eq("user_id", userId).eq("is_archived", false),
    db.from("categories").select("*").eq("user_id", userId),
    db.from("profiles").select("*").eq("id", userId).single(),
    db.from("parse_rules").select("*").eq("user_id", userId).eq("is_active", true),
  ]);
  const accounts = (accRows ?? []).map(numAccount);
  // Idioma del usuario para el mensaje de la notificación (columna de la migración 0003; si no existe, español)
  const { data: loc } = await db.from("profiles").select("locale").eq("id", userId).maybeSingle();
  const t = getDict(isLang(loc?.locale) ? loc.locale : "es");
  const categories = (catRows ?? []) as Category[];
  const fallback = accounts.find((a) => a.id === profile?.default_account_id) ?? accounts.find((a) => !isDebt(a.type));
  const clientId = fingerprint(p);
  const occurred_at = parseDate(p.date) ?? new Date();

  // ¿Ya llegó antes (reenvío de la cola sin conexión)?
  if (clientId) {
    const [{ data: txDup }, { data: inDup }] = await Promise.all([
      db.from("transactions").select("id").eq("user_id", userId).eq("client_id", clientId).limit(1),
      db.from("inbox_items").select("id").eq("user_id", userId).eq("client_id", clientId).limit(1),
    ]);
    if ((txDup && txDup.length) || (inDup && inDup.length)) {
      return { ok: true, status: 200, duplicate: true, id: txDup?.[0]?.id, message: t.inbox.alreadyHad };
    }
  }

  /** Guarda en la bandeja de Pendientes. Si la tabla aún no existe (falta 0005), devuelve null. */
  const toInbox = async (fields: {
    reason: string;
    amount?: number | null;
    type?: "expense" | "income";
    merchant?: string | null;
    note?: string | null;
    card?: string | null;
    raw?: string | null;
    source: string;
  }): Promise<IngestResult | null> => {
    const { data, error } = await db
      .from("inbox_items")
      .insert({
        user_id: userId,
        source: fields.source,
        reason: fields.reason,
        amount: fields.amount ?? null,
        type: fields.type ?? "expense",
        merchant: fields.merchant ?? null,
        note: fields.note ?? null,
        card: fields.card ?? null,
        raw: fields.raw ?? null,
        client_id: clientId,
        occurred_at: occurred_at.toISOString(),
      })
      .select("id")
      .single();
    if (error || !data) return null;
    const what = fields.amount ? formatCOP(fields.amount) : (fields.merchant ?? fields.note ?? "");
    return { ok: true, status: 202, queued: true, id: data.id, message: t.inbox.savedPending(what) };
  };

  // ───── Siri: si se pide explícitamente, va a Pendientes; si no, se registra de una vez (abajo)
  if (p.kind === "quick" && p.queue) {
    const sp = p.text ? parseSpoken(p.text) : null;
    const queued = await toInbox({
      reason: "manual",
      source: "siri",
      amount: sp?.amount ?? parseAmount(p.amount),
      type: sp?.income || p.type === "income" ? "income" : "expense",
      note: clean(sp?.description ?? p.description ?? p.text),
    });
    if (queued) return queued;
  }

  let amount: number | null = null;
  let type: TxType = "expense";
  let merchant: string | null = null;
  let description: string | null = null;
  let account: Account | undefined;
  let ownTarget: Account | undefined;
  let source: TxSource;
  let raw: string | null = null;
  let confident = true;
  let walletCard: string | null = null;
  let siriDirect = false;
  /** La tarjeta que avisa que recibió un pago (la otra mitad de un "pagar deuda") */
  let cardPaidTo: Account | undefined;
  /** Lo que decidió el agente de IA (si está activo) */
  let ai: AgentResult | null = null;

  if (p.kind === "wallet") {
    source = "wallet";
    amount = parseAmount(p.amount);
    merchant = clean(p.merchant) ?? clean(p.name);
    walletCard = clean(p.card);
    account = matchWalletCard(accounts, p.card);
    if (!account) confident = false;
    raw = [p.card, p.merchant, p.name, String(p.amount ?? "")].filter(Boolean).join(" · ");
  } else if (p.kind === "quick") {
    source = "siri";
    // Frase dictada ("20 mil en almuerzo con Nequi") o campos separados (monto + descripción)
    const sp = p.text ? parseSpoken(p.text) : null;
    amount = sp?.amount ?? parseAmount(p.amount) ?? (p.description ? parseSpoken(p.description).amount : null);
    type = sp?.withdrawal ? "transfer" : p.type === "income" || sp?.income ? "income" : "expense";
    description = sp?.withdrawal ? t.cash.atmNote : clean(sp?.description ?? p.description ?? p.text);
    merchant = sp?.withdrawal ? null : description;
    raw = p.text ? clean(p.text) : null;
    account = findAccountByHint(accounts, p.account ?? sp?.accountHint ?? null);
    // Lo dictado es intencional: no queda "por revisar" (salvo que falte el monto, que va a Pendientes)
    siriDirect = true;
    if (!amount) {
      return (
        (await toInbox({ reason: "siri", source: "siri", note: clean(p.text ?? p.description), raw })) ?? {
          ok: false,
          status: 422,
          message: t.ingest.invalidAmount,
        }
      );
    }
  } else {
    source = p.kind;
    raw = [p.title, p.text].filter(Boolean).join("\n");
    // Corrido a mano (sin mensaje): no se crea un pendiente vacío
    if (!raw.trim()) return { ok: false, status: 400, message: t.ingest.emptyText };
    // Compra rechazada o que no pasó ("no fue exitosa, el cupo … no se afectó"): no hay nada que registrar
    if (isDeclined(raw)) return { ok: true, status: 200, message: "", ignored: true };

    // ───── Agente con IA: entiende el aviso con el contexto de tu cuenta (cuentas, deudas, pagos fijos, recientes)
    if (aiAvailable() && (profile as { ai_enabled?: boolean } | null)?.ai_enabled !== false) {
      ai = await askAgent(
        db,
        userId,
        { text: raw, app: p.sender ?? null, kind: p.kind, when: occurred_at },
        { accounts, categories, fullName: profile?.full_name ?? null },
      );
    }
    if (ai?.action === "ignorar") return { ok: true, status: 200, message: "", ignored: true };
    if (ai?.action === "unir" && ai.mergeWith) {
      const merged = await mergeWithExisting(db, userId, ai, accounts, t);
      if (merged) return merged;
      ai = null; // no se pudo unir: siguen las reglas
    }
    if (ai && ai.action !== "unir" && ai.amount) {
      amount = ai.amount;
      account = ai.account;
      merchant = ai.merchant;
      confident = ai.confidence >= 0.7 && !!ai.account;
      type =
        ai.action === "ingreso" ? "income" : ai.action === "mover" ? "transfer" : ai.action === "pagar_deuda" ? "debt_payment" : "expense";
      if (ai.target && (ai.action === "mover" || ai.action === "pagar_deuda")) {
        ownTarget = ai.target;
        merchant = null;
      }
      if (ai.action === "mover" && !ai.target) merchant = null; // retiro → efectivo (más abajo)
      if (ai.action === "pago_fijo" && ai.bill) merchant = ai.bill.name;
    } else {
    ai = null;
    const parsed = parseMessage(`${p.sender ?? ""} ${raw}`, (ruleRows ?? []) as ParseRule[]);
    // Publicidad, códigos de seguridad, avisos generales: se ignoran en silencio
    // (message vacío → el atajo no muestra nada). Las reglas propias siempre cuentan.
    if (!parsed?.ruleId && !looksLikeMovement(raw)) {
      return { ok: true, status: 200, message: "", ignored: true };
    }
    if (!parsed) {
      return (await toInbox({ reason: "unreadable", source, raw })) ?? { ok: false, status: 422, message: t.ingest.noAmount };
    }
    amount = parsed.amount;
    type = parsed.type;
    merchant = parsed.merchant;
    confident = parsed.confidence === "high";
    const rule = (ruleRows ?? []).find((r) => r.id === parsed.ruleId);
    // La app que mandó el aviso (Nu, Nequi…) es la cuenta de origen: manda sobre lo que diga el texto,
    // porque el texto suele nombrar el banco DESTINO ("…en su cuenta de Nequi").
    const appInstitution = p.sender ? detectInstitution(p.sender) : null;
    account =
      accounts.find((a) => a.id === rule?.account_id) ??
      (parsed.last4 ? accounts.find((a) => a.last4 === parsed.last4) : undefined) ??
      pickByInstitution(accounts, appInstitution, parsed.isCredit) ??
      pickByInstitution(accounts, parsed.institutionId, parsed.isCredit);
    if (!account) confident = false;
    // ¿Te enviaste plata a ti mismo? ("Le enviaste a Mig***** Áng****… en su cuenta de Nequi")
    // Si el nombre es el tuyo y tienes cuenta en ese banco → movimiento entre tus cuentas.
    if (type === "expense" && parsed.destInstitutionId && isOwnName(parsed.recipient, profile?.full_name)) {
      const own = pickByInstitution(
        accounts.filter((a) => a.id !== account?.id),
        parsed.destInstitutionId,
        false,
      );
      if (own) {
        ownTarget = own;
        type = isDebt(own.type) ? "debt_payment" : "transfer";
        merchant = null;
      }
    }
    // ¿Le pagaste a quien te presta? ("Pagaste $200.000 a NU COMPANIA DE FINANCIAMIENTO desde tu producto *3212")
    // Si tienes una tarjeta o crédito de esa entidad, es un abono a esa deuda, no un gasto.
    if (type === "expense" && !ownTarget && !/compra/i.test(raw) && /(pag|abon|transfer)/i.test(raw)) {
      const lender = lenderOf(merchant) ?? lenderOf(parsed.recipient) ?? null;
      const debts = accounts.filter((a) => a.institution_id === lender && isDebt(a.type) && a.id !== account?.id);
      const debt = debts.find((a) => a.type === "credit_card") ?? debts[0];
      if (lender && debt) {
        ownTarget = debt;
        type = "debt_payment";
        merchant = null;
      }
    }
    // La tarjeta avisa que recibió tu pago ("Recibimos tu pago por $200.000"): es la otra mitad de un pago de deuda
    if (parsed.cardPaid) {
      const inst = appInstitution ?? parsed.institutionId;
      const debts = accounts.filter((a) => a.institution_id === inst && isDebt(a.type));
      cardPaidTo = debts.find((a) => a.type === "credit_card") ?? debts[0];
      if (!cardPaidTo) return { ok: true, status: 200, message: "", ignored: true };
    }
    // ¿La cuenta destino es tuya? (sus últimos 4 coinciden con una de tus cuentas)
    // → movimiento entre cuentas (o pago de una deuda), no un gasto.
    if (type === "expense" && parsed.destLast4) {
      const own = accounts.find((a) => a.last4 === parsed.destLast4 && a.id !== account?.id);
      if (own) {
        ownTarget = own;
        type = isDebt(own.type) ? "debt_payment" : "transfer";
        merchant = null;
      }
    }
    }
  }

  if (!amount) {
    return (
      (await toInbox({ reason: "no_amount", source, merchant, card: walletCard, raw })) ?? {
        ok: false,
        status: 422,
        message: t.ingest.invalidAmount,
      }
    );
  }
  // ───── Aviso de "recibimos tu pago" de la tarjeta: se cruza con el pago que hizo tu banco
  if (cardPaidTo) {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 3 * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 3 * 60_000).toISOString();
    // 1) El banco ya lo registró como pago de esta deuda → ya estaba
    const { data: paid } = await db
      .from("transactions")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "debt_payment")
      .eq("to_account_id", cardPaidTo.id)
      .eq("amount", amount)
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(1);
    if (paid && paid.length) {
      return { ok: true, status: 200, duplicate: true, id: paid[0].id, message: t.ingest.duplicate(formatCOP(amount)) };
    }
    // 2) El banco lo registró como gasto (p. ej. antes de tener la tarjeta) → se convierte en pago de la deuda
    const { data: asExpense } = await db
      .from("transactions")
      .select("id, account_id")
      .eq("user_id", userId)
      .eq("type", "expense")
      .eq("amount", amount)
      .neq("account_id", cardPaidTo.id)
      .in("source", ["sms", "notification", "wallet"])
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(1);
    if (asExpense && asExpense.length) {
      await db
        .from("transactions")
        .update({
          type: "debt_payment",
          to_account_id: cardPaidTo.id,
          installment_plan_id: await planFor(db, userId, cardPaidTo.id, amount),
          category_id: null,
          merchant: null,
          needs_review: false,
        })
        .eq("id", asExpense[0].id)
        .eq("user_id", userId);
      const fromName = accounts.find((a) => a.id === asExpense[0].account_id)?.name ?? "";
      return { ok: true, status: 200, id: asExpense[0].id, message: t.ingest.paidDebt(formatCOP(amount), fromName, cardPaidTo.name) };
    }
    // 3) Aún no llega el aviso del banco: queda en Pendientes para elegir de qué cuenta salió.
    //    Si luego llega el SMS del banco, ese pendiente se cierra solo.
    return (
      (await toInbox({ reason: "card_payment", source, amount, type: "expense", note: t.ingest.cardPaidPending(cardPaidTo.name), raw })) ?? {
        ok: true,
        status: 200,
        message: "",
        ignored: true,
      }
    );
  }

  const resolvedAccount = account; // antes de usar la cuenta por defecto
  account ??= fallback;
  if (!account) {
    return (
      (await toInbox({ reason: "no_account", source, amount, type: type === "income" ? "income" : "expense", merchant, card: walletCard, raw })) ?? {
        ok: false,
        status: 422,
        message: t.ingest.noAccount,
      }
    );
  }

  // Retiro en cajero (Siri o SMS): pasa de la cuenta a Efectivo. No es gasto.
  let toAccountId: string | null = ownTarget?.id ?? null;
  if (type === "transfer" && !ownTarget) {
    if (account.type === "cash") account = fallback && fallback.type !== "cash" ? fallback : accounts.find((a) => !isDebt(a.type) && a.type !== "cash");
    toAccountId = await ensureCashAccount(db, userId, t.accountType.cash);
    if (!account || !toAccountId || toAccountId === account.id) {
      return (
        (await toInbox({ reason: "no_account", source, amount, type: "expense", note: t.cash.atmNote, card: walletCard, raw })) ?? {
          ok: false,
          status: 422,
          message: t.ingest.noAccount,
        }
      );
    }
    description ??= t.cash.atmNote;
    merchant = null;
  }

  // ───── Cruce entre tus propias cuentas ─────
  // Si a la misma hora SALE plata de una cuenta tuya y ENTRA el mismo monto a otra cuenta tuya,
  // es un movimiento entre tus cuentas (p. ej. Bancolombia → Nu por llave/Bre-B), no un gasto + un ingreso.
  // Funciona sin importar qué aviso llegue primero.
  if ((source === "sms" || source === "notification") && (type === "expense" || type === "income") && !ownTarget) {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 60_000).toISOString();
    const other = type === "expense" ? "income" : "expense";
    const { data: cands } = await db
      .from("transactions")
      .select("id, account_id, raw, merchant")
      .eq("user_id", userId)
      .eq("type", other)
      .eq("amount", amount)
      .neq("account_id", account.id)
      .in("source", ["sms", "notification"])
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: false })
      .limit(5);
    const mine = new Set(accounts.filter((a) => !isDebt(a.type)).map((a) => a.id));
    // La salida tiene que verse como transferencia (no como compra), o ir a tu propio nombre
    const looksTransfer = (txt: string | null, who: string | null) =>
      (!!txt && TRANSFER_LIKE.test(txt) && !PURCHASE_LIKE.test(txt)) || isOwnName(who, profile?.full_name);
    const outSide = type === "expense" ? looksTransfer(raw, merchant) : true;
    const match = (cands ?? []).find(
      (c) => mine.has(c.account_id) && mine.has(account!.id) && outSide && (type === "income" ? looksTransfer(c.raw, c.merchant) : true),
    );
    if (match) {
      const fromId = type === "expense" ? account.id : match.account_id;
      const toId = type === "expense" ? match.account_id : account.id;
      await db
        .from("transactions")
        .update({ type: "transfer", account_id: fromId, to_account_id: toId, category_id: null, merchant: null, needs_review: false })
        .eq("id", match.id)
        .eq("user_id", userId);
      const fromName = accounts.find((a) => a.id === fromId)?.name ?? "";
      const toName = accounts.find((a) => a.id === toId)?.name ?? "";
      return { ok: true, status: 200, id: match.id, message: t.ingest.moved(formatCOP(amount), fromName, toName) };
    }
  }

  // Plata que te mandaste tú mismo: el aviso de la cuenta que RECIBE no es un ingreso nuevo,
  // es la otra mitad del movimiento que ya registró la cuenta que envió.
  if (source !== "siri" && type === "income") {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 60_000).toISOString();
    const { data: mirror } = await db
      .from("transactions")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "transfer")
      // Si no se sabe a qué cuenta llegó, se busca en todas tus cuentas
      .in("to_account_id", resolvedAccount ? [resolvedAccount.id] : accounts.map((a) => a.id))
      .eq("amount", amount)
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(1);
    if (mirror && mirror.length) {
      return { ok: true, status: 200, duplicate: true, id: mirror[0].id, message: t.ingest.duplicate(formatCOP(amount)) };
    }
  }
  // Y al revés: si el aviso de la cuenta que recibe llegó primero (quedó como ingreso),
  // ese ingreso se convierte en el movimiento entre cuentas en vez de crear otro.
  if (source !== "siri" && ownTarget && type === "transfer") {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 60_000).toISOString();
    const { data: early } = await db
      .from("transactions")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "income")
      .in("account_id", accounts.map((a) => a.id))
      .eq("amount", amount)
      .in("source", ["sms", "notification"])
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(1);
    if (early && early.length) {
      await db
        .from("transactions")
        .update({ type: "transfer", account_id: account.id, to_account_id: ownTarget.id, category_id: null, merchant: null, needs_review: false })
        .eq("id", early[0].id)
        .eq("user_id", userId);
      return { ok: true, status: 200, id: early[0].id, message: t.ingest.moved(formatCOP(amount), account.name, ownTarget.name) };
    }
  }

  // Evita duplicados: el mismo pago puede llegar por Apple Pay Y por SMS del banco.
  if (source !== "siri") {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 60_000).toISOString();
    const { data: dup } = await db
      .from("transactions")
      .select("id, source")
      .eq("user_id", userId)
      .eq("type", type)
      .eq("amount", amount)
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .neq("source", source)
      .in("source", ["wallet", "sms", "notification"])
      .limit(1);
    if (dup && dup.length) {
      return { ok: true, status: 200, duplicate: true, id: dup[0].id, message: t.ingest.duplicate(formatCOP(amount)) };
    }
  }

  const kind = type === "income" ? "income" : "expense";
  let category_id =
    type === "transfer" || type === "debt_payment"
      ? null
      : (ai?.bill?.category_id ?? ai?.categoryId ?? null) || guessCategory(`${merchant ?? ""} ${description ?? ""} ${raw ?? ""}`, categories, kind);
  // Ingreso sin categoría clara (p. ej. "Te enviaron $1 por Bre-B") → "Ingreso extra", así queda completo
  if (!category_id && type === "income") {
    category_id = categories.find((c) => c.kind === "income" && c.name === "Ingreso extra")?.id ?? null;
  }
  if (!category_id && siriDirect && (type === "expense" || type === "income")) {
    // Siri sin categoría clara: "Otros gastos" / "Ingreso extra" para no dejarlo por revisar
    const pool = categories.filter((c) => c.kind === kind).sort((a, b) => b.sort - a.sort);
    category_id = (kind === "income" ? pool.find((c) => c.name === "Ingreso extra") : pool[0])?.id ?? null;
  }

  // Pago a una deuda a cuotas: se marca la cuota correspondiente
  const installment_plan_id =
    type === "debt_payment" && ownTarget ? (ai?.planId ?? (await planFor(db, userId, ownTarget.id, amount))) : null;

  // Record<string, unknown> para poder agregar columnas opcionales sin que el tipado de Supabase lo rechace.
  const row: Record<string, unknown> = {
    installment_plan_id,
    user_id: userId,
    type,
    amount,
    account_id: account.id,
    to_account_id: toAccountId,
    category_id,
    merchant,
    description,
    occurred_at: occurred_at.toISOString(),
    source,
    raw,
    needs_review: siriDirect ? false : type === "transfer" || type === "debt_payment" ? !confident : !confident || !category_id,
  };
  // Columnas de migraciones 0003 (wallet_card) y 0005 (client_id). Si faltan, se guarda sin ellas.
  const full: Record<string, unknown> = { ...row };
  if (walletCard) full.wallet_card = walletCard;
  if (clientId) full.client_id = clientId;
  if (ai?.note) full.ai_note = ai.note;
  let { data, error } = await db.from("transactions").insert(full).select("id").single();
  if (error && (walletCard || clientId)) {
    ({ data, error } = await db.from("transactions").insert(row).select("id").single());
  }
  if (walletCard) {
    // Aprende la tarjeta (si la tabla no existe todavía, se ignora)
    await db.rpc("touch_wallet_card", { p_user: userId, p_name: walletCard, p_account: account.id === fallback?.id && !confident ? null : account.id });
  }

  if (error || !data) {
    // Último recurso: que no se pierda
    return (
      (await toInbox({ reason: "save_failed", source, amount, type: type === "income" ? "income" : "expense", merchant, card: walletCard, raw })) ?? {
        ok: false,
        status: 500,
        message: t.ingest.saveFailed,
      }
    );
  }
  // Pago fijo reconocido por el agente: queda marcado como pagado en su periodo
  if (ai?.bill && type === "expense") {
    await db.from("bill_payments").insert({ user_id: userId, bill_id: ai.bill.id, period: ai.bill.period, amount, transaction_id: data.id });
  }
  // Pago de deuda: si la tarjeta ya había avisado "recibimos tu pago", ese pendiente se cierra
  if (type === "debt_payment" && ownTarget) {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 3 * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 3 * 60_000).toISOString();
    await db
      .from("inbox_items")
      .update({ status: "done", transaction_id: data.id })
      .eq("user_id", userId)
      .eq("status", "pending")
      .eq("reason", "card_payment")
      .eq("amount", amount)
      .gte("occurred_at", from)
      .lte("occurred_at", to);
  }
  const label = ai?.bill ? t.ingest.billPaid : type === "income" ? t.ingest.income : t.ingest.expense;
  const message =
    type === "debt_payment" && ownTarget
      ? t.ingest.paidDebt(formatCOP(amount), account.name, ownTarget.name)
      : ownTarget
      ? t.ingest.moved(formatCOP(amount), account.name, ownTarget.name)
      : type === "transfer"
      ? t.cash.ingested(formatCOP(amount), account.name)
      : `${label} ${formatCOP(amount)}${merchant ? ` · ${merchant}` : ""} · ${account.name}`;

  // Notificaciones push (si están activadas). Nunca bloquean el registro.
  try {
    const prefs = await notifyPrefs(db, userId);
    if (prefs.tx) {
      await sendPush(db, userId, { title: "Pila", body: t.push.newTx(message), url: `/movimientos/${data.id}`, tag: `tx-${data.id}` });
    }
    if (prefs.budget && type === "expense" && category_id) {
      await budgetAlert(db, userId, category_id, amount, categories, t);
    }
  } catch (e) {
    console.error("[ingest] push", e);
  }

  return { ok: true, status: 201, id: data.id, message };
}

/**
 * Lee un lote enviado por la cola sin conexión del atajo: texto con varios objetos JSON
 * (uno por línea, o en varias líneas). Tolera líneas vacías, basura y objetos dañados
 * sin perder los demás.
 */
export function parseBatch(text: string): unknown[] {
  const out: unknown[] = [];
  const tryParse = (s: string) => {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === "object" && !Array.isArray(v)) {
        out.push(v);
        return true;
      }
    } catch {
      /* no es JSON completo todavía */
    }
    return false;
  };
  let buf = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("{")) {
      // Empieza un objeto nuevo: si el anterior quedó incompleto, se descarta (no arrastra a los demás)
      buf = tryParse(line) ? "" : line;
      continue;
    }
    if (buf) {
      buf += "\n" + line;
      if (tryParse(buf)) buf = "";
      continue;
    }
    // Línea suelta: puede traer un objeto en medio de texto
    for (const obj of line.match(/\{[^{}]*\}/g) ?? []) tryParse(obj);
  }
  return out;
}

/** Avisa si con este gasto el presupuesto de la categoría pasó el 80 % o se superó. */
async function budgetAlert(
  db: SupabaseClient,
  userId: string,
  categoryId: string,
  amount: number,
  categories: Category[],
  t: ReturnType<typeof getDict>,
) {
  const { data: budget } = await db.from("budgets").select("amount").eq("user_id", userId).eq("category_id", categoryId).maybeSingle();
  if (!budget) return;
  const limit = Number(budget.amount);
  const { start, end } = monthRange();
  const { data: rows } = await db
    .from("transactions")
    .select("amount")
    .eq("user_id", userId)
    .eq("type", "expense")
    .eq("category_id", categoryId)
    .gte("occurred_at", start.toISOString())
    .lt("occurred_at", end.toISOString());
  const spent = (rows ?? []).reduce((s: number, r: { amount: number | string }) => s + Number(r.amount), 0);
  const before = spent - amount;
  const name = catName(categories.find((c) => c.id === categoryId)?.name, t);
  if (before <= limit && spent > limit) {
    await sendPush(db, userId, { title: "Pila ⚠️", body: t.push.budgetOver(name, formatCOP(spent - limit)), url: "/presupuestos", tag: `budget-${categoryId}` });
  } else if (before < limit * 0.8 && spent >= limit * 0.8) {
    await sendPush(db, userId, { title: "Pila", body: t.push.budget80(name, Math.round((spent / limit) * 100)), url: "/presupuestos", tag: `budget-${categoryId}` });
  }
}

const clean = (s?: string | null) => (s && s.trim() ? s.trim().slice(0, 120) : null);

function matchWalletCard(accounts: Account[], card?: string) {
  if (!card) return undefined;
  const c = norm(card);
  return (
    accounts.find((a) => a.wallet_names?.some((w) => norm(w) === c)) ??
    accounts.find((a) => a.wallet_names?.some((w) => c.includes(norm(w)) || norm(w).includes(c))) ??
    accounts.find((a) => a.last4 && c.includes(a.last4)) ??
    accounts.find((a) => c.includes(norm(a.name)))
  );
}

/** Cuenta mencionada al dictar: "con Nequi", "con la Nu", "en efectivo". */
function findAccountByHint(accounts: Account[], hint: string | null) {
  if (!hint) return undefined;
  const h = norm(hint);
  if (/^(efectivo|cash)$/.test(h)) return accounts.find((a) => a.type === "cash");
  const exact = accounts.find((a) => norm(a.name) === h || a.wallet_names?.some((w) => norm(w) === h));
  if (exact) return exact;
  // Coincidencia por palabra: "nu" no debe casar con "nequi"
  const re = new RegExp(`\\b${h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const candidates = accounts.filter((a) => re.test(norm(a.name)) || (a.institution_id && re.test(norm(a.institution_id))));
  return candidates.find((a) => !isDebt(a.type)) ?? candidates[0];
}

/**
 * Si la deuda es a cuotas (Addi, Sistecrédito, un crédito), busca la cuota que se está pagando:
 * la del plan activo cuyo valor de cuota se parece al monto; si solo hay uno activo, ese.
 * Así el pago cuenta como cuota pagada y la siguiente fecha pasa al otro mes.
 */
async function planFor(db: SupabaseClient, userId: string, accountId: string, amount: number) {
  const { data } = await db
    .from("installment_plans")
    .select("id, installment_amount, first_due_date, installments_paid")
    .eq("user_id", userId)
    .eq("account_id", accountId)
    .eq("status", "active")
    .order("first_due_date");
  const plans = (data ?? []).map((p) => ({ ...p, installment_amount: Number(p.installment_amount) }));
  if (!plans.length) return null;
  const close = plans
    .map((p) => ({ p, diff: Math.abs(p.installment_amount - amount) }))
    .filter((x) => x.diff <= Math.max(2000, x.p.installment_amount * 0.03))
    .sort((a, b) => a.diff - b.diff)[0];
  return close?.p.id ?? (plans.length === 1 ? plans[0].id : null);
}

function pickByInstitution(accounts: Account[], institutionId: string | null, isCredit: boolean) {
  if (!institutionId) return undefined;
  const mine = accounts.filter((a) => a.institution_id === institutionId);
  return (isCredit ? mine.find((a) => a.type === "credit_card") : mine.find((a) => !isDebt(a.type))) ?? mine[0];
}

function parseDate(s?: string) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) || Math.abs(Date.now() - d.getTime()) > 1000 * 60 * 60 * 24 * 40 ? null : d;
}

/**
 * El agente reconoció que el aviso es la otra mitad (o un repetido) de un movimiento ya registrado.
 * Se actualiza ese movimiento en vez de crear otro.
 */
async function mergeWithExisting(
  db: SupabaseClient,
  userId: string,
  ai: AgentResult,
  accounts: Account[],
  t: ReturnType<typeof getDict>,
): Promise<IngestResult | null> {
  const m = ai.mergeWith!;
  const amount = ai.amount ?? m.amount;
  if (ai.mergeAs === "duplicado" || m.type === "transfer" || m.type === "debt_payment") {
    return { ok: true, status: 200, duplicate: true, id: m.id, message: t.ingest.duplicate(formatCOP(amount)) };
  }
  // ¿De dónde sale y a dónde llega? Lo que ya estaba registrado dice una mitad; el aviso nuevo, la otra.
  let fromId: string | undefined;
  let toId: string | undefined;
  if (m.type === "expense") {
    fromId = m.account_id;
    toId = ai.target?.id ?? (ai.account?.id !== m.account_id ? ai.account?.id : undefined);
  } else if (m.type === "income") {
    toId = m.account_id;
    fromId = ai.account?.id !== m.account_id ? ai.account?.id : undefined;
  }
  const from = accounts.find((a) => a.id === fromId);
  const to = accounts.find((a) => a.id === toId);
  if (!from || !to || from.id === to.id) return null;
  const asDebt = ai.mergeAs === "pagar_deuda" || isDebt(to.type);
  if (asDebt && !isDebt(to.type)) return null;
  if (!asDebt && (isDebt(from.type) || isDebt(to.type))) return null;
  const { error } = await db
    .from("transactions")
    .update({
      type: asDebt ? "debt_payment" : "transfer",
      account_id: from.id,
      to_account_id: to.id,
      installment_plan_id: asDebt ? ai.planId : null,
      category_id: null,
      merchant: null,
      needs_review: false,
    })
    .eq("id", m.id)
    .eq("user_id", userId);
  if (error) return null;
  const a = formatCOP(Number(amount) || 0);
  return { ok: true, status: 200, id: m.id, message: asDebt ? t.ingest.paidDebt(a, from.name, to.name) : t.ingest.moved(a, from.name, to.name) };
}
