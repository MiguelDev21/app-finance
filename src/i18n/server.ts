import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, getDict, isLang, type Lang } from "./index";

/** Idioma actual (cookie). Por defecto español. */
export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(c) ? c : "es";
}

/** Diccionario del idioma actual para Server Components y Server Actions. */
export async function getT() {
  const lang = await getLang();
  return { t: getDict(lang), lang };
}
