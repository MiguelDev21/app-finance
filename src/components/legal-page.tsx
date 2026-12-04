import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";

/** Marco común de las páginas legales (públicas, sin sesión). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="pt-safe mx-auto max-w-3xl px-5 pb-20 pt-8 sm:px-8">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Pila">
          <Logo />
        </Link>
        <Link href="/login" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
          <ChevronLeft className="size-4" /> Volver
        </Link>
      </div>
      <h1 className="mt-10 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Vigente desde el {updated}</p>
      <div className="legal mt-8 space-y-4 text-[15px] leading-relaxed text-text/90 [&_a]:font-semibold [&_a]:text-brand-text [&_a]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-text [&_h3]:mt-6 [&_h3]:font-bold [&_h3]:text-text [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_strong]:text-text">
        {children}
      </div>
      <p className="mt-12 text-xs text-muted">
        <Link href="/privacidad">Política de privacidad</Link> · <Link href="/terminos">Términos y condiciones</Link>
      </p>
    </main>
  );
}
