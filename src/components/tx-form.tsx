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
import { isDebt, type Account, type Category, type InstallmentPlan, type Transaction, type TxType } from "@/lib/types";

const TABS: { value: TxType; label: string }[] = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
  { value: "debt_payment", label: "Pagar deuda" },
  { value: "transfer", label: "Mover" },
];

export function TxForm({
  accounts,
  categories,
  plans,
  defaultAccountId,
  tx,
  payDebtId,
}: {
  accounts: Account[];
  categories: Category[];
  plans: InstallmentPlan[];
  defaultAccountId?: string | null;
  tx?: Transaction;
  payDebtId?: string;
}) {
  const [type, setType] = useState<TxType>(tx?.type ?? (payDebtId ? "debt_payment" : "expense"));
  const [categoryId, setCategoryId] = useState<string | null>(tx?.category_id ?? null);
  const [toAccount, setToAccount] = useState(tx?.to_account_id ?? payDebtId ?? "");
  const [state, action, pending] = useActionState(tx ? updateTransaction : createTransaction, null);

  const assets = accounts.filter((a) => !isDebt(a.type));
  const debts = accounts.filter((a) => isDebt(a.type));
  const cats = categories.filter((c) => c.kind === (type === "income" ? "income" : "expense"));
  const plansForDest = useMemo(
    () => plans.filter((p) => p.account_id === toAccount && p.status === "active"),
    [plans, toAccount],
  );

  const fromOptions = type === "expense" ? accounts : type === "income" || type === "debt_payment" ? assets : accounts;
  const toOptions = type === "debt_payment" ? debts : accounts;
  const fromLabel = { expense: "¿Con qué pagaste?", income: "¿A qué cuenta llegó?", debt_payment: "¿De dónde sale la plata?", transfer: "Desde" }[type];

  return (
    <form action={action} className="space-y-5">
      {tx && <input type="hidden" name="id" value={tx.id} />}
      <input type="hidden" name="type" value={type} />

      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-surface-2 p-1">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => {
              setType(t.value);
              setCategoryId(null);
            }}
            className={cn(
              "rounded-xl py-2 text-sm font-semibold transition",
              type === t.value ? "bg-surface text-text shadow-sm" : "text-muted",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <MoneyInput name="amount" defaultValue={tx?.amount} required large autoFocus={!tx} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={fromLabel}>
          <Select name="account_id" defaultValue={tx?.account_id ?? defaultAccountId ?? ""} required>
            <option value="" disabled>
              Elegir…
            </option>
            <AccountOptions list={fromOptions} />
          </Select>
        </Field>
        {(type === "transfer" || type === "debt_payment") && (
          <Field label={type === "debt_payment" ? "¿Qué deuda pagas?" : "Hacia"}>
            <Select name="to_account_id" value={toAccount} onChange={(e) => setToAccount(e.target.value)} required>
              <option value="" disabled>
                Elegir…
              </option>
              <AccountOptions list={toOptions} />
            </Select>
          </Field>
        )}
      </div>

      {type === "debt_payment" && plansForDest.length > 0 && (
        <Field label="¿Es la cuota de una compra o crédito?" hint="Así llevamos la cuenta de cuántas cuotas te faltan.">
          <Select name="installment_plan_id" defaultValue={tx?.installment_plan_id ?? ""}>
            <option value="">No, es un abono general</option>
            {plansForDest.map((p) => (
              <option key={p.id} value={p.id}>
                {p.description} · cuota {p.installments_paid + 1}/{p.installments_total} ({formatCOP(p.installment_amount)})
              </option>
            ))}
          </Select>
        </Field>
      )}

      {(type === "expense" || type === "income") && (
        <div className="space-y-2">
          <span className="text-sm font-medium">Categoría</span>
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
                <span className="line-clamp-2">{c.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {type === "expense" && (
          <Field label="Comercio (opcional)">
            <Input name="merchant" defaultValue={tx?.merchant ?? ""} placeholder="Ej. Rappi, Éxito, Uber" />
          </Field>
        )}
        <Field label="Nota (opcional)">
          <Input name="description" defaultValue={tx?.description ?? ""} placeholder="Ej. almuerzo con el equipo" />
        </Field>
        <Field label="Fecha y hora">
          <Input
            name="occurred_at"
            type="datetime-local"
            defaultValue={toDateInput(tx ? new Date(tx.occurred_at) : new Date())}
          />
        </Field>
      </div>

      {type === "debt_payment" && (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
          Pagar una deuda <b className="text-text">no cuenta como gasto</b>: baja la deuda y resta de tu cuenta. El gasto ya se contó cuando compraste.
        </p>
      )}

      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : tx ? "Guardar cambios" : "Registrar"}
      </Button>
    </form>
  );
}

function AccountOptions({ list }: { list: Account[] }) {
  const assets = list.filter((a) => !isDebt(a.type));
  const debts = list.filter((a) => isDebt(a.type));
  return (
    <>
      {assets.length > 0 && (
        <optgroup label="Tu plata">
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {formatCOP(a.balance)}
            </option>
          ))}
        </optgroup>
      )}
      {debts.length > 0 && (
        <optgroup label="Tarjetas y créditos">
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
