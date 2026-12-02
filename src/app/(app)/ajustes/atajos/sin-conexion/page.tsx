import { BackLink } from "@/components/shell/nav-stack";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { ShortcutGuide } from "../guides";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.shortcuts.hub.items.offline.title };
}

export default async function Guide() {
  const [, { t }] = await Promise.all([requireUser(), getT()]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-app.vercel.app").replace(/\/$/, "");
  const item = t.shortcuts.hub.items.offline;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <BackLink href="/ajustes/atajos" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <ChevronLeft className="size-4" /> {t.shortcuts.hub.back}
      </BackLink>
      <PageHeader title={item.title} subtitle={item.desc} />
      <ShortcutGuide kind="offline" endpoint={`${site}/api/v1/ingest`} />
    </div>
  );
}
