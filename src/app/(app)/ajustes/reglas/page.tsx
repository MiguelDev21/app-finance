import { Trash2 } from "lucide-react";
import { deleteRule } from "@/app/actions/settings";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import { TX_TYPE_LABEL, isDebt, type ParseRule } from "@/lib/types";
import { RuleForm, TestMessage } from "./rules-client";

export const metadata = { title: "Reglas de lectura" };

export default async function Reglas() {
  const { supabase, institutions, accounts } = await loadCore();
  const { data } = await supabase.from("parse_rules").select("*").order("priority");
  const rules = (data ?? []) as ParseRule[];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reglas de lectura"
        subtitle="Pila trae un lector genérico. Si tu banco usa un formato que no entiende, crea una regla."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Probar un mensaje" subtitle="Pega un SMS o notificación real (tapa los números de cuenta)." />
          <TestMessage />
        </Card>
        <Card>
          <CardHeader title="Nueva regla" subtitle="Expresión regular con grupos (?<amount>…) y opcional (?<merchant>…)" />
          <RuleForm
            institutions={institutions.map((i) => ({ id: i.id, name: i.name }))}
            accounts={accounts.filter((a) => !isDebt(a.type) || a.type === "credit_card").map((a) => ({ id: a.id, name: a.name }))}
          />
        </Card>
      </div>

      <Card>
        <CardHeader title="Tus reglas" subtitle="Se prueban en orden de prioridad antes del lector genérico" />
        {rules.length === 0 ? (
          <p className="text-sm text-muted">Aún no tienes reglas propias.</p>
        ) : (
          <ul className="divide-y divide-border">
            {rules.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {r.name} <Badge>{TX_TYPE_LABEL[r.tx_type]}</Badge>
                    {r.institution_id && <Badge tone="brand">{institutions.find((i) => i.id === r.institution_id)?.name}</Badge>}
                  </p>
                  <code className="mt-1 block truncate text-xs text-muted">{r.pattern}</code>
                </div>
                <form action={deleteRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="rounded-full p-2 text-muted hover:text-expense" aria-label="Eliminar regla">
                    <Trash2 className="size-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
