"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";
import { money, str } from "@/lib/form";

export async function setBudget(fd: FormData) {
  const { supabase, user } = await requireUser();
  const category_id = str(fd, "category_id");
  if (!category_id) return;
  const amount = money(fd, "amount");
  if (!amount) {
    await supabase.from("budgets").delete().eq("category_id", category_id);
  } else {
    await supabase.from("budgets").upsert({ user_id: user.id, category_id, amount }, { onConflict: "user_id,category_id" });
  }
  revalidatePath("/", "layout");
}
