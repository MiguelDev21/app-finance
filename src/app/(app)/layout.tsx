import { Suspense } from "react";
import { redirect } from "next/navigation";
import { NavProgress } from "@/components/shell/nav-progress";
import { BottomNav, MobileTop, Sidebar } from "@/components/shell/nav";
import { NavStackTracker } from "@/components/shell/nav-stack";
import { LiveRefresh } from "@/components/shell/live-refresh";
import { PushKeeper } from "@/components/shell/push-keeper";
import { getUser } from "@/lib/supabase/server";
import { pendingCount } from "@/lib/data";
import { LEGAL } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  // Autorización de datos (Ley 1581): se pide antes de usar la app y otra vez si cambia la política.
  if (profile && "accepted_terms_version" in profile && profile.accepted_terms_version !== LEGAL.version) redirect("/aceptar");
  if (!profile?.onboarded) redirect("/bienvenida");
  const pending = await pendingCount();

  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={null}>
        <NavProgress />
        <NavStackTracker />
      </Suspense>
      <Sidebar name={profile.full_name ?? user.email ?? ""} pending={pending} />
      <div className="min-w-0 flex-1">
        <MobileTop pending={pending} />
        <main className="pb-safe mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-10 lg:pt-10">{children}</main>
      </div>
      <BottomNav />
      <LiveRefresh userId={user.id} />
      <PushKeeper publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
    </div>
  );
}
