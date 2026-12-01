import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getUser } from "@/lib/supabase/server";
import type { Institution } from "@/lib/types";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Bienvenida" };

export default async function Bienvenida() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: institutions }] = await Promise.all([
    supabase.from("profiles").select("full_name, onboarded").eq("id", user.id).single(),
    supabase.from("institutions").select("*").order("sort"),
  ]);
  if (profile?.onboarded) redirect("/inicio");

  return (
    <main className="pt-safe mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <Logo />
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Armemos tu Pila</h1>
      <p className="mt-2 text-muted">
        Tres pasos: tu salario, los bancos y billeteras que usas, y cuánto tienes hoy en cada una. Todo se puede cambiar después.
      </p>
      <OnboardingForm defaultName={profile?.full_name ?? ""} institutions={(institutions ?? []) as Institution[]} />
    </main>
  );
}
