"use client";

import { useActionState, useMemo, useState } from "react";
import { createTransaction, updateTransaction } from "@/app/actions/transactions";
import { CategoryIcon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { cn } from "@/lib/cn";
import { toDateInput } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { catName } from "@/i18n";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import { isDebt, type Account, type Category, type InstallmentPlan, type Transaction, type TxType } from "@/lib/types";

const TABS: TxType[] = ["expense", "income", "debt_payment", "transfer"];

export function TxForm({
  accounts,
  categories,
  plans,
  defaultAccountId,
  tx,
  payDebtId,
  prefill,
}: {
  accounts: Account[];
  categories: Category[];
  plans: InstallmentPlan[];
  defaultAccountId?: string | null;
  tx?: Transaction;
  payDebtId?: string;
  /** Datos de un pendiente (Siri, SMS no entendido…) para completarlo. */
  prefill?: {
    inboxId: string;
    amount: number | null;
    type: "expense" | "income";
    merchant: string | null;
    note: string | null;
    occurred_at: string;
    accountId?: string | null;
    categoryId?: string | null;
  };
}) {
  const [type, setType] = useState<TxType>(tx?.type ?? prefill?.type ?? (payDebtId ? "debt_payment" : "expense"));
  const [categoryId, setCategoryId] = useState<string | null>(tx?.category_id ?? prefill?.categoryId ?? null);
  const [toAccount, setToAccount] = useState(tx?.to_account_id ?? payDebtId ?? "");
  const [state, action, pending] = useActionState(tx ? updateTransaction : createTransaction, null);
  const { t } = useT();

  const assets = accounts.filter((a) => !isDebt(a.type));
  const debts = accounts.filter((a) => isDebt(a.type));
  const cats = categories.filter((c) => c.kind === (type === "income" ? "income" : "expense"));
  const plansForDest = useMemo(
    () => plans.filter((p) => p.account_id === toAccount && p.status === "active"),
    [plans, toAccount],
  );

  const fromOptions = type === "expense" ? accounts : type === "income" || type === "debt_payment" ? assets : accounts;
  const toOptions = type === "debt_payment" ? debts : accounts;
  const fromLabel = t.tx.from[type];

  return (
    <form action={action} className="space-y-5">
      {tx && <input type="hidden" name="id" value={tx.id} />}
      {prefill && (
        <>
          <input type="hidden" name="inbox_id" value={prefill.inboxId} />
          <input type="hidden" name="redirect_to" value="/pendientes" />
        </>
      )}
      <input type="hidden" name="type" value={type} />

      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-surface-2 p-1">
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setType(value);
              setCategoryId(null);
            }}
            className={cn(
              "rounded-xl px-1 py-2 text-xs font-semibold transition sm:text-sm",
              type === value ? "bg-surface text-text shadow-sm" : "text-muted",
            )}
          >
            {t.tx.tabs[value]}
          </button>
        ))}
      </div>

      <MoneyInput name="amount" defaultValue={tx?.amount ?? prefill?.amount} required large autoFocus={!tx && !prefill?.amount} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={fromLabel}>
          <Select name="account_id" defaultValue={tx?.account_id ?? prefill?.accountId ?? defaultAccountId ?? ""} required>
            <option value="" disabled>
              {t.common.choose}
            </option>
            <AccountOptions list={fromOptions} />
          </Select>
        </Field>
        {(type === "transfer" || type === "debt_payment") && (
          <Field label={type === "debt_payment" ? t.tx.toDebt : t.tx.to}>
            <Select name="to_account_id" value={toAccount} onChange={(e) => setToAccount(e.target.value)} required>
              <option value="" disabled>
                {t.common.choose}
              </option>
              <AccountOptions list={toOptions} />
            </Select>
          </Field>
        )}
      </div>

      {type === "debt_payment" && plansForDest.length > 0 && (
        <Field label={t.tx.planQuestion} hint={t.tx.planHint}>
          <Select name="installment_plan_id" defaultValue={tx?.installment_plan_id ?? ""}>
            <option value="">{t.tx.planGeneral}</option>
            {plansForDest.map((p) => (
              <option key={p.id} value={p.id}>
                {t.tx.planOption(p.description, p.installments_paid + 1, p.installments_total, formatCOP(p.installment_amount))}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {(type === "expense" || type === "income") && (
        <div className="space-y-2">
          <span className="text-sm font-medium">{t.tx.category}</span>
          <input type="hidden" name="category_id" value={categoryId ?? ""} />
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-xs font-semibold transition",
                  c.id === categoryId ? "border-text bg-surface-2" : "border-border hover:bg-surface-2",
                )}
              >
                <CategoryIcon name={c.icon} color={c.color} size="sm" />
                <span className="line-clamp-2">{catName(c.name, t)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {type === "expense" && (
          <Field label={t.tx.merchant}>
            <Input name="merchant" defaultValue={tx?.merchant ?? prefill?.merchant ?? ""} placeholder={t.tx.merchantPh} />
          </Field>
        )}
        <Field label={t.tx.note}>
          <Input name="description" defaultValue={tx?.description ?? prefill?.note ?? ""} placeholder={t.tx.notePh} />
        </Field>
        <Field label={t.tx.date}>
          <Input
            name="occurred_at"
            type="datetime-local"
            defaultValue={toDateInput(tx ? new Date(tx.occurred_at) : prefill ? new Date(prefill.occurred_at) : new Date())}
          />
        </Field>
      </div>

      {type === "debt_payment" && (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
          <Rich text={t.tx.debtNote} />
        </p>
      )}

      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? t.common.saving : tx ? t.tx.saveChanges : t.common.register}
      </Button>
    </form>
  );
}

function AccountOptions({ list }: { list: Account[] }) {
  const { t } = useT();
  const assets = list.filter((a) => !isDebt(a.type));
  const debts = list.filter((a) => isDebt(a.type));
  return (
    <>
      {assets.length > 0 && (
        <optgroup label={t.tx.yourMoney}>
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {formatCOP(a.balance)}
            </option>
          ))}
        </optgroup>
      )}
      {debts.length > 0 && (
        <optgroup label={t.tx.cardsAndLoans}>
          {debts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {a.last4 ? ` ••${a.last4}` : ""}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}
