// Lectura de SMS y notificaciones de bancos colombianos.
//
// ⚠️ Los formatos de los mensajes cambian y varían por banco. Este parser es
// GENÉRICO (busca monto, tipo de movimiento, comercio y últimos 4 dígitos) y
// cada usuario puede agregar reglas propias en Ajustes → Reglas de lectura,
// que tienen prioridad. Con ejemplos reales de cada banco se afinan los patrones
// aquí y con pruebas (ver docs/PLAN.md → Fase 3).

import { parseAmount } from "@/lib/money";
import type { ParseRule, TxType } from "@/lib/types";

export interface ParsedMessage {
  amount: number;
  type: TxType;
  merchant: string | null;
  last4: string | null;
  institutionId: string | null;
  isCredit: boolean; // mencionó tarjeta de crédito
  withdrawal: boolean; // retiro en cajero / avance: la plata pasa a efectivo
  /** Banco de la cuenta destino ("…en su cuenta de Nequi") y a quién se le envió (nombre, puede venir con ***). */
  destInstitutionId?: string | null;
  recipient?: string | null;
  /** Últimos 4 de la cuenta destino ("a la cuenta *3232365263" → "5263"). Si es tuya, es un movimiento entre cuentas. */
  destLast4?: string | null;
  /** Aviso de la tarjeta que RECIBE un pago ("Recibimos tu pago por $200.000"): es la otra mitad de un pago de deuda. */
  cardPaid?: boolean;
  ruleId: string | null;
  confidence: "high" | "low";
}

/** Palabras que identifican a cada entidad en el texto o remitente. */
export const INSTITUTION_HINTS: Record<string, RegExp> = {
  nequi: /\bnequi\b/i,
  bancolombia: /bancolombia/i,
  nu: /\bnu\b|nubank|nu colombia/i,
  falabella: /falabella|cmr/i,
  davivienda: /davivienda/i,
  daviplata: /daviplata/i,
  bbva: /\bbbva\b/i,
  banco_bogota: /banco de bogot[aá]/i,
  lulo: /lulo/i,
  rappipay: /rappipay|rappicard/i,
  scotiabank: /scotiabank|colpatria/i,
  addi: /\baddi\b/i,
  sistecredito: /sistecr[eé]dito/i,
};

const INCOME_WORDS =
  /(recibiste|recibid[ao]|te ha (enviado|transferido|consignado|abonado)|te (envi|lleg|consign)|abono|consignaci[oó]n|n[oó]mina|pago de n[oó]mina|dep[oó]sito|reembolso|devoluci[oó]n|ingreso)/i;
const EXPENSE_WORDS =
  /(compra|compraste|pagaste|pago|pag[oó]|transferiste|transferencia|enviaste|env[ií]o|retiro|retiraste|d[eé]bito|cargo|avance)/i;

// ───── ¿Es un movimiento de verdad o publicidad? ─────
// Los bancos también mandan anuncios ("¡Tienes un crédito preaprobado de $5.000.000!").
// Un movimiento usa verbos de algo que YA pasó; la publicidad invita a hacer algo.
const MOVE_WORDS =
  /(compraste|pagaste|transferiste|enviaste|retiraste|recibiste|te (envi|lleg|consign|pag|abon|transfir)|compra (por|de|aprobada|en|con)|pago (exitoso|realizado|aprobado|recibido|de|por|a )|transferencia (exitosa|realizada|recibida|de|a |por)|retiro (de|en|por)|abono|consignaci[oó]n|d[eé]bito (de|por)|cargo (de|por)|avance (de|por|en)|recarga (de|por|exitosa)|movimiento)/i;
const STRONG_PAST =
  /(compraste|pagaste|transferiste|enviaste|retiraste|recibiste|te (envi|lleg|consign|pag|abon|transfir)|compra (por|aprobada|en|con)|pago (exitoso|realizado|aprobado|recibido)|transferencia (exitosa|realizada|recibida)|retiro (de|en|por))/i;
