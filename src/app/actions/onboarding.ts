"use server";

import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/data";
import { int, money, str } from "@/lib/form";
import type { AccountType, Priority } from "@/lib/types";

const TYPE_BY_KIND: Record<string, AccountType> = {
  wallet: "wallet",
  bank: "savings",
  bnpl: "bnpl",
  cash: "cash",
  lender: "loan",
  other: "savings",
};

export async function completeOnboarding(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { lang } = await getT();
  const cashName = lang === "en" ? "Cash" : "Efectivo";
  const debitSuffix = lang === "en" ? " debit" : " débito";

  const payMode = str(formData, "pay_mode") ?? "monthly";
  const payDays =
    payMode === "biweekly"
      ? [int(formData, "pay_day_1", 1, 31) ?? 15, int(formData, "pay_day_2", 1, 31) ?? 30]
      : [int(formData, "pay_day", 1, 31) ?? 30];

  const { data: institutions } = await supabase.from("institutions").select("id, name, kind, color");
  const chosen = (institutions ?? []).filter((i) => formData.get(`inst_${i.id}`) === "on");

  if (chosen.length) {
    await supabase.from("user_institutions").upsert(
      chosen.map((i) => ({
        user_id: user.id,
        institution_id: i.id,
        priority: (str(formData, `prio_${i.id}`) ?? "principal") as Priority,
      })),
    );

    // Crea una cuenta por entidad con su saldo inicial.
    // Las tarjetas de crédito se agregan después en Deudas (pueden ser varias por banco).
    const { data: created } = await supabase
      .from("accounts")
      .insert(
        chosen.map((i) => {
          const type = TYPE_BY_KIND[i.kind] ?? "savings";
          return {
            user_id: user.id,
            institution_id: i.id,
            name: type === "bnpl" ? i.name : i.kind === "cash" ? cashName : `${i.name}${i.id === "falabella" ? debitSuffix : ""}`,
            type,
            balance: money(formData, `bal_${i.id}`) ?? 0,
            credit_limit: type === "bnpl" ? money(formData, `limit_${i.id}`) : null,
            color: i.color,
          };
        }),
      )
      .select("id, institution_id");

    const principal = chosen.find((i) => str(formData, `prio_${i.id}`) === "principal" && i.kind !== "bnpl");
    const defaultAcc = created?.find((c) => c.institution_id === principal?.id);
    if (defaultAcc) {
      await supabase.from("profiles").update({ default_account_id: defaultAcc.id }).eq("id", user.id);
    }
  }

  await supabase
    .from("profiles")
    .update({
      full_name: str(formData, "full_name"),
      monthly_income: money(formData, "monthly_income") ?? 0,
      pay_days: payDays,
      onboarded: true,
    })
    .eq("id", user.id);
  // Aparte: si la migración 0003 aún no se ejecutó, esto falla sin afectar lo demás.
  await supabase.from("profiles").update({ locale: lang }).eq("id", user.id);

  redirect("/inicio");
}
