import { Logo } from "@/components/brand/logo";
import { LoginButtons } from "./login-buttons";

export const metadata = { title: "Entrar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="pt-safe flex min-h-dvh flex-col lg:flex-row">
      {/* Panel de marca */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-hero px-6 pb-10 pt-12 text-hero-text lg:w-1/2 lg:px-14 lg:py-14">
        <Logo tone="light" />
        <div className="mt-14 max-w-md lg:mt-0">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Ponte pila con tu plata</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight lg:text-5xl">
            Tu salario, tus tarjetas y tus deudas, en un solo lugar.
          </h1>
          <p className="mt-4 text-hero-text/70">
            Registra solo lo que pagas con Apple Pay, lee los avisos de tu banco y te dice cuánto te queda antes del próximo pago.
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
          <h2 className="text-2xl font-bold tracking-tight">Entrar a Pila</h2>
          <p className="mt-1 text-sm text-muted">Cada persona tiene su propia cuenta y sus datos solo los ve ella.</p>
          {error && (
            <p className="mt-4 rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-sm text-expense">
              No pudimos iniciar sesión. Intenta de nuevo.
            </p>
          )}
          <LoginButtons next={next} appleEnabled={process.env.NEXT_PUBLIC_ENABLE_APPLE === "true"} />
          <p className="mt-8 text-xs text-muted">
            Usamos Supabase Auth: no guardamos contraseñas y tus datos están protegidos por políticas a nivel de fila.
          </p>
        </div>
      </section>
    </main>
  );
}
