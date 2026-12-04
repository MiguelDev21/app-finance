import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { getT } from "@/i18n/server";
import { LoginButtons } from "./login-buttons";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.login.title };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; eliminada?: string }>;
}) {
  const { next, error, eliminada } = await searchParams;
  const { t } = await getT();
  return (
    <main className="pt-safe flex min-h-dvh flex-col lg:flex-row">
      {/* Panel de marca */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-hero px-6 pb-10 pt-12 text-hero-text lg:w-1/2 lg:px-14 lg:py-14">
        <Logo tone="light" />
        <div className="mt-14 max-w-md lg:mt-0">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">{t.brand.tagline}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight lg:text-5xl">
            {t.login.heading}
          </h1>
          <p className="mt-4 text-hero-text/70">
            {t.login.pitch}
          </p>
        </div>
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-16 flex items-end gap-5 opacity-90">
          <div className="h-32 w-16 rounded-full bg-brand/40" />
          <div className="h-52 w-16 rounded-full bg-brand/70" />
          <div className="h-72 w-16 rounded-full bg-brand" />
        </div>
      </section>

      {/* Acceso */}
      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold tracking-tight">{t.login.enter}</h2>
          <p className="mt-1 text-sm text-muted">{t.login.private}</p>
          {eliminada && (
            <p className="mt-4 rounded-xl border border-income/30 bg-income/10 px-3 py-2 text-sm text-income">{t.login.deleted}</p>
          )}
          {error && (
            <p className="mt-4 rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-sm text-expense">
              {t.login.failed}
            </p>
          )}
          <LoginButtons next={next} appleEnabled={process.env.NEXT_PUBLIC_ENABLE_APPLE === "true"} />
          <p className="mt-6 text-xs leading-relaxed text-muted">
            {t.login.legal}{" "}
            <Link href="/terminos" className="font-semibold underline">
              {t.login.terms}
            </Link>{" "}
            {t.login.and}{" "}
            <Link href="/privacidad" className="font-semibold underline">
              {t.login.privacy}
            </Link>
            .
          </p>
          <p className="mt-4 text-xs text-muted">
            {t.login.footer}
          </p>
        </div>
      </section>
    </main>
  );
}
