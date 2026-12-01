"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";
import { str } from "@/lib/form";

export async function discardInbox(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (id) await supabase.from("inbox_items").update({ status: "discarded" }).eq("id", id);
  revalidatePath("/", "layout");
}
