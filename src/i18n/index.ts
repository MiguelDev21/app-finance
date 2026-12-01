import { en } from "./en";
import { es, type Dict } from "./es";

export type Lang = "es" | "en";
export const LANGS: { value: Lang; label: string; flag: string }[] = [
  { value: "es", label: "Español", flag: "🇨🇴" },
  { value: "en", label: "English", flag: "🇺🇸" },
];
export const LANG_COOKIE = "pila_lang";

const dicts: Record<Lang, Dict> = { es, en };

export const isLang = (v: unknown): v is Lang => v === "es" || v === "en";
export const getDict = (lang: Lang): Dict => dicts[lang] ?? es;

/** Nombre visible de una categoría: traduce las que vienen por defecto. */
export const catName = (name: string | null | undefined, t: Dict) => (name ? (t.categories[name] ?? name) : t.common.noCategory);

export type { Dict };
