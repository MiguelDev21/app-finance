import { BackLink } from "@/components/shell/nav-stack";
import { ChevronLeft } from "lucide-react";
import { Trash2 } from "lucide-react";
import { deleteRule } from "@/app/actions/settings";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/card";
import { loadCore } from "@/lib/data";
import { isDebt, type ParseRule } from "@/lib/types";
import { getT } from "@/i18n/server";
import { RuleForm, TestMessage } from "./rules-client";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.rules.title };
}

export default async function Reglas() {
  const [{ supabase, institutions, accounts }, { t }] = await Promise.all([loadCore(), getT()]);
  const r_ = t.rules;
  const { data } = await supabase.from("parse_rules").select("*").order("priority");
  const rules = (data ?? []) as ParseRule[];

  return (
    <div className="space-y-5">
      <BackLink href="/ajustes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <ChevronLeft className="size-4" /> {t.settings.title}
      </BackLink>
      <PageHeader
        title={r_.title}
        subtitle={r_.subtitle}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={r_.test} subtitle={r_.testSub} />
          <TestMessage />
        </Card>
        <Card>
          <CardHeader title={r_.newRule} subtitle={r_.newRuleSub} />
          <RuleForm
            institutions={institutions.map((i) => ({ id: i.id, name: i.name }))}
            accounts={accounts.filter((a) => !isDebt(a.type) || a.type === "credit_card").map((a) => ({ id: a.id, name: a.name }))}
          />
        </Card>
      </div>

      <Card>
        <CardHeader title={r_.yours} subtitle={r_.yoursSub} />
        {rules.length === 0 ? (
          <p className="text-sm text-muted">{r_.none}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rules.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {r.name} <Badge>{t.txType[r.tx_type]}</Badge>
                    {r.institution_id && <Badge tone="brand">{institutions.find((i) => i.id === r.institution_id)?.name}</Badge>}
                  </p>
                  <code className="mt-1 block truncate text-xs text-muted">{r.pattern}</code>
                </div>
                <form action={deleteRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="rounded-full p-2 text-muted hover:text-expense" aria-label={r_.deleteAria}>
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
