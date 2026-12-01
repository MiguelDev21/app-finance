import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { guessCategory } from "@/lib/categorize";
import { numAccount } from "@/lib/data";
import { formatCOP, parseAmount } from "@/lib/money";
import { parseMessage } from "@/lib/parsers";
import { getDict, isLang } from "@/i18n";
import { isDebt, type Account, type Category, type ParseRule, type TxSource, type TxType } from "@/lib/types";

export type IngestPayload =
  | { kind: "wallet"; amount: unknown; merchant?: string; card?: string; name?: string; date?: string }
  | { kind: "sms" | "notification"; text: string; sender?: string; title?: string; date?: string }
  | { kind: "quick"; amount: unknown; description?: string; account?: string; type?: "expense" | "income"; date?: string };

export interface IngestResult {
  ok: boolean;
  status: number;
  message: string; // texto corto que el atajo muestra como notificación
  id?: string;
  duplicate?: boolean;
}

const DEDUPE_MINUTES = 20;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/**
 * Registra un movimiento que llega desde Atajos.
 * Usa el cliente admin (sin RLS), así que TODA consulta filtra por userId.
 */
export async function ingest(db: SupabaseClient, userId: string, p: IngestPayload): Promise<IngestResult> {
  const [{ data: accRows }, { data: catRows }, { data: profile }, { data: ruleRows }] = await Promise.all([
    db.from("accounts").select("*").eq("user_id", userId).eq("is_archived", false),
    db.from("categories").select("*").eq("user_id", userId),
    db.from("profiles").select("default_account_id").eq("id", userId).single(),
    db.from("parse_rules").select("*").eq("user_id", userId).eq("is_active", true),
  ]);
  const accounts = (accRows ?? []).map(numAccount);
  // Idioma del usuario para el mensaje de la notificación (columna de la migración 0003; si no existe, español)
  const { data: loc } = await db.from("profiles").select("locale").eq("id", userId).maybeSingle();
  const t = getDict(isLang(loc?.locale) ? loc.locale : "es");
  const categories = (catRows ?? []) as Category[];
  const fallback = accounts.find((a) => a.id === profile?.default_account_id) ?? accounts.find((a) => !isDebt(a.type));
  if (!fallback) return { ok: false, status: 422, message: t.ingest.noAccount };

  let amount: number | null = null;
  let type: TxType = "expense";
  let merchant: string | null = null;
  let description: string | null = null;
  let account: Account | undefined;
  let source: TxSource;
  let raw: string | null = null;
  let confident = true;
  let walletCard: string | null = null;

  if (p.kind === "wallet") {
    source = "wallet";
    amount = parseAmount(p.amount);
    merchant = clean(p.merchant) ?? clean(p.name);
    walletCard = clean(p.card);
    account = matchWalletCard(accounts, p.card);
    if (!account) confident = false;
    raw = [p.card, p.merchant, p.name, String(p.amount ?? "")].filter(Boolean).join(" · ");
  } else if (p.kind === "quick") {
    source = "siri";
    amount = parseAmount(p.amount);
    type = p.type === "income" ? "income" : "expense";
    description = clean(p.description);
    merchant = description;
    account = p.account ? accounts.find((a) => norm(a.name).includes(norm(p.account!))) : undefined;
  } else {
    source = p.kind;
    raw = [p.title, p.text].filter(Boolean).join("\n");
    const parsed = parseMessage(`${p.sender ?? ""} ${raw}`, (ruleRows ?? []) as ParseRule[]);
    if (!parsed) return { ok: false, status: 422, message: t.ingest.noAmount };
    amount = parsed.amount;
    type = parsed.type;
    merchant = parsed.merchant;
    confident = parsed.confidence === "high";
    const rule = (ruleRows ?? []).find((r) => r.id === parsed.ruleId);
    account =
      accounts.find((a) => a.id === rule?.account_id) ??
      (parsed.last4 ? accounts.find((a) => a.last4 === parsed.last4) : undefined) ??
      pickByInstitution(accounts, parsed.institutionId, parsed.isCredit);
    if (!account) confident = false;
  }

  if (!amount) return { ok: false, status: 422, message: t.ingest.invalidAmount };
  account ??= fallback;
  const occurred_at = parseDate(p.date) ?? new Date();

  // Evita duplicados: el mismo pago puede llegar por Apple Pay Y por SMS del banco.
  if (source !== "siri") {
    const from = new Date(occurred_at.getTime() - DEDUPE_MINUTES * 60_000).toISOString();
    const to = new Date(occurred_at.getTime() + DEDUPE_MINUTES * 60_000).toISOString();
    const { data: dup } = await db
      .from("transactions")
      .select("id, source")
      .eq("user_id", userId)
      .eq("type", type)
      .eq("amount", amount)
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .neq("source", source)
      .in("source", ["wallet", "sms", "notification"])
      .limit(1);
    if (dup && dup.length) {
      return { ok: true, status: 200, duplicate: true, id: dup[0].id, message: t.ingest.duplicate(formatCOP(amount)) };
    }
  }

  const category_id = guessCategory(`${merchant ?? ""} ${description ?? ""} ${raw ?? ""}`, categories, type === "income" ? "income" : "expense");

  // Record<string, unknown> para poder agregar wallet_card sin que el tipado de Supabase lo rechace.
  const row: Record<string, unknown> = {
    user_id: userId,
    type,
    amount,
    account_id: account.id,
    category_id,
    merchant,
    description,
    occurred_at: occurred_at.toISOString(),
    source,
    raw,
    needs_review: !confident || !category_id,
  };
  // Con la migración 0003 guardamos también el nombre de la tarjeta de Wallet.
  const withCard: Record<string, unknown> = walletCard ? { ...row, wallet_card: walletCard } : row;
  let { data, error } = await db.from("transactions").insert(withCard).select("id").single();
  if (error && walletCard) {
    ({ data, error } = await db.from("transactions").insert(row).select("id").single());
  }
  if (walletCard) {
    // Aprende la tarjeta (si la tabla no existe todavía, se ignora)
    await db.rpc("touch_wallet_card", { p_user: userId, p_name: walletCard, p_account: account.id === fallback.id && !confident ? null : account.id });
  }

  if (error || !data) return { ok: false, status: 500, message: t.ingest.saveFailed };
  const label = type === "income" ? t.ingest.income : t.ingest.expense;
  return {
    ok: true,
    status: 201,
    id: data.id,
    message: `${label} ${formatCOP(amount)}${merchant ? ` · ${merchant}` : ""} · ${account.name}`,
  };
}

const clean = (s?: string | null) => (s && s.trim() ? s.trim().slice(0, 120) : null);

function matchWalletCard(accounts: Account[], card?: string) {
  if (!card) return undefined;
  const c = norm(card);
  return (
    accounts.find((a) => a.wallet_names?.some((w) => norm(w) === c)) ??
    accounts.find((a) => a.wallet_names?.some((w) => c.includes(norm(w)) || norm(w).includes(c))) ??
    accounts.find((a) => a.last4 && c.includes(a.last4)) ??
    accounts.find((a) => c.includes(norm(a.name)))
  );
}

function pickByInstitution(accounts: Account[], institutionId: string | null, isCredit: boolean) {
  if (!institutionId) return undefined;
  const mine = accounts.filter((a) => a.institution_id === institutionId);
  return (isCredit ? mine.find((a) => a.type === "credit_card") : mine.find((a) => !isDebt(a.type))) ?? mine[0];
}

function parseDate(s?: string) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) || Math.abs(Date.now() - d.getTime()) > 1000 * 60 * 60 * 24 * 40 ? null : d;
}
