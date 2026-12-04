// Tipos de dominio (espejo de supabase/migrations/0001_init.sql)

export type AccountType =
  | "savings"
  | "checking"
  | "wallet"
  | "cash"
  | "credit_card"
  | "bnpl"
  | "loan"
  | "investment";

export type InvestKind = "cdt" | "cajita" | "fondo" | "acciones" | "cripto" | "pension" | "otro";
export const INVEST_KINDS: InvestKind[] = ["cajita", "cdt", "fondo", "acciones", "cripto", "pension", "otro"];

export type BillFrequency = "biweekly" | "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual";
export const BILL_FREQUENCIES: BillFrequency[] = ["monthly", "biweekly", "bimonthly", "quarterly", "semiannual", "annual"];
/** Meses entre un pago y el siguiente (la quincenal se maneja aparte: dos pagos por mes). */
export const FREQ_MONTHS: Record<Exclude<BillFrequency, "biweekly">, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

export type TxType = "expense" | "income" | "transfer" | "debt_payment";
export type TxSource = "manual" | "wallet" | "sms" | "notification" | "siri" | "import" | "auto";
export type Priority = "principal" | "secundario" | "poco_uso";
export type PlanKind = "bnpl" | "cash_loan" | "card_installments";

export const DEBT_TYPES: AccountType[] = ["credit_card", "bnpl", "loan"];
export const isDebt = (t: AccountType) => DEBT_TYPES.includes(t);

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  savings: "Cuenta de ahorros",
  checking: "Cuenta corriente",
  wallet: "Billetera digital",
  cash: "Efectivo",
  credit_card: "Tarjeta de crédito",
  bnpl: "Compra a cuotas (Addi, Sistecrédito…)",
  loan: "Crédito en efectivo",
  investment: "Inversión",
};

export const TX_TYPE_LABEL: Record<TxType, string> = {
  expense: "Gasto",
  income: "Ingreso",
  transfer: "Transferencia propia",
  debt_payment: "Pago de deuda",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  principal: "Principal",
  secundario: "Secundaria",
  poco_uso: "Poco uso",
};

export const PLAN_KIND_LABEL: Record<PlanKind, string> = {
  bnpl: "Compra a cuotas",
  cash_loan: "Crédito en efectivo",
  card_installments: "Compra diferida con tarjeta",
};

export interface Institution {
  id: string;
  name: string;
  kind: "bank" | "wallet" | "bnpl" | "lender" | "cash" | "other";
  color: string;
  sort: number;
}

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  currency: string;
  monthly_income: number;
  pay_days: number[];
  default_account_id: string | null;
  onboarded: boolean;
  invest_goal?: number;
  accepted_terms_at?: string | null;
  accepted_terms_version?: string | null;
}

export interface Account {
  id: string;
  user_id: string;
  institution_id: string | null;
  name: string;
  type: AccountType;
  balance: number;
  credit_limit: number | null;
  statement_day: number | null;
  due_day: number | null;
  interest_rate: number | null;
  last4: string | null;
  wallet_names: string[];
  color: string | null;
  is_archived: boolean;
  /** Solo tarjetas de crédito (migración 0011) */
  handling_fee?: number;
  auto_interest?: boolean;
  /** Solo inversiones (migración 0007) */
  invest_kind?: InvestKind | null;
  maturity_date?: string | null;
  invested_base?: number;
}

export interface Category {
  id: string;
  name: string;
  kind: "expense" | "income";
  icon: string;
  color: string;
  keywords: string[];
  sort: number;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  installment_plan_id: string | null;
  description: string | null;
  merchant: string | null;
  occurred_at: string;
  source: TxSource;
  needs_review: boolean;
}

export interface InstallmentPlan {
  id: string;
  account_id: string;
  kind: PlanKind;
  description: string;
  principal: number;
  installments_total: number;
  installments_paid: number;
  installment_amount: number;
  interest_rate: number | null;
  first_due_date: string;
  status: "active" | "paid" | "cancelled";
}

export interface Budget {
  id: string;
  category_id: string;
  amount: number;
}

export interface ParseRule {
  id: string;
  institution_id: string | null;
  name: string;
  pattern: string;
  tx_type: TxType;
  account_id: string | null;
  is_active: boolean;
  priority: number;
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  due_day: number;
  category_id: string | null;
  account_id: string | null;
  icon: string;
  is_active: boolean;
  /** Migración 0007 (si falta, se asume mensual) */
  frequency?: BillFrequency;
  due_day2?: number | null;
  start_period?: string | null;
  amount_varies?: boolean;
}

export interface BillPayment {
  id: string;
  bill_id: string;
  period: string; // YYYY-MM (quincenal: YYYY-MM-1 / YYYY-MM-2)
  amount: number;
  transaction_id: string | null;
  paid_at: string;
}
