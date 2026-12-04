import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getT } from "@/i18n/server";
import { getUser } from "@/lib/supabase/server";
import type { Institution } from "@/lib/types";
import { OnboardingForm } from "./onboarding-form";
import { LEGAL } from "@/lib/legal";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.onboarding.title };
}

export default async function Bienvenida() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: institutions }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("institutions").select("*").order("sort"),
  ]);
  if (profile && "accepted_terms_version" in profile && profile.accepted_terms_version !== LEGAL.version) redirect("/aceptar?next=/bienvenida");
  if (profile?.onboarded) redirect("/inicio");
  const { t } = await getT();

  return (
    <main className="pt-safe mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <Logo />
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">{t.onboarding.heading}</h1>
      <p className="mt-2 text-muted">
        {t.onboarding.intro}
      </p>
      <OnboardingForm defaultName={profile?.full_name ?? ""} institutions={(institutions ?? []) as Institution[]} />
    </main>
  );
}
