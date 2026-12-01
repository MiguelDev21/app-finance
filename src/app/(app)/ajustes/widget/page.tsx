import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { WidgetSetup } from "./widget-setup";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.widget.title };
}

export default async function WidgetPage() {
  const [, { t }] = await Promise.all([requireUser(), getT()]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-app.vercel.app").replace(/\/$/, "");
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/ajustes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <ChevronLeft className="size-4" /> {t.settings.title}
      </Link>
      <PageHeader title={t.widget.title} subtitle={t.widget.subtitle} />
      <WidgetSetup site={site} />
    </div>
  );
}
