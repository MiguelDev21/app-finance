"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data";
import { money, str, type ActionState } from "@/lib/form";
import type { TxType } from "@/lib/types";

const TYPES: TxType[] = ["expense", "income", "transfer", "debt_payment"];

function readTx(fd: FormData) {
  const type = str(fd, "type") as TxType;
  if (!TYPES.includes(type)) return { error: "Tipo de movimiento inválido" } as const;
  const amount = money(fd, "amount");
  if (!amount) return { error: "Escribe un monto mayor a cero" } as const;
  const account_id = str(fd, "account_id");
  if (!account_id) return { error: "Elige la cuenta" } as const;
  const needsDest = type === "transfer" || type === "debt_payment";
  const to_account_id = needsDest ? str(fd, "to_account_id") : null;
  if (needsDest && !to_account_id) return { error: "Elige la cuenta destino" } as const;
  if (needsDest && to_account_id === account_id) return { error: "Origen y destino deben ser distintos" } as const;
  const when = str(fd, "occurred_at");
  return {
    data: {
      type,
      amount,
      account_id,
      to_account_id,
      category_id: needsDest ? null : str(fd, "category_id"),
      installment_plan_id: type === "debt_payment" ? str(fd, "installment_plan_id") : null,
      description: str(fd, "description"),
      merchant: str(fd, "merchant"),
      // datetime-local viene sin zona: la interpretamos como hora de Colombia
      occurred_at: when ? new Date(`${when}:00-05:00`).toISOString() : new Date().toISOString(),
    },
  } as const;
}

export async function createTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const parsed = readTx(fd);
  if ("error" in parsed) return { error: parsed.error };
  const { error } = await supabase.from("transactions").insert({ ...parsed.data, user_id: user.id, source: "manual" });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(str(fd, "redirect_to") ?? "/movimientos");
}

export async function updateTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const parsed = readTx(fd);
  if (!id) return { error: "Falta el movimiento" };
  if ("error" in parsed) return { error: parsed.error };
  const { error } = await supabase
    .from("transactions")
    .update({ ...parsed.data, needs_review: false })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/movimientos");
}

export async function deleteTransaction(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("transactions").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/movimientos");
}

export async function markReviewed(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("transactions").update({ needs_review: false }).eq("id", id);
  revalidatePath("/", "layout");
}