const PROMO_WORDS =
  /(promo|oferta|descuento|\bgana|sorteo|particip|aprovecha|descubre|conoce|invita|refer|pre-?aprobad|solic[ií]ta|disponible para ti|cupo|beneficio|cashback|regal|black friday|actualiza|encuesta|califica|nuevo|nueva|ahorra|inv[ií]erte|tasa|hasta \$)/i;

// Compras o pagos que NO pasaron: "tu compra … no fue exitosa", "transacción rechazada/declinada"
const DECLINED_RE = new RegExp(
  [
    "no fue (exitos|aprobad|posible)",
    "no (se )?(pudo|pudimos|logramos|alcanzamos)( hacer| realizar| procesar| completar| cobrar| debitar| aplicar)?",
    "no se realiz[oó]",
    "rechaz(o|ó|ad[oa]|amos)",
    "declin(o|ó|ad[oa])",
    "fallid[oa]",
    "no se afect[oó]",
    "(fondos|saldo) insuficiente",
    "falt(an|a de|aron) (fondos|saldo|plata|dinero)",
    "sin (fondos|saldo) suficiente",
    "no ten[ií]as (fondos|saldo|plata|dinero)",
    "vuelve a intentar(lo)?( el pago| la compra)?",
    "intenta(lo)? (de nuevo|nuevamente)",
    "transacci[oó]n (no exitosa|cancelada|reversada|anulada)",
    "(cobro|pago|compra|d[eé]bito) (no exitos|fallid|rechazad|declinad|no realizad|no aplicad)",
  ].join("|"),
  "i",
);
export function isDeclined(text: string) {
  return DECLINED_RE.test(text.replace(/\s+/g, " "));
}

// La tarjeta avisa que recibió un pago: "¡Bravo! Pagaste tu tarjeta de crédito · Recibimos tu pago por $200.000,00"
const CARD_PAID_RE =
  /(recibimos tu pago|pagaste tu tarjeta|ya entr[oó] tu pago|abono a tu tarjeta|tu pago (fue|ha sido|qued[oó]) (recibido|aplicado|registrado)|pago (recibido|aplicado|exitoso) (a|de|en) tu (tarjeta|cr[eé]dito|tc))/i;
export function isCardPaymentReceived(text: string) {
  return CARD_PAID_RE.test(text.replace(/\s+/g, " "));
}

// "a NU COMPANIA DE FINANCIAMIENTO", "a ADDI", "a Banco Falabella Tarjeta": el destino es quien te prestó
const LENDER_WORDS = /(financiamiento|financiera|tarjeta|cr[eé]dito|\btc\b|compa[nñ][ií]a|s\.?a\.?s?\b|cuota)/i;
const PURE_LENDERS = new Set(["addi", "sistecredito"]);
/** Si el destinatario de un pago es una entidad que presta (tarjeta/crédito), devuelve su id. */
export function lenderOf(name: string | null | undefined) {
  if (!name) return null;
  const inst = detectInstitution(name);
  if (!inst) return null;
  return PURE_LENDERS.has(inst) || LENDER_WORDS.test(name) ? inst : null;
}

/** true si el texto parece un movimiento real (no publicidad, códigos ni avisos generales). */
export function looksLikeMovement(text: string) {
  const clean = text.replace(/\s+/g, " ");
  if (DECLINED_RE.test(clean)) return false; // no pasó: no hay nada que registrar
  if (!/\d/.test(clean)) return false; // sin números no hay monto
  if (!MOVE_WORDS.test(clean)) return false;
  // Si trae palabras de publicidad, solo cuenta si además dice claramente que ya pasó
  if (PROMO_WORDS.test(clean) && !STRONG_PAST.test(clean)) return false;
  return true;
}

