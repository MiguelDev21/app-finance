import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { billPeriodsSince } from "@/lib/dates";
import { billStatuses } from "@/lib/finance";
import { isDebt, type Account, type BillPayment, type Category, type InstallmentPlan, type RecurringBill } from "@/lib/types";

/**
 * Agente de Pila: lee el texto de un aviso del banco (SMS, notificación, comprobante) con el contexto
 * de TU cuenta en Pila (cuentas, tarjetas, deudas, cuotas, pagos fijos y movimientos recientes) y decide
 * qué es: un gasto, un ingreso, plata entre tus cuentas, el pago de una deuda o de un pago fijo, la otra
 * mitad de algo que ya está registrado, o nada (publicidad, compra rechazada…).
 *
 * Es un ayudante, no el que manda: el servidor valida todo lo que propone (que el monto esté en el texto,
 * que las cuentas sean tuyas…) y si algo no cuadra, o no hay llave de IA, se usan las reglas de siempre.
 */

/**
 * Proveedores de IA, en orden. Se usa cada uno que tenga su llave configurada; si uno llega a su
 * límite gratis (429) o falla, se pasa al siguiente modelo y luego al siguiente proveedor.
 * Todos hablan la API compatible con OpenAI. Los modelos se pueden cambiar con <NOMBRE>_MODELS.
 */
type Provider = { name: string; url: string; key: string; models: string[] };
const list = (v: string | undefined, def: string) =>
  (v || def)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
const PROVIDERS: Provider[] = [
  {
    name: "Groq",
    url: "https://api.groq.com/openai/v1",
    key: process.env.GROQ_API_KEY || "",
    models: list(process.env.GROQ_MODELS, "openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b"),
  },
  {
    name: "GitHub Models",
    url: "https://models.github.ai/inference",
    key: process.env.GITHUB_MODELS_TOKEN || "",
    models: list(process.env.GITHUB_MODELS_MODELS, "openai/gpt-4.1-mini,openai/gpt-4o-mini"),
  },
  {
    name: "Cerebras",
    url: "https://api.cerebras.ai/v1",
    key: process.env.CEREBRAS_API_KEY || "",
    models: list(process.env.CEREBRAS_MODELS, "gpt-oss-120b,qwen-3.8-27b"),
  },
  {
    name: "Mistral",
    url: "https://api.mistral.ai/v1",
    key: process.env.MISTRAL_API_KEY || "",
    models: list(process.env.MISTRAL_MODELS, "mistral-small-latest"),
  },
  {
    name: "OpenRouter",
    url: "https://openrouter.ai/api/v1",
    key: process.env.OPENROUTER_API_KEY || "",
    models: list(process.env.OPENROUTER_MODELS, "openrouter/free"),
  },
  {
    // Cualquier otro compatible con OpenAI.
    name: "Personalizado",
    url: (process.env.AI_BASE_URL || "").replace(/\/$/, ""),
    key: process.env.AI_API_KEY || "",
    models: list(process.env.AI_MODELS, ""),
  },
].filter((p) => p.key && p.url && p.models.length);
/** Tiempo total máximo probando proveedores (el atajo del iPhone no espera para siempre). */
const TOTAL_BUDGET_MS = 20000;
const ANTHROPIC_MODEL = process.env.PILA_AI_MODEL || "claude-haiku-5-5";
const TIMEOUT_MS = 8000;

export type AgentAction = "ignorar" | "gasto" | "ingreso" | "mover" | "pagar_deuda" | "pago_fijo" | "unir";

export interface AgentDecision {
  accion: AgentAction;
  monto: number | null;
  cuenta: string | null; // ref de la cuenta de donde sale (o a la que entra, si es ingreso)
  destino: string | null; // ref de la cuenta destino (mover / pagar_deuda)
  categoria: string | null; // ref de categoría
  comercio: string | null;
  pago_fijo: string | null; // ref del pago fijo
  cuota: string | null; // ref del plan a cuotas
  unir_con: string | null; // ref de un movimiento ya registrado
  resultado_union: "mover" | "pagar_deuda" | "duplicado" | null;
  confianza: number;
  explicacion: string;
}

