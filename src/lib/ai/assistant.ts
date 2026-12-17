import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aiAvailable, llmText } from "@/lib/ai/llm";
import { buildSummary } from "@/lib/summary";
import { monthRange } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { isDebt } from "@/lib/types";

/**
 * El agente de Pila como compañero: arma una foto de tus finanzas con los datos de la app
 * y la usa para el consejo del día y para conversar contigo.
 * Si no hay llave de IA (o el usuario la apagó), el consejo sale de reglas y el chat lo avisa.
 */

export type AgentMessage = {
  id: string;
  role: "user" | "agent";
  kind: "chat" | "tip" | "alert";
  content: string;
  created_at: string;
};

/** Páginas a las que el agente puede mandarte con un botón. */
export const AGENT_LINKS: Record<string, string> = {
  "/inicio": "Inicio",
  "/movimientos": "Movimientos",
  "/movimientos/nuevo": "Registrar un movimiento",
  "/presupuestos": "Presupuestos",
  "/deudas": "Deudas y tarjetas",
  "/deudas#fijos": "Pagos fijos",
  "/cuentas": "Cuentas",
  "/pendientes": "Pendientes por revisar",
  "/inversiones": "Inversiones",
  "/ajustes": "Ajustes",
};

/** Día de hoy en Colombia (AAAA-MM-DD). */
export const todayCO = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

const CHAT_PER_DAY = 40;

