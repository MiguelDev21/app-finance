import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

const PUBLIC_PATHS = ["/privacidad", "/terminos", "/login", "/auth", "/api/v1", "/api/cron", "/sw.js", "/manifest.webmanifest", "/icon", "/apple-icon", "/brand", "/splash", "/abrir"];
// Rutas que no necesitan sesión ni consultar Supabase: responden al instante.
const INSTANT = ["/privacidad", "/terminos", "/abrir", "/splash", "/sw.js", "/manifest.webmanifest", "/icon", "/apple-icon", "/brand"];

export async function middleware(request: NextRequest) {
  const p = request.nextUrl.pathname;
  if (p === "/" || INSTANT.some((x) => p === x || p.startsWith(`${x}/`) || p.startsWith(`${x}?`))) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    supabaseUrl(),
    supabaseAnonKey(),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refresca la sesión. No poner lógica entre createServerClient y getUser.
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(p));

  if (!data.user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (data.user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/inicio";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
