import type { Category } from "@/lib/types";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Busca la categoría cuyas palabras clave aparecen en el comercio/descripción. */
export function guessCategory(text: string | null | undefined, categories: Category[], kind: "expense" | "income" = "expense") {
  if (!text) return null;
  const t = norm(text);
  let best: { id: string; len: number } | null = null;
  for (const c of categories) {
    if (c.kind !== kind) continue;
    for (const k of c.keywords ?? []) {
      const kw = norm(k);
      if (kw && t.includes(kw) && (!best || kw.length > best.len)) best = { id: c.id, len: kw.length };
    }
  }
  return best?.id ?? null;
}
