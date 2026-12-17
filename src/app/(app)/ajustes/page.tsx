import Link from "next/link";
import { Bell, ChevronRight, CreditCard, LayoutGrid, LogOut, MessageSquareText, Smartphone } from "lucide-react";
import { setInstitutionPriority } from "@/app/actions/accounts";
import { InstitutionBadge } from "@/components/icon";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { getT } from "@/i18n/server";
import { loadCore, loadWalletCards } from "@/lib/data";
import { LanguageSwitch } from "./language-switch";
import { ProfileForm } from "./profile-form";
import { TusDatos } from "./tus-datos";
import { AiToggle } from "./ai-toggle";
import { TipsToggle } from "./tips-toggle";
import { aiAvailable } from "@/lib/ai/agent";
import { formatDateTime } from "@/lib/dates";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.settings.title };
}

export default async function Ajustes() {
  const [{ profile, user, institutions, myInstitutions }, cards, { t, lang }] = await Promise.all([
    loadCore(),
    loadWalletCards(),
    getT(),
  ]);
  const s = t.settings;
  const mine = new Map(myInstitutions.map((m) => [m.institution_id, m.priority]));
  const unlinked = cards.filter((c) => !c.account_id).length;

  return (
    <div className="space-y-5">
      <PageHeader title={s.title} subtitle={user.email ?? undefined} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={s.profile} />
          <ProfileForm profile={profile} />
        </Card>

        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title={s.language} subtitle={s.languageSub} />
            <LanguageSwitch current={lang} />
          </Card>
          <Card>
            <CardHeader title={s.appearance} subtitle={s.appearanceSub} />
            <ThemeToggle />
          </Card>
          <Card className="p-2">
            <NavRow href="/ajustes/atajos" Icon={Smartphone} title={s.shortcuts} text={s.shortcutsSub} />
            <NavRow href="/ajustes/notificaciones" Icon={Bell} title={s.notifications} text={s.notificationsSub} />
            <NavRow
              href="/ajustes/tarjetas"
              Icon={CreditCard}
              title={s.walletCards}
              text={unlinked > 0 ? t.walletCards.pending(unlinked) : s.walletCardsSub}
              highlight={unlinked > 0}
            />
            <NavRow href="/ajustes/widget" Icon={LayoutGrid} title={s.widget} text={s.widgetSub} />
            <NavRow href="/ajustes/reglas" Icon={MessageSquareText} title={s.rules} text={s.rulesSub} />
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title={s.institutions} subtitle={s.institutionsSub} />
        <ul className="divide-y divide-border">
          {institutions.map((i) => {
            const prio = mine.get(i.id);
            return (
              <li key={i.id} className="flex min-w-0 flex-wrap items-center gap-3 py-3">
                <InstitutionBadge name={i.name} color={i.color} size="sm" />
                <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                <form action={setInstitutionPriority} className="flex items-center gap-2">
                  <input type="hidden" name="institution_id" value={i.id} />
                  <Select name="priority" defaultValue={prio ?? ""} className="h-10 w-36 text-sm">
                    <option value="">{t.priority.notUsed}</option>
                    <option value="principal">{t.priority.principal}</option>
                    <option value="secundario">{t.priority.secundario}</option>
                    <option value="poco_uso">{t.priority.poco_uso}</option>
                  </Select>
                  <Button type="submit" size="sm" variant="outline">
                    OK
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-2">
        <AiToggle initial={(profile as { ai_enabled?: boolean }).ai_enabled !== false} available={aiAvailable()} />
        <TipsToggle initial={(profile as { notify_tips?: boolean }).notify_tips !== false} />
      </Card>

      <Card>
        <CardHeader title={s.data.title} subtitle={s.data.sub} />
        <TusDatos
          aceptado={profile.accepted_terms_at ? formatDateTime(profile.accepted_terms_at, lang) : null}
        />
      </Card>

      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost" className="w-full text-expense">
          <LogOut className="size-4" /> {s.signOut}
        </Button>
      </form>
    </div>
  );
}

function NavRow({
  href,
  Icon,
  title,
  text,
  highlight,
}: {
  href: string;
  Icon: typeof Smartphone;
  title: string;
  text: string;
  highlight?: boolean;
}) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl p-3 transition active:scale-[0.98] active:bg-surface-2 hover:bg-surface-2">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className={`block text-sm ${highlight ? "font-semibold text-brand-text" : "text-muted"}`}>{text}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
