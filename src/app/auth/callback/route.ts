import { NextResponse } from "next/server";
import { LANG_COOKIE, isLang } from "@/i18n";
import { createClient } from "@/lib/supabase/server";

// Supabase redirige aquí después de Google / Apple / enlace mágico.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/inicio";
  // Evita redirecciones abiertas: solo rutas internas
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/inicio";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const res = NextResponse.redirect(`${origin}${next}`);
      // Recupera el idioma guardado en el perfil (útil al entrar desde otro dispositivo)
      if (data?.user) {
        const { data: profile } = await supabase.from("profiles").select("locale").eq("id", data.user.id).maybeSingle();
        if (isLang(profile?.locale)) {
          res.cookies.set(LANG_COOKIE, profile.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
        }
      }
      return res;
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
