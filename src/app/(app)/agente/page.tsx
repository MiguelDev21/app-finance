import { Sparkles } from "lucide-react";
import { AgentCard } from "@/components/agent/agent-card";
import { agentAlerts } from "@/lib/ai/alerts";
import { getT } from "@/i18n/server";
import { aiAvailable } from "@/lib/ai/llm";
import { todayCO, type AgentMessage } from "@/lib/ai/assistant";
import { loadCore, pendingCount } from "@/lib/data";
import { buildSummary } from "@/lib/summary";
import { AgentChat } from "./agent-chat";

// La respuesta de la IA puede tardar unos segundos (y probar varios proveedores).
export const maxDuration = 60;

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.agent.title };
}

export default async function Agente({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ supabase, user, profile }, { t }, { q }] = await Promise.all([loadCore(), getT(), searchParams]);
  const aiOn = (profile as { ai_enabled?: boolean }).ai_enabled !== false && aiAvailable();
  const [{ data: rows }, { data: tipRow }, summary, pending] = await Promise.all([
    supabase.from("agent_messages").select("id, role, kind, content, created_at").order("created_at", { ascending: false }).limit(60),
    supabase.from("agent_messages").select("content").eq("kind", "tip").eq("day", todayCO()).maybeSingle(),
    buildSummary(supabase, user.id),
    pendingCount(),
  ]);
  // El consejo de hoy va en la tarjeta de arriba; en la conversación quedan el chat y los avisos.
  const msgs = ((rows ?? []) as AgentMessage[]).reverse().filter((m) => !(m.kind === "tip" && tipRow && m.content === tipRow.content));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-brand-ink">
          <Sparkles className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t.agent.title}</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <span className={aiOn ? "size-2 rounded-full bg-income" : "size-2 rounded-full bg-muted"} />
            {aiOn ? t.agent.online : t.agent.offline}
          </p>
        </div>
      </header>

      <AgentCard initialTip={(tipRow?.content as string) ?? null} alerts={agentAlerts(summary.upcomingList, pending)} aiOn={aiOn} inChat />

      <AgentChat initial={msgs} firstName={profile.full_name?.split(" ")[0] ?? ""} aiOn={aiOn} autoAsk={q} />
    </div>
  );
}
