import { KeyRound } from "lucide-react";
import { revokeApiToken } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { AtajosWizard, ExtraGuide } from "./wizard";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.shortcuts.title };
}

export default async function Atajos() {
  const [{ supabase }, { t, lang }] = await Promise.all([requireUser(), getT()]);
  const { data: tokens } = await supabase
    .from("api_tokens")
    .select("id, name, prefix, last_used_at, created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

  const sc = t.shortcuts;
  const x = sc.extra;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-app.vercel.app").replace(/\/$/, "");
  const endpoint = `${site}/api/v1/ingest`;
  const installUrl = process.env.NEXT_PUBLIC_SHORTCUT_WALLET_URL || undefined;
  const tokenField = { k: "token", how: x.sameToken };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={sc.heading} subtitle={sc.subtitle} />

      <AtajosWizard endpoint={endpoint} installUrl={installUrl} />

      <section className="space-y-3 pt-4">
        <h2 className="text-lg font-bold">{x.title}</h2>
        <p className="text-sm text-muted">{x.sub}</p>

        <ExtraGuide
          title={x.sms.title}
          badge={x.sms.badge}
          intro={x.sms.intro}
          steps={x.sms.steps}
          fields={[
            tokenField,
            { k: "kind", how: x.word, value: "sms" },
            { k: "text", how: x.sms.text },
            { k: "sender", how: x.sms.sender },
          ]}
        />
        <ExtraGuide
          title={x.notif.title}
          badge={x.notif.badge}
          intro={x.notif.intro}
          steps={x.notif.steps}
          fields={[
            tokenField,
            { k: "kind", how: x.word, value: "notification" },
            { k: "title", how: x.notif.title2 },
            { k: "text", how: x.notif.body },
          ]}
        />
        <ExtraGuide
          title={x.siri.title}
          badge={x.siri.badge}
          intro={x.siri.intro}
          steps={x.siri.steps}
          fields={[
            tokenField,
            { k: "kind", how: x.word, value: "quick" },
            { k: "amount", how: x.siri.amount },
            { k: "description", how: x.siri.description },
          ]}
        />
      </section>

      {tokens && tokens.length > 0 && (
        <Card>
          <CardHeader title={sc.active} subtitle={sc.activeSub} />
          <ul className="divide-y divide-border">
            {tokens.map((tk) => (
              <li key={tk.id} className="flex min-w-0 items-center gap-3 py-3">
                <KeyRound className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{tk.name}</p>
                  <p className="truncate text-xs text-muted">
                    {tk.prefix}… · {tk.last_used_at ? sc.used(formatDateTime(tk.last_used_at, lang)) : sc.unused}
                  </p>
                </div>
                <form action={revokeApiToken} className="shrink-0">
                  <input type="hidden" name="id" value={tk.id} />
                  <Button size="sm" variant="ghost" className="text-expense">
                    {sc.revoke}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
