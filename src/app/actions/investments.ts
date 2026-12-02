"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { money, str, type ActionState } from "@/lib/form";

/**
 * Actualiza cuánto vale hoy una inversión (lo que dice la app del banco).
 * Solo cambia el saldo: la diferencia con lo aportado es la ganancia.
 * No crea ingresos, así no infla "libre para gastar" con plata que sigue invertida.
 */
export async function updateInvestValue(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { t } = await getT();
  const id = str(fd, "id");
  const value = money(fd, "value");
  if (!id || value === null) return { error: t.tx.errors.amount };
  const { error } = await supabase.from("accounts").update({ balance: value }).eq("id", id).eq("type", "investment");
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: t.common.saved };
}

/** Meta de inversión del mes (0 = sin meta). */
export async function setInvestGoal(fd: FormData) {
  const { supabase, user } = await requireUser();
  const amount = money(fd, "amount") ?? 0;
  await supabase.from("profiles").update({ invest_goal: amount }).eq("id", user.id);
  revalidatePath("/", "layout");
}