// $ 12.500 | $12,500.00 | COP 12.500 | 12.500 pesos
const AMOUNT_BARE_RE =
  /(?:recibiste|enviaste|transferiste|pagaste|compraste|retiraste|te (?:lleg[oó]|enviaron|consignaron)|por|de)\s+(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+[.,]\d{2})(?!\d)/i;
const AMOUNT_RE = /(?:\$|cop|col\$)\s*(\d[\d.,]*\d|\d)|(\d[\d.,]{1,}\d)\s*(?:pesos|cop)\b/i;
// "a la cuenta *3232365263", "a la cta 1234", "al Nequi 3001234567", "a la llave 300…"
const DEST_RE = /\ba(?:l| la| tu)?\s+(?:cuenta|cta|nequi|daviplata|llave|celular|tarjeta)(?:\s+de\s+(?:ahorros|cr[eé]dito))?(?:\s+(?:no\.?|n[uú]mero))?\s*[*:#]?\s*(\d{4,})/i;
// "desde tu cuenta *3212" (la de origen manda sobre cualquier otro *1234)
const FROM_RE = /desde\s+(?:tu|su)\s+(?:cuenta|cta|producto|tarjeta|t\.?\s?deb|t\.?\s?cred)[^*\d]{0,12}\*?\s*(\d{4})\b/i;
const LAST4_RE = /(?:\*|terminad[ao] en|final(?:izada)? en|x{2,}|\.{3})\s*(\d{4})\b/i;
// "en RAPPI COLOMBIA el ..." | "a JUAN PEREZ por ..." | "de MARIA LOPEZ." | "en: EXITO"
const MERCHANT_RE =
  /\b(?:en|a|de)\s*:?\s+([A-Za-zÁÉÍÓÚÑáéíóúñ0-9&*'.\- ]{2,40}?)(?=\s+(?:el|por|desde|con|hoy|fecha|a las|en tu|de tu|en su|de su|\d{1,2}[/:-])\b|[.,;\n]|$)/i;

export function detectInstitution(text: string): string | null {
  for (const [id, re] of Object.entries(INSTITUTION_HINTS)) if (re.test(text)) return id;
  return null;
}

// "…en su cuenta de Nequi S.A.", "…a la cuenta de Bancolombia", "…a tu llave …": eso es el DESTINO
const DEST_CLAUSE = /\b(?:en|a)\s+(?:su|la|tu)\s+(?:cuenta|llave|tarjeta)(?:\s+de)?\s+[^.\n]*/gi;
// "Le enviaste a Mig***** Áng**** en su cuenta de Nequi" → "Mig***** Áng****"
const RECIPIENT_RE =
  /(?:le\s+)?(?:enviaste|transferiste|pagaste|giraste)\s+(?:\$\s?[\d.,]+\s+)?a\s+(.+?)(?=\s+(?:en|a)\s+(?:su|la|tu)\s+(?:cuenta|llave)|\s+por\s|[.\n]|$)/i;

/** El banco de ORIGEN: se busca en el texto quitando la parte que habla del destino. */
export function originInstitution(text: string) {
  return detectInstitution(text.replace(DEST_CLAUSE, " "));
}
export function destinationInstitution(text: string) {
  const m = text.match(DEST_CLAUSE);
  return m ? detectInstitution(m.join(" ")) : null;
}

/**
 * ¿El nombre (a veces enmascarado: "Mig***** Áng**** Bah******") es el del usuario?
 * Cada pedazo visible debe ser el comienzo de una palabra de su nombre; mínimo 2 que coincidan.
 */
export function isOwnName(masked: string | null | undefined, fullName: string | null | undefined) {
  if (!masked || !fullName) return false;
  const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const mine = n(fullName).split(/\s+/).filter((w) => w.length > 1);
  const parts = n(masked)
    .split(/\s+/)
    .map((w) => w.replace(/\*+/g, "").replace(/[^a-z]/g, ""))
    .filter((w) => w.length >= 2);
  if (parts.length === 0 || mine.length === 0) return false;
  const hits = parts.filter((p) => mine.some((w) => w.startsWith(p) || p.startsWith(w))).length;
  return hits >= 2 && hits >= Math.ceil(parts.length / 2);
}

/** Aplica primero las reglas del usuario y luego el parser genérico. */
export function parseMessage(text: string, rules: ParseRule[] = []): ParsedMessage | null {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return null;

  for (const r of [...rules].filter((x) => x.is_active).sort((a, b) => a.priority - b.priority)) {
    let re: RegExp;
    try {
      re = new RegExp(r.pattern, "i");
    } catch {
      continue;
    }
    const m = clean.match(re);
    const amount = parseAmount(m?.groups?.amount ?? "");
    if (m && amount) {
      return {
        amount,
        type: r.tx_type,
        withdrawal: r.tx_type === "transfer",
        merchant: m.groups?.merchant?.trim() || null,
        last4: m.groups?.last4 ?? clean.match(LAST4_RE)?.[1] ?? null,
        institutionId: r.institution_id ?? detectInstitution(clean),
        isCredit: /cr[eé]dito/i.test(clean),
        ruleId: r.id,
        confidence: "high",
      };
    }
  }

  const am = clean.match(AMOUNT_RE);
  // Sin signo de pesos ("Recibiste 70.000,00 en tu cuenta"): solo si trae miles o decimales, para no tomar fechas u horas
  const bare = am ? null : clean.match(AMOUNT_BARE_RE);
  const amount = parseAmount(am?.[1] ?? am?.[2] ?? bare?.[1] ?? "");
  if (!amount) return null;

  const income = INCOME_WORDS.test(clean);
  const expense = EXPENSE_WORDS.test(clean);
  // "Retiraste $200.000 en cajero…", "Retiro en ATM", "Avance en efectivo": no es gasto, la plata queda en efectivo
  const withdrawal = /(retir(o|aste|aron)|cajero|\batm\b|avance)/i.test(clean) && !/compra|pagaste|consign|dep[oó]sit/i.test(clean);
  // Sin palabras clave de ingreso, por seguridad se asume gasto (y queda "por revisar").
  const type: TxType = withdrawal ? "transfer" : income && !/(compra|pagaste|retiro)/i.test(clean) ? "income" : "expense";
  const merchantRaw = clean.match(MERCHANT_RE)?.[1]?.trim() ?? null;
  const dest = clean.match(DEST_RE)?.[1] ?? null;
  const destLast4 = dest ? dest.slice(-4) : null;
  const named = merchantRaw && !/^(tu|su|la|el|las|los|cta|cuenta|tarjeta|nequi|bancolombia)\b/i.test(merchantRaw) ? merchantRaw : null;
  // Transferencias sin nombre: "Transferiste $90.000 … a la cuenta *3232365263" → "Transferencia a *5263"
  const merchant = named ?? (destLast4 && !income ? `Transferencia a *${destLast4}` : null);

  return {
    amount,
    type,
    merchant,
    destLast4: income ? null : destLast4,
    last4: clean.match(FROM_RE)?.[1] ?? clean.match(LAST4_RE)?.[1] ?? null,
    institutionId: originInstitution(clean),
    destInstitutionId: income ? null : destinationInstitution(clean),
    recipient: income ? null : (clean.match(RECIPIENT_RE)?.[1]?.trim() ?? null),
    isCredit: /tarjeta de cr[eé]dito|\btc\b|cr[eé]dito/i.test(clean),
    withdrawal,
    cardPaid: CARD_PAID_RE.test(clean),
    ruleId: null,
    // El parser genérico nunca es "seguro": todo lo que lee queda para revisar,
    // salvo que traiga monto, tipo claro y comercio.
    // Un ingreso con monto es claro aunque no diga de quién ("Te enviaron $1 por Bre-B")
    confidence: withdrawal || income || (expense && merchant) ? "high" : "low",
  };
}
