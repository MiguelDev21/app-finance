import { Download, KeyRound } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Rich } from "@/i18n/rich";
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
  // Enlaces de iCloud de los atajos ya armados (ver docs/ATAJOS.md). Solo se muestran los configurados.
  type ReadyKey = keyof typeof sc.ready;
  const pairs: [ReadyKey, string | undefined][] = [
    ["wallet", process.env.NEXT_PUBLIC_SHORTCUT_WALLET_URL],
    ["siri", process.env.NEXT_PUBLIC_SHORTCUT_SIRI_URL],
    ["sms", process.env.NEXT_PUBLIC_SHORTCUT_SMS_URL],
    ["flush", process.env.NEXT_PUBLIC_SHORTCUT_FLUSH_URL],
  ];
  const ready = pairs.filter((p): p is [ReadyKey, string] => !!p[1]);
  const tokenField = { k: "token", how: x.sameToken };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={sc.heading} subtitle={sc.subtitle} />

      {ready.length > 0 && (
        <Card className="space-y-3 border-brand">
          <CardHeader title={sc.readyTitle} subtitle={sc.readySub} />
          <ul className="space-y-2">
            {ready.map(([key, url]) => (
              <li key={key} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{sc.ready[key].name}</p>
                  <p className="text-sm text-muted">{sc.ready[key].desc}</p>
                </div>
                <a href={url} className={buttonClass("brand", "sm", "shrink-0")}>
                  <Download className="size-4" /> {sc.install}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-muted">
            <Rich text={sc.readyAutomationNote} />
          </p>
        </Card>
      )}

      <AtajosWizard endpoint={endpoint} />

      <section className="space-y-3 pt-2">
        <ExtraGuide
          title={t.inbox.offlineTitle}
          badge={t.inbox.offlineBadge}
          intro={t.inbox.offlineIntro}
          steps={t.inbox.offlineSteps}
          fields={[tokenField, { k: "batch", how: t.inbox.offlineTip }]}
          fieldsAt={5}
        />
        <ExtraGuide
          title={t.inbox.flushTitle}
          badge={t.inbox.offlineBadge}
          intro={t.inbox.flushIntro}
          steps={t.inbox.flushSteps}
          fields={[]}
        />
      </section>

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
            { k: "text", how: x.siri.text },
          ]}
          fieldsAt={2}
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
