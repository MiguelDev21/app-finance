"use client";

import { useActionState, useState } from "react";
import { createAccount, updateAccount } from "@/app/actions/accounts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { ACCOUNT_TYPE_LABEL, isDebt, type Account, type AccountType, type Institution } from "@/lib/types";

const ASSET_TYPES: AccountType[] = ["savings", "wallet", "checking", "cash"];
const DEBT_TYPES: AccountType[] = ["credit_card", "bnpl", "loan"];

export function AccountForm({
  institutions,
  account,
  defaultType = "savings",
}: {
  institutions: Institution[];
  account?: Account;
  defaultType?: AccountType;
}) {
  const [type, setType] = useState<AccountType>(account?.type ?? defaultType);
  const [state, action, pending] = useActionState(account ? updateAccount : createAccount, null);
  const debt = isDebt(type);
  const types = account ? [account.type] : debt ? DEBT_TYPES : ASSET_TYPES;

  return (
    <form action={action} className="space-y-4">
      {account && <input type="hidden" name="id" value={account.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo">
          <Select name="type" value={type} onChange={(e) => setType(e.target.value as AccountType)} disabled={!!account}>
            {types.map((t) => (
              <option key={t} value={t}>
                {ACCOUNT_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
          {account && <input type="hidden" name="type" value={type} />}
        </Field>
        <Field label="Entidad">
          <Select name="institution_id" defaultValue={account?.institution_id ?? ""}>
            <option value="">Ninguna / otra</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nombre" className="sm:col-span-2">
          <Input
            name="name"
            required
            defaultValue={account?.name}
            placeholder={type === "credit_card" ? "Ej. Nu Visa, Bancolombia Mastercard" : "Ej. Nequi, Cuenta Bancolombia"}
          />
        </Field>
        <Field
          label={debt ? "¿Cuánto debes hoy?" : "Saldo actual"}
          hint={account ? "Si lo cambias, queda como ajuste para cuadrar con tu banco." : undefined}
        >
          <MoneyInput name="balance" defaultValue={account?.balance} />
        </Field>
        {(type === "credit_card" || type === "bnpl") && (
          <Field label="Cupo total">
            <MoneyInput name="credit_limit" defaultValue={account?.credit_limit} />
          </Field>
        )}
        {type === "credit_card" && (
          <>
            <Field label="Día de corte">
              <Input name="statement_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.statement_day ?? ""} />
            </Field>
            <Field label="Día límite de pago">
              <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.due_day ?? ""} />
            </Field>
            <Field label="Últimos 4 dígitos">
              <Input name="last4" inputMode="numeric" maxLength={4} pattern="\d{4}" defaultValue={account?.last4 ?? ""} />
            </Field>
          </>
        )}
        {debt && (
          <Field label="Tasa de interés (% E.M.)" hint="Efectiva mensual. Opcional.">
            <Input name="interest_rate" inputMode="decimal" defaultValue={account?.interest_rate ?? ""} placeholder="Ej. 2.1" />
          </Field>
        )}
        {type === "loan" && (
          <Field label="Día de pago de la cuota">
            <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.due_day ?? ""} />
          </Field>
        )}
        {type !== "cash" && type !== "loan" && (
          <Field
            label="Nombre en Apple Wallet"
            hint="Como aparece la tarjeta en Wallet (separa varios con coma). Así el atajo sabe a qué cuenta va cada pago."
            className="sm:col-span-2"
          >
            <Input name="wallet_names" defaultValue={account?.wallet_names?.join(", ") ?? ""} placeholder="Ej. Nu, Tarjeta Nu Débito" />
          </Field>
        )}
      </div>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm font-medium text-income">{state.message}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : account ? "Guardar cambios" : "Agregar"}
      </Button>
    </form>
  );
}
