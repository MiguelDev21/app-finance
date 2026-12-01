import "server-only";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { monthRange } from "@/lib/dates";
import type {
  Account,
  Budget,
  Category,
  Institution,
  InstallmentPlan,
  Profile,
  Transaction,
} from "@/lib/types";

/** Sesión obligatoria: devuelve cliente con RLS + usuario o redirige a /login. */
export async function requireUser() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function loadCore() {
  const { supabase, user } = await requireUser();
  const [profile, accounts, categories, institutions, myInstitutions] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("accounts").select("*").eq("is_archived", false).order("created_at"),
    supabase.from("categories").select("*").order("sort"),
    supabase.from("institutions").select("*").order("sort"),
    supabase.from("user_institutions").select("institution_id, priority"),
  ]);
  return {
    supabase,
    user,
    profile: profile.data as Profile,
    accounts: (accounts.data ?? []).map(numAccount),
    categories: (categories.data ?? []) as Category[],
    institutions: (institutions.data ?? []) as Institution[],
    myInstitutions: (myInstitutions.data ?? []) as { institution_id: string; priority: string }[],
  };
}

export async function loadMonth(date = new Date()) {
  const { supabase } = await requireUser();
  const { start, end } = monthRange(date);
  const { data } = await supabase
    .from("transactions")
    .select("*")
    .gte("occurred_at", start.toISOString())
    .lt("occurred_at", end.toISOString())
    .order("occurred_at", { ascending: false });
  return (data ?? []).map(numTx);
}

export async function loadPlans() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("installment_plans").select("*").order("first_due_date");
  return (data ?? []).map((p) => ({
    ...p,
    principal: Number(p.principal),
    installment_amount: Number(p.installment_amount),
    interest_rate: p.interest_rate === null ? null : Number(p.interest_rate),
  })) as InstallmentPlan[];
}

export async function loadBudgets() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("budgets").select("*");
  return (data ?? []).map((b) => ({ ...b, amount: Number(b.amount) })) as Budget[];
}

// Postgres numeric llega como string: normalizamos a number.
export function numAccount(a: Record<string, unknown>): Account {
  return {
    ...(a as unknown as Account),
    balance: Number(a.balance ?? 0),
    credit_limit: a.credit_limit === null ? null : Number(a.credit_limit),
    interest_rate: a.interest_rate === null ? null : Number(a.interest_rate),
  };
}

export function numTx(t: Record<string, unknown>): Transaction {
  return { ...(t as unknown as Transaction), amount: Number(t.amount) };
}

export interface WalletCard {
  id: string;
  wallet_name: string;
  account_id: string | null;
  tx_count: number;
  last_seen_at: string;
}

/** Tarjetas detectadas desde Apple Pay (vacío si la migración 0003 aún no está). */
export async function loadWalletCards() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("wallet_cards").select("*").order("last_seen_at", { ascending: false });
  return (data ?? []) as WalletCard[];
}
