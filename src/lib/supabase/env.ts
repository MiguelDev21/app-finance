// Lee y limpia las variables de Supabase.
// Evita errores comunes al copiar la URL: "/rest/v1", "/auth/v1" o "/" al final.

export function supabaseUrl() {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  if (!raw) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL (ver docs/SETUP.md)");
  return raw.replace(/\/(rest|auth)\/v1\/?.*$/, "").replace(/\/+$/, "");
}

export function supabaseAnonKey() {
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!key) throw new Error("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY (ver docs/SETUP.md)");
  return key;
}
