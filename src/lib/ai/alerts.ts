import type { AgentAlert } from "@/components/agent/agent-card";

type Up = { label: string; amountText: string; inDays: number; inDaysText: string; kind?: string };

/** Lo que el agente vigila: pagos que se vencen en los próximos días y pendientes por revisar. */
export function agentAlerts(upcoming: Up[], pending: number): AgentAlert[] {
  const alerts: AgentAlert[] = upcoming
    .filter((u) => u.inDays <= 5)
    .map((u) => ({
      text: `${u.label}${u.amountText ? ` · ${u.amountText}` : ""} · ${u.inDaysText}`,
      tone: u.inDays <= 1 ? "urgent" : "soon",
      href: u.kind === "bill" ? "/deudas#fijos" : "/deudas",
    }));
  if (pending > 0) alerts.push({ text: `${pending} por revisar en Pendientes`, tone: "info", href: "/pendientes" });
  return alerts;
}
