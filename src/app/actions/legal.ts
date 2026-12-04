"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data";
import { str, type ActionState } from "@/lib/form";
import { LEGAL } from "@/lib/legal";
import { createAdminClient } from "@/lib/supabase/server";

/** Registra la autorización (fecha + versión) y sigue a la app. */
export async function acceptTerms(_: ActionState, fd: FormData): Promise<ActionState> {
  if (fd.get("acepto") !== "on") return { error: "Para usar Pila necesitas aceptar la política y los términos." };
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("profiles")
    .update({ accepted_terms_at: new Date().toISOString(), accepted_terms_version: LEGAL.version })
    .eq("id", user.id);
  if (error) return { error: error.message };
  const next = str(fd, "next");
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/inicio");
}

/**
 * Elimina la cuenta y TODOS sus datos. Las tablas tienen `on delete cascade`
 * hacia auth.users, así que borrar el usuario borra cuentas, movimientos, deudas, etc.
 */
export async function deleteAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  if ((str(fd, "confirmacion") ?? "").trim().toUpperCase() !== "ELIMINAR") {
    return { error: "Escribe ELIMINAR para confirmar." };
  }
  const { supabase, user } = await requireUser();
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: `No se pudo eliminar la cuenta: ${error.message}` };
  await supabase.auth.signOut().catch(() => {});
  redirect("/login?eliminada=1");
}