/** Todo lo que el agente sabe de tus finanzas, en texto corto. */
export async function financeContext(db: SupabaseClient, userId: string) {
  const s = await buildSummary(db, userId);
  const { start } = monthRange();
  const prevStart = new Date(start);
  prevStart.setUTCMonth(prevStart.getUTCMonth() - 1);
  const dayOfMonth = new Date(Date.now() - 5 * 3_600_000).getUTCDate();
  const prevSameDay = new Date(prevStart.getTime() + dayOfMonth * 86_400_000);

  const [{ data: profile }, { data: accRows }, { data: budRows }, { data: catRows }, { data: monthTx }, { data: prevTx }, { count: pending }] =
    await Promise.all([
      db.from("profiles").select("full_name, monthly_income, ai_enabled").eq("id", userId).maybeSingle(),
      db.from("accounts").select("name, type, balance, credit_limit").eq("user_id", userId).eq("is_archived", false),
      db.from("budgets").select("category_id, amount").eq("user_id", userId),
      db.from("categories").select("id, name").eq("user_id", userId),
      db
        .from("transactions")
        .select("amount, category_id, merchant")
        .eq("user_id", userId)
        .eq("type", "expense")
        .gte("occurred_at", start.toISOString()),
      db
        .from("transactions")
        .select("amount")
        .eq("user_id", userId)
        .eq("type", "expense")
        .gte("occurred_at", prevStart.toISOString())
        .lt("occurred_at", prevSameDay.toISOString()),
      db.from("inbox_items").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "pending"),
    ]);

  const catName = new Map(((catRows ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  const spentBy = new Map<string, number>();
  const merchants = new Map<string, number>();
  for (const t of (monthTx ?? []) as { amount: number; category_id: string | null; merchant: string | null }[]) {
    const k = t.category_id ?? "sin";
    spentBy.set(k, (spentBy.get(k) ?? 0) + Number(t.amount));
    if (t.merchant) merchants.set(t.merchant, (merchants.get(t.merchant) ?? 0) + Number(t.amount));
  }
  const prevSpent = ((prevTx ?? []) as { amount: number }[]).reduce((a, t) => a + Number(t.amount), 0);
  const monthSpent = [...spentBy.values()].reduce((a, b) => a + b, 0);

  const budgets = ((budRows ?? []) as { category_id: string; amount: number }[]).map((b) => {
    const used = spentBy.get(b.category_id) ?? 0;
    return { name: catName.get(b.category_id) ?? "?", amount: Number(b.amount), used, pct: Math.round((used / Number(b.amount || 1)) * 100) };
  });
  const accounts = (accRows ?? []) as { name: string; type: string; balance: number; credit_limit: number | null }[];
  const debts = accounts.filter((a) => isDebt(a.type as never) && Number(a.balance) > 0);
  const topMerchants = [...merchants.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  const lines = [
    `Hoy: ${todayCO()} (día ${dayOfMonth} del mes, quedan ${s.daysLeft} días).`,
    `Ingreso mensual esperado: ${formatCOP(Number(profile?.monthly_income ?? 0))}. Ingresos registrados este mes: ${s.incomeText}.`,
    `Gastado este mes: ${s.spentText}. A esta misma altura del mes pasado: ${formatCOP(prevSpent)}.`,
    `Libre para gastar lo que queda del mes: ${s.freeText} (≈ ${formatCOP(s.perDay)} por día). Usado: ${s.usedPct}% del mes.`,
    `Últimos 7 días: ${s.weekTotalText} (${s.week.map((w) => formatCOP(w.value)).join(", ")}).`,
    `Tienes en cuentas: ${s.assetsText}. Debes en total: ${s.debtText}. Patrimonio: ${s.netWorthText}.`,
    `Cuentas: ${accounts.filter((a) => !isDebt(a.type as never)).map((a) => `${a.name} ${formatCOP(Number(a.balance))}`).join("; ") || "ninguna"}.`,
    `Deudas: ${
      debts
        .map((a) => `${a.name} debe ${formatCOP(Number(a.balance))}${a.credit_limit ? ` de cupo ${formatCOP(Number(a.credit_limit))}` : ""}`)
        .join("; ") || "ninguna"
    }.`,
    `Próximos pagos: ${
      s.upcomingList.map((u) => `${u.label} ${u.amountText} (${u.inDays < 0 ? "vencido" : u.inDays === 0 ? "hoy" : `en ${u.inDays} días`})`).join("; ") ||
      "ninguno pronto"
    }.`,
    `En qué se va el gasto del mes: ${
      [...spentBy.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => `${k === "sin" ? "sin categoría" : catName.get(k)} ${formatCOP(v)} (${Math.round((v / (monthSpent || 1)) * 100)}%)`)
        .join("; ") || "nada aún"
    }.`,
    `Comercios donde más gastó: ${topMerchants.map(([m, v]) => `${m} ${formatCOP(v)}`).join("; ") || "—"}.`,
    `Presupuestos: ${budgets.map((b) => `${b.name} ${formatCOP(b.used)} de ${formatCOP(b.amount)} (${b.pct}%)`).join("; ") || "no tiene"}.`,
    `Últimos movimientos: ${s.recent.map((r) => `${r.label} ${r.amountText}`).join("; ") || "—"}.`,
    `Movimientos pendientes por revisar: ${pending ?? 0}.`,
  ];

  return {
    text: lines.join("\n"),
    firstName: (profile?.full_name as string | null)?.split(" ")[0] ?? "",
    aiOn: profile?.ai_enabled !== false && aiAvailable(),
    s,
    budgets,
    prevSpent,
    monthSpent,
    pending: pending ?? 0,
  };
}

type Ctx = Awaited<ReturnType<typeof financeContext>>;

const PERSONA = `Eres "Pila", el agente financiero personal dentro de la app Pila, para personas en Colombia.
Hablas en español colombiano, cercano y claro (tuteas), como un amigo que sabe de plata. Nada de sermones.
Solo usas los datos que te dan; si algo no está en los datos, lo dices y no inventas cifras.
Los montos son en pesos colombianos, con el formato $1.234.567.
No das asesoría de inversión específica (qué acción o cripto comprar); para eso recomiendas un asesor.
Si sugieres ir a una parte de la app, usa un enlace markdown con estas rutas exactas: ${Object.entries(AGENT_LINKS)
  .map(([p, n]) => `[${n}](${p})`)
  .join(", ")}.`;

const TIP_SYSTEM = `${PERSONA}
Tu tarea: escribir el CONSEJO DEL DÍA para esta persona, con base en sus datos de hoy.
- Máximo 3 frases cortas (unas 45 palabras). Empieza con un emoji.
- Que sea concreto y útil HOY: un pago que se acerca, un presupuesto que se está pasando, un gasto que se disparó,
  cuánto puede gastar por día, una buena racha para felicitar, o una deuda que conviene atacar primero.
- Incluye al menos una cifra real de los datos.
- Si hay un pago vencido o para hoy/mañana, ese es el consejo.
- Puedes terminar con un enlace a la parte de la app donde actuar.
- Sin saludo, sin despedida, sin títulos.`;

const CHAT_SYSTEM = `${PERSONA}
Conversas con la persona dentro de la app. Respondes corto (máximo unas 120 palabras salvo que pida un plan),
con listas cortas si ayudan y negritas para las cifras clave. Puedes hacer cuentas con sus datos
(por ejemplo cuánto ahorrar por semana, en cuánto tiempo paga una deuda, cuánto puede gastar hoy).
Si te pide registrar o pagar algo, explícale y dale el enlace para hacerlo en la app (tú no registras movimientos).`;

/** Consejo hecho con reglas, para cuando no hay IA. */
export function ruleTip(c: Ctx): string {
  const s = c.s;
  const urgent = s.upcomingList.find((u) => u.inDays <= 1);
  if (urgent)
    return `⏰ ${urgent.label}${urgent.amountText ? ` por ${urgent.amountText}` : ""} ${
      urgent.inDays < 0 ? "está vencido" : urgent.inDays === 0 ? "vence hoy" : "vence mañana"
    }. Págalo y regístralo para que no te cobren intereses. [Ver pagos](/deudas#fijos)`;
  const over = c.budgets.filter((b) => b.pct >= 90).sort((a, b) => b.pct - a.pct)[0];
  if (over)
    return `🚦 Llevas ${formatCOP(over.used)} en ${over.name}, el ${over.pct}% de lo que te propusiste. Frena un poco ahí lo que queda del mes. [Ver presupuestos](/presupuestos)`;
  if (c.prevSpent > 0 && c.monthSpent > c.prevSpent * 1.2)
    return `📈 Vas ${formatCOP(c.monthSpent - c.prevSpent)} por encima de lo que llevabas el mes pasado a esta altura. Tu tope sano hoy: ${formatCOP(s.perDay)} por día.`;
  if (c.pending > 0) return `📥 Tienes ${c.pending} movimiento(s) automáticos por revisar. Revisarlos mantiene tus cuentas al día. [Revisar](/pendientes)`;
  if (s.free > 0) return `💡 Te quedan ${s.freeText} libres este mes: unos ${formatCOP(s.perDay)} por día durante ${s.daysLeft} días. Si gastas menos hoy, ese colchón crece.`;
  return `💡 Este mes ya comprometiste todo lo que entra. Revisa qué gasto puedes aplazar y prioriza tus pagos fijos. [Ver deudas](/deudas)`;
}

/** Devuelve el consejo de hoy; si no existe, lo crea (con IA si se puede). */
export async function ensureDailyTip(db: SupabaseClient, userId: string, ctx?: Ctx): Promise<{ content: string; created: boolean } | null> {
  const day = todayCO();
  const { data: existing, error: readError } = await db
    .from("agent_messages")
    .select("content")
    .eq("user_id", userId)
    .eq("kind", "tip")
    .eq("day", day)
    .maybeSingle();
  // Sin la migración 0014 no hay dónde guardarlo: no gastar la IA generando un consejo cada vez.
  if (readError) return null;
  if (existing) return { content: existing.content as string, created: false };

  const c = ctx ?? (await financeContext(db, userId));
  let content: string | null = null;
  if (c.aiOn) {
    content = await llmText(TIP_SYSTEM, [{ role: "user", content: `Datos de ${c.firstName || "la persona"}:\n${c.text}` }], 400, 0.6);
  }
  content = (content ?? ruleTip(c)).slice(0, 1200);
  const { error } = await db.from("agent_messages").insert({ user_id: userId, role: "agent", kind: "tip", content, day });
  if (error) {
    // Otro proceso lo creó al mismo tiempo (índice único): usar ese.
    const { data } = await db.from("agent_messages").select("content").eq("user_id", userId).eq("kind", "tip").eq("day", day).maybeSingle();
    return data ? { content: data.content as string, created: false } : null;
  }
  return { content, created: true };
}

/** Responde una pregunta en el chat y guarda ambos mensajes. */
export async function agentReply(db: SupabaseClient, userId: string, question: string): Promise<{ ok: true; reply: AgentMessage } | { ok: false; error: string }> {
  const q = question.trim().slice(0, 1000);
  if (!q) return { ok: false, error: "Escribe tu pregunta." };

  const { count } = await db
    .from("agent_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .eq("day", todayCO());
  if ((count ?? 0) >= CHAT_PER_DAY) return { ok: false, error: "Por hoy llegaste al límite de preguntas. Mañana seguimos 🙌" };

  const c = await financeContext(db, userId);
  if (!c.aiOn) return { ok: false, error: "El asistente con IA está apagado o no está configurado. Actívalo en Ajustes." };

  const { data: hist } = await db
    .from("agent_messages")
    .select("role, content")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);
  const history = ((hist ?? []) as { role: string; content: string }[])
    .reverse()
    .map((m) => ({ role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant", content: m.content }));

  await db.from("agent_messages").insert({ user_id: userId, role: "user", kind: "chat", content: q });
  const answer = await llmText(
    `${CHAT_SYSTEM}\n\nDatos actuales de ${c.firstName || "la persona"} (de la app, al momento de esta pregunta):\n${c.text}`,
    [...history, { role: "user", content: q }],
    900,
    0.4,
  );
  const content = (answer ?? "Ahora mismo no pude pensar la respuesta (los servicios de IA están ocupados). Intenta en un ratico 🙏").slice(0, 4000);
  const { data } = await db.from("agent_messages").insert({ user_id: userId, role: "agent", kind: "chat", content }).select("id, role, kind, content, created_at").single();
  return { ok: true, reply: (data as AgentMessage) ?? { id: crypto.randomUUID(), role: "agent", kind: "chat", content, created_at: new Date().toISOString() } };
}