/** Lo que el agente devuelve ya traducido a ids reales y validado. */
export interface AgentResult {
  action: AgentAction;
  amount: number | null;
  account?: Account;
  target?: Account;
  categoryId: string | null;
  merchant: string | null;
  bill?: { id: string; period: string; name: string; category_id: string | null };
  planId: string | null;
  mergeWith?: { id: string; account_id: string; type: string; amount: number };
  mergeAs: "mover" | "pagar_deuda" | "duplicado" | null;
  confidence: number;
  note: string;
}

export function aiAvailable() {
  return !!(PROVIDERS.length || process.env.ANTHROPIC_API_KEY);
}

/** Nombre del proveedor para mostrarlo en Ajustes. */
export function aiProvider() {
  const names = PROVIDERS.map((p) => p.name);
  if (process.env.ANTHROPIC_API_KEY) names.push("Anthropic");
  return names.length ? names.join(" → ") : null;
}

const TYPE_ES: Record<string, string> = {
  savings: "ahorros",
  checking: "corriente",
  wallet: "billetera digital",
  cash: "efectivo",
  investment: "inversión",
  credit_card: "tarjeta de crédito",
  bnpl: "compras a cuotas (Addi/Sistecrédito)",
  loan: "crédito",
};

const SYSTEM = `Eres el agente financiero de Pila, una app colombiana de finanzas personales.
Recibes el texto de UN aviso que llegó al celular del usuario (SMS del banco, notificación de una app como Nu, Nequi, Bancolombia, Daviplata, Falabella, Addi, Sistecrédito, o el texto leído de un comprobante) y el contexto de su cuenta en Pila.
Debes decidir qué registrar llamando a la herramienta "registrar". Reglas:

1. IGNORAR si el aviso no es un movimiento de plata que ya pasó: publicidad, ofertas, créditos preaprobados, códigos, recordatorios, avisos sin monto, compras o cobros RECHAZADOS o que no se completaron ("no fue exitosa", "se rechazó", "faltan fondos", "vuelve a intentar"), o pagos "en proceso".
2. Montos en pesos colombianos. "$70,000.00" y "$70.000,00" son setenta mil. Devuelve el monto como número (70000). El monto DEBE aparecer en el texto.
3. La cuenta del usuario a la que pertenece el aviso: usa la app que lo envió ("app"), los últimos 4 dígitos (*3212) y el nombre del banco. Una compra "con tu tarjeta *2745" es de la cuenta con esos últimos 4. Usa SOLO las refs del contexto (c1, c2…).
4. MOVER: plata entre dos cuentas del usuario (por ejemplo, transferencia de Bancolombia a su Nu o a su Falabella, o a una llave a su propio nombre). El nombre del usuario puede venir en mayúsculas o enmascarado (MIG***** BAH*****).
5. Cuando a la misma hora (unos minutos) SALE plata de una cuenta del usuario y ENTRA el mismo monto a otra cuenta suya, es UN solo movimiento entre cuentas: si una de las dos mitades ya está en "recientes", usa UNIR con resultado "mover", indicando cuenta (de donde sale) y destino (a donde entra).
6. PAGAR_DEUDA: pagos a una tarjeta de crédito, Addi, Sistecrédito o un crédito que el usuario tiene registrado (por ejemplo "Pagaste $200.000 a NU COMPANIA DE FINANCIAMIENTO", "pago a ADDI"). cuenta = de donde sale la plata, destino = la deuda. Si es a cuotas, indica la cuota que se parece al monto. El aviso de la propia tarjeta "Recibimos tu pago" es la otra mitad de ese pago: si el pago ya está en recientes usa UNIR (duplicado o pagar_deuda); si no, PAGAR_DEUDA con la cuenta de origen más probable o null.
7. PAGO_FIJO: si el pago corresponde a uno de los pagos fijos pendientes (mismo servicio o empresa —Claro, Movistar, ETB, Tigo, arriendo, internet, la U—, y monto parecido o variable), elige ese pago fijo. Es un gasto que además marca el pago fijo como pagado.
8. UNIR con resultado "duplicado" si el mismo movimiento ya está registrado (mismo monto, misma cuenta, pocos minutos, mismo comercio), por ejemplo cuando llega por Apple Pay y por SMS. Dos compras iguales a horas distintas son dos compras: no las unas.
9. Retiro en cajero: MOVER desde la cuenta hacia la cuenta de efectivo (si existe en el contexto; si no, destino null).
10. GASTO/INGRESO para lo demás. Elige la categoría que mejor encaje por el comercio o el concepto (Rappi → comida, Uber → transporte, Smart Fit → deportes…). comercio = nombre corto y limpio del comercio o la persona (sin "S.A.S", sin códigos).
11. confianza entre 0 y 1: baja si dudas de la cuenta o del tipo. explicacion: una frase corta en español.
Nunca inventes refs que no estén en el contexto.`;

