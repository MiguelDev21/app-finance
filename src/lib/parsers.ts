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
  /(recibiste|te (envi|lleg|consign)|abono|consignaci[oó]n|n[oó]mina|pago de n[oó]mina|dep[oó]sito|reembolso|devoluci[oó]n|ingreso)/i;
const EXPENSE_WORDS =
  /(compra|compraste|pagaste|pago|pag[oó]|transferiste|transferencia|enviaste|env[ií]o|retiro|retiraste|d[eé]bito|cargo|avance)/i;

// $ 12.500 | $12,500.00 | COP 12.500 | 12.500 pesos
const AMOUNT_RE = /(?:\$|cop|col\$)\s*([\d.,]+)|([\d.,]{3,})\s*(?:pesos|cop)\b/i;
const LAST4_RE = /(?:\*|terminad[ao] en|final(?:izada)? en|x{2,}|\.{3})\s*(\d{4})\b/i;
// "en RAPPI COLOMBIA el ..." | "a JUAN PEREZ por ..." | "de MARIA LOPEZ." | "en: EXITO"
const MERCHANT_RE =
  /\b(?:en|a|de)\s*:?\s+([A-Za-zÁÉÍÓÚÑáéíóúñ0-9&*'.\- ]{2,40}?)(?=\s+(?:el|por|desde|con|hoy|fecha|a las|\d{1,2}[/:-])\b|[.,;\n]|$)/i;

export function detectInstitution(text: string): string | null {
  for (const [id, re] of Object.entries(INSTITUTION_HINTS)) if (re.test(text)) return id;
  return null;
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
  const amount = parseAmount(am?.[1] ?? am?.[2] ?? "");
  if (!amount) return null;

  const income = INCOME_WORDS.test(clean);
  const expense = EXPENSE_WORDS.test(clean);
  // "Retiraste $200.000 en cajero…", "Retiro en ATM", "Avance en efectivo": no es gasto, la plata queda en efectivo
  const withdrawal = /(retir(o|aste|aron)|cajero|\batm\b|avance)/i.test(clean) && !/compra|pagaste|consign|dep[oó]sit/i.test(clean);
  // Sin palabras clave de ingreso, por seguridad se asume gasto (y queda "por revisar").
  const type: TxType = withdrawal ? "transfer" : income && !/(compra|pagaste|retiro)/i.test(clean) ? "income" : "expense";
  const merchantRaw = clean.match(MERCHANT_RE)?.[1]?.trim() ?? null;
  const merchant = merchantRaw && !/^(tu|su|la|el|las|los|cta|cuenta|tarjeta|nequi|bancolombia)\b/i.test(merchantRaw) ? merchantRaw : null;

  return {
    amount,
    type,
    merchant,
    last4: clean.match(LAST4_RE)?.[1] ?? null,
    institutionId: detectInstitution(clean),
    isCredit: /tarjeta de cr[eé]dito|\btc\b|cr[eé]dito/i.test(clean),
    withdrawal,
    ruleId: null,
    // El parser genérico nunca es "seguro": todo lo que lee queda para revisar,
    // salvo que traiga monto, tipo claro y comercio.
    confidence: withdrawal || ((income || expense) && merchant) ? "high" : "low",
  };
}
