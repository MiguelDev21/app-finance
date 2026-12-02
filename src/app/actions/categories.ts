"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { money, str, type ActionState } from "@/lib/form";
import { CATEGORY_COLORS, CUSTOM_ICONS } from "@/lib/category-style";
import type { Category } from "@/lib/types";

type Created = { ok: true; category: Category } | { ok: false; error: string };

async function insertCategory(fd: FormData): Promise<Created> {
  const { supabase, user } = await requireUser();
  const { t } = await getT();
  const name = str(fd, "name")?.slice(0, 40);
  if (!name) return { ok: false, error: t.cats.errors.name };
  const kind = str(fd, "kind") === "income" ? "income" : "expense";
  const iconRaw = str(fd, "icon");
  const colorRaw = str(fd, "color");
  const icon = iconRaw && CUSTOM_ICONS.includes(iconRaw) ? iconRaw : "tag";
  const color = colorRaw && CATEGORY_COLORS.includes(colorRaw) ? colorRaw : CATEGORY_COLORS[0];
  // Palabras para que los pagos automáticos la reconozcan (separadas por coma)
  const keywords = (str(fd, "keywords") ?? "")
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);

  const { data, error } = await supabase
    .from("categories")
    .insert({ user_id: user.id, name, kind, icon, color, keywords, sort: 50 })
    .select("*")
    .single();
  if (error || !data) {
    return { ok: false, error: error?.code === "23505" ? t.cats.errors.exists : (error?.message ?? t.common.error) };
  }

  const limit = kind === "expense" ? money(fd, "amount") : null;
  if (limit) {
    await supabase.from("budgets").upsert({ user_id: user.id, category_id: data.id, amount: limit }, { onConflict: "user_id,category_id" });
  }
  revalidatePath("/", "layout");
  return { ok: true, category: data as Category };
}

/** Desde el formulario de movimiento: crea y devuelve la categoría para elegirla de una vez. */
export async function createCategoryQuick(fd: FormData): Promise<Created> {
  return insertCategory(fd);
}

/** Desde Presupuestos: crea la categoría (con su tope, si se puso). */
export async function createCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await insertCategory(fd);
  if (!r.ok) return { error: r.error };
  const { t } = await getT();
  return { ok: true, message: t.cats.created(r.category.name) };
}

/** Borra una categoría propia. Los movimientos quedan "sin categoría" (no se pierden). */
export async function deleteCategory(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("categories").delete().eq("id", id);
  revalidatePath("/", "layout");
}

/** Cambia las palabras clave de una categoría (separadas por coma). */
export async function updateCategoryKeywords(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (!id) return;
  const keywords = [
    ...new Set(
      (str(fd, "keywords") ?? "")
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 120);
  await supabase.from("categories").update({ keywords }).eq("id", id);
  revalidatePath("/presupuestos");
}