const TOOL = {
  name: "registrar",
  description: "Registra la decisión sobre el aviso.",
  input_schema: {
    type: "object",
    properties: {
      accion: { type: "string", enum: ["ignorar", "gasto", "ingreso", "mover", "pagar_deuda", "pago_fijo", "unir"] },
      monto: { type: ["number", "null"] },
      cuenta: { type: ["string", "null"], description: "ref de la cuenta (c1…) de donde sale la plata, o a la que entra si es ingreso" },
      destino: { type: ["string", "null"], description: "ref de la cuenta destino para mover o pagar_deuda" },
      categoria: { type: ["string", "null"], description: "ref de categoría (k1…) para gasto, ingreso o pago_fijo" },
      comercio: { type: ["string", "null"] },
      pago_fijo: { type: ["string", "null"], description: "ref del pago fijo (f1…)" },
      cuota: { type: ["string", "null"], description: "ref del plan a cuotas (p1…)" },
      unir_con: { type: ["string", "null"], description: "ref de un movimiento reciente (m1…)" },
      resultado_union: { type: ["string", "null"], description: "mover, pagar_deuda o duplicado (solo si accion = unir)" },
      confianza: { type: "number" },
      explicacion: { type: "string" },
    },
    required: ["accion", "monto", "cuenta", "destino", "categoria", "comercio", "pago_fijo", "cuota", "unir_con", "resultado_union", "confianza", "explicacion"],
  },
};

