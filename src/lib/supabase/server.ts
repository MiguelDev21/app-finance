import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/** Cliente con la sesión del usuario (respeta RLS). Server Components, Actions y Route Handlers. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    supabaseUrl(),
    supabaseAnonKey(),
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Llamado desde un Server Component: el middleware refresca la sesión.
          }
        },
      },
    },
  );
}

/**
 * Cliente con service role: IGNORA RLS. Úsalo SOLO en la API de atajos,
 * después de validar el token y SIEMPRE filtrando por user_id.
 */
export function createAdminClient() {
  return createSupabaseClient(
    supabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/**
 * Usuario actual o null. Usa getUser() (valida contra Supabase), no getSession().
 * Con cache(): en una misma carga de página se consulta UNA sola vez aunque
 * el layout, la página y los cargadores de datos lo pidan varias veces.
 */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
});
