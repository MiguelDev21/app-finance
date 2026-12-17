"use server";

import { agentReply, ensureDailyTip, type AgentMessage } from "@/lib/ai/assistant";
import { requireUser } from "@/lib/data";

/** Pregunta al agente en el chat. */
export async function askAgentChat(question: string): Promise<{ ok: true; reply: AgentMessage } | { ok: false; error: string }> {
  const { supabase, user } = await requireUser();
  try {
    return await agentReply(supabase, user.id, question);
  } catch (e) {
    console.error("[agente chat]", e);
    return { ok: false, error: "No pude responder ahora. Intenta de nuevo en un momento." };
  }
}

/** Consejo de hoy (lo crea si aún no existe). Se llama desde el navegador para no frenar la carga de la página. */
export async function todayTip(): Promise<string | null> {
  const { supabase, user } = await requireUser();
  try {
    return (await ensureDailyTip(supabase, user.id))?.content ?? null;
  } catch (e) {
    console.error("[agente consejo]", e);
    return null;
  }
}

/** Borra la conversación (los consejos y avisos se quedan). */
export async function clearAgentChat() {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("agent_messages").delete().eq("user_id", user.id).eq("kind", "chat");
  return { ok: !error };
}

/** Activa o apaga el consejo diario por notificación. */
export async function setTipsEnabled(on: boolean) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ notify_tips: on }).eq("id", user.id);
  return { ok: !error, error: error ? "Falta correr la migración 0014 en Supabase." : undefined };
}