/** Arma el contexto (con refs cortas en vez de ids) y le pregunta al modelo. */
export async function askAgent(
  db: SupabaseClient,
  userId: string,
  input: { text: string; app: string | null; kind: string; when: Date },
  base: { accounts: Account[]; categories: Category[]; fullName: string | null },
): Promise<AgentResult | null> {
  if (!aiAvailable()) return null;

  const from = new Date(input.when.getTime() - 3 * 3_600_000).toISOString();
  const to = new Date(input.when.getTime() + 30 * 60_000).toISOString();
  const [{ data: planRows }, { data: billRows }, { data: payRows }, { data: recentRows }] = await Promise.all([
    db.from("installment_plans").select("*").eq("user_id", userId).eq("status", "active"),
    db.from("recurring_bills").select("*").eq("user_id", userId).eq("is_active", true),
    db.from("bill_payments").select("*").eq("user_id", userId).gte("period", billPeriodsSince()),
    db
      .from("transactions")
      .select("id, type, amount, account_id, to_account_id, merchant, raw, source, occurred_at")
      .eq("user_id", userId)
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: false })
      .limit(20),
  ]);

  const accounts = base.accounts;
  const plans = ((planRows ?? []) as InstallmentPlan[]).map((p) => ({ ...p, installment_amount: Number(p.installment_amount) }));
  const bills = billStatuses(
    ((billRows ?? []) as RecurringBill[]).map((b) => ({ ...b, amount: Number(b.amount) })),
    ((payRows ?? []) as BillPayment[]).map((p) => ({ ...p, amount: Number(p.amount) })),
  ).filter((b) => !b.paid && b.inDays <= 40);
  const recent = (recentRows ?? []) as { id: string; type: string; amount: number; account_id: string; to_account_id: string | null; merchant: string | null; raw: string | null; source: string; occurred_at: string }[];

  // Refs cortas: menos tokens y nada de ids reales en el texto
  const accRef = new Map(accounts.map((a, i) => [`c${i + 1}`, a]));
  const accOf = new Map(accounts.map((a, i) => [a.id, `c${i + 1}`]));
  const catRef = new Map(base.categories.map((c, i) => [`k${i + 1}`, c]));
  const billRef = new Map(bills.map((b, i) => [`f${i + 1}`, b]));
  const planRef = new Map(plans.map((p, i) => [`p${i + 1}`, p]));
  const txRef = new Map(recent.map((r, i) => [`m${i + 1}`, r]));
  const hora = (d: string | Date) =>
    new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));

  const ctx = [
    `Usuario: ${base.fullName ?? "(sin nombre)"}`,
    `Hora del aviso: ${hora(input.when)}`,
    "",
    "Cuentas:",
    ...[...accRef].map(([r, a]) => {
      const inst = a.institution_id ? ` · ${a.institution_id}` : "";
      const l4 = a.last4 ? ` · *${a.last4}` : "";
      const wallet = a.wallet_names?.length ? ` · Wallet: ${a.wallet_names.join(", ")}` : "";
      return `${r}: ${a.name} (${TYPE_ES[a.type] ?? a.type}${inst}${l4}${wallet})${isDebt(a.type) ? " [deuda]" : ""}`;
    }),
    "",
    "Categorías:",
    [...catRef].map(([r, c]) => `${r}=${c.name}${c.kind === "income" ? " (ingreso)" : ""}`).join(", "),
    "",
    "Pagos fijos pendientes:",
    ...(bills.length
      ? [...billRef].map(([r, b]) => `${r}: ${b.name} · ${b.amount_varies ? "monto variable, aprox. " : ""}$${b.amount} · vence ${hora(b.dueDate).slice(0, 5)}`)
      : ["(ninguno)"]),
    "",
    "Compras a cuotas activas:",
    ...(plans.length
      ? [...planRef].map(([r, p]) => `${r}: ${p.description} en ${accOf.get(p.account_id) ?? "?"} · cuota $${p.installment_amount} · ${p.installments_paid}/${p.installments_total}`)
      : ["(ninguna)"]),
    "",
    "Movimientos recientes (últimas 3 horas):",
    ...(recent.length
      ? [...txRef].map(
          ([r, m]) =>
            `${r}: ${hora(m.occurred_at)} · ${m.type} · $${Number(m.amount)} · ${accOf.get(m.account_id) ?? "?"}${m.to_account_id ? ` → ${accOf.get(m.to_account_id) ?? "?"}` : ""} · ${m.merchant ?? ""} · ${m.source}${m.raw ? ` · "${m.raw.replace(/\s+/g, " ").slice(0, 140)}"` : ""}`,
        )
      : ["(ninguno)"]),
  ].join("\n");

  const user = `${ctx}\n\nAVISO NUEVO (${input.kind}${input.app ? `, app: ${input.app}` : ""}):\n"""${input.text.slice(0, 1500)}"""`;

  const d = (await callModel(user)) as AgentDecision | null;
  if (!d || typeof d !== "object") return null;

  // ───── Validación: el servidor no le cree a ciegas ─────
  const amount = typeof d.monto === "number" && d.monto > 0 ? Math.round(d.monto * 100) / 100 : null;
  if (d.accion !== "ignorar" && d.accion !== "unir") {
    if (!amount || !amountInText(amount, input.text)) return null;
  }
  const account = d.cuenta ? accRef.get(d.cuenta) : undefined;
  const target = d.destino ? accRef.get(d.destino) : undefined;
  if (d.cuenta && !account) return null;
  if (d.destino && !target) return null;
  if (account && target && account.id === target.id) return null;
  if (d.accion === "pagar_deuda" && target && !isDebt(target.type)) return null;
  const cat = d.categoria ? catRef.get(d.categoria) : undefined;
  const bill = d.pago_fijo ? billRef.get(d.pago_fijo) : undefined;
  if (d.accion === "pago_fijo" && !bill) return null;
  const plan = d.cuota ? planRef.get(d.cuota) : undefined;
  const merge = d.unir_con ? txRef.get(d.unir_con) : undefined;
  if (d.resultado_union && !["mover", "pagar_deuda", "duplicado"].includes(d.resultado_union)) d.resultado_union = null;
  if (d.accion === "unir" && (!merge || !d.resultado_union)) return null;
  if (d.accion === "unir" && d.resultado_union !== "duplicado" && amount && Math.abs(Number(merge!.amount) - amount) > 1) return null;

  return {
    action: d.accion,
    amount,
    account,
    target,
    categoryId: cat?.id ?? null,
    merchant: d.comercio?.trim().slice(0, 80) || null,
    bill: bill ? { id: bill.id, period: bill.period, name: bill.name, category_id: bill.category_id } : undefined,
    planId: plan && (!target || plan.account_id === target.id) ? plan.id : null,
    mergeWith: merge ? { id: merge.id, account_id: merge.account_id, type: merge.type, amount: Number(merge.amount) } : undefined,
    mergeAs: d.resultado_union ?? null,
    confidence: Math.max(0, Math.min(1, Number(d.confianza) || 0)),
    note: String(d.explicacion ?? "").slice(0, 200),
  };
}

