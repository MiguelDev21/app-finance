"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LANG_COOKIE, isLang } from "@/i18n";
import { getUser } from "@/lib/supabase/server";

/** Cambia el idioma de toda la app: cookie (inmediato) + perfil (para otros dispositivos). */
export async function setLanguage(fd: FormData) {
  const lang = fd.get("lang");
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const { supabase, user } = await getUser();
  if (user) await supabase.from("profiles").update({ locale: lang }).eq("id", user.id);
  revalidatePath("/", "layout");
}
