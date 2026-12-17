import "server-only";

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

export function aiAvailable() {
  return !!(PROVIDERS.length || process.env.ANTHROPIC_API_KEY);
}

/** Nombre del proveedor para mostrarlo en Ajustes. */
export function aiProvider() {
  const names = PROVIDERS.map((p) => p.name);
  if (process.env.ANTHROPIC_API_KEY) names.push("Anthropic");
  return names.length ? names.join(" → ") : null;
}

type Msg = { role: "system" | "user" | "assistant"; content: string };
type Tool = { name: string; description: string; input_schema: Record<string, unknown> };

/** Pide al modelo que use una herramienta y devuelve sus argumentos (o null). */
export async function llmTool(system: string, user: string, tool: Tool): Promise<unknown | null> {
  const start = Date.now();
  for (const p of PROVIDERS) {
    for (const model of p.models) {
      if (Date.now() - start > TOTAL_BUDGET_MS) return null;
      const res = await post(
        `${p.url}/chat/completions`,
        headersFor(p),
        {
          model,
          temperature: 0,
          max_tokens: 700,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          tools: [{ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.input_schema } }],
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
    system,
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    messages: [{ role: "user", content: user }],
  });
  if (!res || res === "retry") return null;
  return (res as { content?: { type: string; input?: unknown }[] }).content?.find((c) => c.type === "tool_use")?.input ?? null;
}

/** Respuesta de texto libre (chat y consejos). Devuelve null si ningún proveedor responde. */
export async function llmText(system: string, messages: Msg[], maxTokens = 600, temperature = 0.5): Promise<string | null> {
  const start = Date.now();
  const clean = (t: string | undefined | null) =>
    t
      ? t
          .replace(/<think>[\s\S]*?<\/think>/g, "") // algunos modelos "piensan en voz alta"
          .trim() || null
      : null;
  for (const p of PROVIDERS) {
    for (const model of p.models) {
      if (Date.now() - start > TOTAL_BUDGET_MS) return null;
      const res = await post(
        `${p.url}/chat/completions`,
        headersFor(p),
        {
          model,
          temperature,
          max_tokens: maxTokens,
          // gpt-oss razona antes de responder: que lo haga poco, para que conteste rápido.
          ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
          messages: [{ role: "system", content: system }, ...messages],
        },
        `${p.name}/${model}`,
      );
      if (res === "retry" || !res) continue;
      const text = clean((res as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content);
      if (text) return text;
    }
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await post("https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01" }, {
    model: ANTHROPIC_MODEL,
    max_tokens: maxTokens,
    system,
    messages: messages.filter((m) => m.role !== "system"),
  });
  if (!res || res === "retry") return null;
  return clean((res as { content?: { type: string; text?: string }[] }).content?.find((c) => c.type === "text")?.text);
}

function headersFor(p: Provider): Record<string, string> {
  return { authorization: `Bearer ${p.key}`, ...(p.name === "OpenRouter" ? { "x-title": "Pila" } : {}) };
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
