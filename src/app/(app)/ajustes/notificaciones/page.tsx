import { BackLink } from "@/components/shell/nav-stack";
import { ChevronLeft } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { notifyPrefs, pushConfigured } from "@/lib/push";
import { NotifyPrefsForm, PushSetup } from "./push-setup";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.push.title };
}

export default async function Notificaciones() {
  const [{ supabase, user }, { t }] = await Promise.all([requireUser(), getT()]);
  const prefs = await notifyPrefs(supabase, user.id);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <BackLink href="/ajustes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <ChevronLeft className="size-4" /> {t.settings.title}
      </BackLink>
      <PageHeader title={t.push.title} subtitle={t.push.sub} />
      <Card>
        <PushSetup publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} serverReady={pushConfigured()} />
      </Card>
      <Card>
        <CardHeader title={t.push.prefs} />
        <NotifyPrefsForm prefs={prefs} />
      </Card>
    </div>
  );
}