/** ¿El monto aparece en el texto? (con cualquier formato: 70000, 70.000, 70,000.00, 70.000,00) */
export function amountInText(amount: number, text: string) {
  const nums = text.match(/\d[\d.,]*/g) ?? [];
  return nums.some((n) => {
    const s = n.replace(/[.,]$/, "");
    const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
    let v: number;
    if (last !== -1 && s.length - last - 1 <= 2) v = Number(s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1));
    else v = Number(s.replace(/[.,]/g, ""));
    return Math.abs(v - amount) < 0.5;
  });
}

/** Llama al modelo y devuelve los argumentos de la herramienta "registrar" (o null si algo falla). */
async function callModel(user: string): Promise<unknown | null> {
  const start = Date.now();
  for (const p of PROVIDERS) {
    for (const model of p.models) {
      if (Date.now() - start > TOTAL_BUDGET_MS) return null;
      const res = await post(
        `${p.url}/chat/completions`,
        { authorization: `Bearer ${p.key}`, ...(p.name === "OpenRouter" ? { "x-title": "Pila" } : {}) },
        {
          model,
          temperature: 0,
          max_tokens: 700,
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: user },
          ],
          tools: [{ type: "function", function: { name: TOOL.name, description: TOOL.description, parameters: TOOL.input_schema } }],
          // "required" = debe usar la herramienta (hay una sola); lo entienden todos los proveedores de la lista.
          tool_choice: "required",
        },
        `${p.name}/${model}`,
      );
      if (res === "retry" || !res) continue;
      const call = (res as { choices?: { message?: { tool_calls?: { function?: { arguments?: string } }[] } }[] }).choices?.[0]?.message
        ?.tool_calls?.[0]?.function?.arguments;
      try {
        if (call) return JSON.parse(call);
      } catch {
        /* respuesta mal formada: probar el siguiente */
      }
    }
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await post("https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01" }, {
    model: ANTHROPIC_MODEL,
    max_tokens: 500,
    system: SYSTEM,
    tools: [TOOL],
    tool_choice: { type: "tool", name: TOOL.name },
    messages: [{ role: "user", content: user }],
  });
  if (!res || res === "retry") return null;
  return (res as { content?: { type: string; input?: unknown }[] }).content?.find((c) => c.type === "tool_use")?.input ?? null;
}

/** POST con tiempo límite. "retry" = límite de uso alcanzado (429) o modelo no disponible. */
async function post(url: string, headers: Record<string, string>, body: unknown, label = url): Promise<unknown | "retry" | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status === 404 || res.status === 503) {
      console.error("[agente]", label, res.status, "→ probando el siguiente");
      return "retry";
    }
    if (!res.ok) {
      console.error("[agente]", label, res.status, (await res.text()).slice(0, 300));
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error("[agente]", label, e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
