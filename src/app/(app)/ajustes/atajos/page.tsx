import Link from "next/link";
import { Bell, ChevronRight, ReceiptText, CreditCard, Download, KeyRound, Mic, Smartphone, MessageSquare, WifiOff } from "lucide-react";
import { revokeApiToken } from "@/app/actions/settings";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { MyCodeCard } from "@/components/my-code";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.shortcuts.title };
}

type Item = { href: string; key: "wallet" | "siri" | "offline" | "sms" | "avisos" | "receipt" | "cards"; Icon: typeof Mic; source?: string; recommended?: boolean };

const ITEMS: Item[] = [
  { href: "/ajustes/atajos/apple-pay", key: "wallet", Icon: Smartphone, source: "wallet", recommended: true },
  { href: "/ajustes/atajos/siri", key: "siri", Icon: Mic, source: "siri" },
  { href: "/ajustes/atajos/sin-conexion", key: "offline", Icon: WifiOff },
  { href: "/ajustes/atajos/sms", key: "sms", Icon: MessageSquare, source: "sms" },
  { href: "/ajustes/atajos/avisos", key: "avisos", Icon: Bell, source: "notification" },
  { href: "/ajustes/atajos/comprobante", key: "receipt", Icon: ReceiptText },
  { href: "/ajustes/tarjetas", key: "cards", Icon: CreditCard },
];

export default async function Atajos() {
  const [{ supabase }, { t, lang }] = await Promise.all([requireUser(), getT()]);
  const sc = t.shortcuts;
  const h = sc.hub;

  // Último registro por tipo de atajo, para mostrar si ya funciona
  const sources = ["wallet", "siri", "sms", "notification"];
  const [{ data: tokens }, ...lasts] = await Promise.all([
    supabase.from("api_tokens").select("id, name, prefix, last_used_at, created_at").is("revoked_at", null).order("created_at", { ascending: false }),
    ...sources.map((src) =>
      supabase.from("transactions").select("created_at").eq("source", src).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ),
  ]);
  const lastBySource = Object.fromEntries(sources.map((src, i) => [src, (lasts[i]?.data as { created_at?: string } | null)?.created_at ?? null]));

  // Atajos publicados con enlace de iCloud (ver docs/ATAJOS.md)
  type ReadyKey = keyof typeof sc.ready;
  const pairs: [ReadyKey, string | undefined][] = [
    ["wallet", process.env.NEXT_PUBLIC_SHORTCUT_WALLET_URL],
    ["siri", process.env.NEXT_PUBLIC_SHORTCUT_SIRI_URL],
    ["sms", process.env.NEXT_PUBLIC_SHORTCUT_SMS_URL],
    ["notif", process.env.NEXT_PUBLIC_SHORTCUT_NOTIF_URL],
    ["receipt", process.env.NEXT_PUBLIC_SHORTCUT_RECEIPT_URL],
    ["flush", process.env.NEXT_PUBLIC_SHORTCUT_FLUSH_URL],
  ];
  const ready = pairs.filter((p): p is [ReadyKey, string] => !!p[1]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={sc.title} subtitle={h.intro} />

      <Card>
        <CardHeader title={sc.code.title} subtitle={sc.code.sub} />
        <MyCodeCard />
      </Card>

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

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-muted">{h.guides}</h2>
        <Card className="p-2">
          <ul className="divide-y divide-border">
            {ITEMS.map(({ href, key, Icon, source, recommended }) => {
              const last = source ? lastBySource[source] : null;
              return (
                <li key={key}>
                  <Link href={href} className="flex items-center gap-3 rounded-2xl p-3 transition active:scale-[0.98] active:bg-surface-2 hover:bg-surface-2">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-bold">
                        {h.items[key].title}
                        {recommended && <Badge tone="brand">{h.recommended}</Badge>}
                      </span>
                      <span className="block text-sm text-muted">{h.items[key].desc}</span>
                      {source && (
                        <span className={`mt-0.5 block text-xs font-semibold ${last ? "text-income" : "text-muted"}`}>
                          {last ? h.last(formatDateTime(last, lang)) : h.never}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      <Card>
        <CardHeader title={sc.active} subtitle={sc.activeSub} />
        {!tokens || tokens.length === 0 ? (
          <p className="text-sm text-muted">{h.codeSub}</p>
        ) : (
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
        )}
      </Card>
    </div>
  );
}
