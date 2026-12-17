import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { LEGAL } from "@/lib/legal";
import { getUser } from "@/lib/supabase/server";
import { AceptarForm } from "./aceptar-form";

export const metadata: Metadata = { title: "Antes de empezar" };
export const dynamic = "force-dynamic";

export default async function Aceptar({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (profile?.accepted_terms_version === LEGAL.version) redirect("/inicio");
  const { next } = await searchParams;
  const nueva = !!profile?.accepted_terms_version; // ya había aceptado una versión anterior

  return (
    <main className="pt-safe mx-auto max-w-xl px-5 pb-16 pt-8 sm:px-6">
      <Logo />
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">
        {nueva ? "Actualizamos la política" : "Antes de empezar"}
      </h1>
      <p className="mt-2 text-muted">
        {nueva
          ? "Cambiamos la política de privacidad o los términos. Revísalos y acéptalos para seguir usando Pila."
          : "Tu información financiera es tuya. Esto es lo que hace Pila con ella:"}
      </p>

      <ul className="mt-6 space-y-3 text-[15px]">
        {[
          ["🔒", "No pide claves de tus bancos ni datos de tus tarjetas, y no se conecta a tus cuentas."],
          ["📲", "Solo recibe el texto de los avisos que tú decides enviar desde tus atajos, para registrar tus movimientos."],
          ["🙅", "No vende ni comparte tus datos para publicidad."],
          ["✨", "Un asistente con IA (Groq y otros proveedores de respaldo) clasifica los avisos de tus bancos y tu agente te da consejos con tus datos. No es asesoría financiera profesional. Lo puedes apagar en Ajustes."],
          ["🗑️", "Puedes descargar tus datos o eliminar tu cuenta cuando quieras, desde Ajustes."],
          ["☁️", "Tus datos se guardan con proveedores como Supabase y Vercel, que pueden tener servidores fuera de Colombia."],
        ].map(([icono, texto]) => (
          <li key={texto} className="flex gap-3 rounded-2xl border border-border bg-surface p-4">
            <span aria-hidden className="text-lg">
              {icono}
            </span>
            <span>{texto}</span>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm text-muted">
        Lee la <Link href="/privacidad" className="font-semibold text-brand-text underline" target="_blank">Política de privacidad y tratamiento de datos</Link> y los{" "}
        <Link href="/terminos" className="font-semibold text-brand-text underline" target="_blank">Términos y condiciones</Link>.
      </p>

      <AceptarForm next={next ?? ""} />
      <form action="/auth/signout" method="post" className="mt-3">
        <button type="submit" className="w-full py-2 text-sm font-semibold text-muted hover:text-text">
          No acepto, salir
        </button>
      </form>
    </main>
  );
}
