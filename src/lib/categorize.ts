import type { Category } from "@/lib/types";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Busca la categoría cuyas palabras clave aparecen en el comercio/descripción.
 *  • Se compara por palabra, no por pedazos: "bar" no cae en "barbería", "ara" no cae en "para".
 *  • Palabras de 5 letras o más también aceptan plurales y variantes que empiezan igual
 *    ("medicamento" → "medicamentos", "almuerzo" → "almuerzos").
 *  • Si varias coinciden, gana la palabra clave más larga (la más específica).
 */
export function guessCategory(text: string | null | undefined, categories: Category[], kind: "expense" | "income" = "expense") {
  if (!text) return null;
  const t = ` ${norm(text)} `;
  let best: { id: string; len: number } | null = null;
  for (const c of categories) {
    if (c.kind !== kind) continue;
    for (const k of c.keywords ?? []) {
      const kw = norm(k).trim();
      if (!kw) continue;
      const re =
        kw.length <= 4
          ? new RegExp(`(^|[^a-z0-9])${esc(kw)}($|[^a-z0-9])`)
          : new RegExp(`(^|[^a-z0-9])${esc(kw)}`);
      if (re.test(t) && (!best || kw.length > best.len)) best = { id: c.id, len: kw.length };
    }
  }
  return best?.id ?? null;
}
