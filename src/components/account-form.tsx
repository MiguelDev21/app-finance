"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { goBack } from "@/components/shell/nav-stack";
import { Toast } from "@/components/ui/toast";
import { Check, CreditCard } from "lucide-react";
import { createAccount, updateAccount } from "@/app/actions/accounts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { INVEST_KINDS, isDebt, type Account, type AccountType, type Institution } from "@/lib/types";

const ASSET_TYPES: AccountType[] = ["savings", "wallet", "checking", "cash", "investment"];
const DEBT_TYPES: AccountType[] = ["credit_card", "bnpl", "loan"];

export function AccountForm({
  institutions,
  account,
  defaultType = "savings",
  detectedCards = [],
  presetWalletName,
}: {
  institutions: Institution[];
  account?: Account;
  defaultType?: AccountType;
  /** Nombres de tarjetas que llegaron desde Apple Pay y aún no están vinculadas. */
  detectedCards?: string[];
  /** Al crear desde "Tarjetas detectadas": nombre de Wallet ya elegido. */
  presetWalletName?: string;
}) {
  const { t } = useT();
  const f = t.accounts.form;
  const [type, setType] = useState<AccountType>(account?.type ?? defaultType);
  const [name, setName] = useState(account?.name ?? presetWalletName ?? "");
  const [walletNames, setWalletNames] = useState<string[]>(
    account?.wallet_names?.length ? account.wallet_names : presetWalletName ? [presetWalletName] : [],
  );
  const [walletText, setWalletText] = useState("");
  const [state, action, pending] = useActionState(account ? updateAccount : createAccount, null);
  const router = useRouter();
  // Al editar: "Guardado" y de vuelta a la vista desde la que entraste
  useEffect(() => {
    if (!account || !state?.ok) return;
    const id = setTimeout(() => goBack(router, isDebt(account.type) ? "/deudas" : "/cuentas"), 900);
    return () => clearTimeout(id);
  }, [state, account, router]);
  const debt = isDebt(type);
  const types = account ? [account.type] : debt ? DEBT_TYPES : ASSET_TYPES;
  const suggestions = detectedCards.filter((c) => !walletNames.includes(c));

  const addWallet = (n: string) => {
    const v = n.trim();
    if (!v || walletNames.includes(v)) return;
    setWalletNames((w) => [...w, v]);
    if (!name.trim()) setName(v);
  };

  return (
    <form action={action} className="space-y-4">
      {account && <input type="hidden" name="id" value={account.id} />}
      <input type="hidden" name="wallet_names" value={[...walletNames, ...(walletText.trim() ? [walletText.trim()] : [])].join(",")} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={f.type}>
          <Select name="type" value={type} onChange={(e) => setType(e.target.value as AccountType)} disabled={!!account}>
            {types.map((x) => (
              <option key={x} value={x}>
                {t.accountType[x]}
              </option>
            ))}
          </Select>
          {account && <input type="hidden" name="type" value={type} />}
        </Field>
        <Field label={f.institution}>
          <Select name="institution_id" defaultValue={account?.institution_id ?? ""}>
            <option value="">{f.noInstitution}</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>

        {type === "investment" && (
          <>
            <Field label={t.invest.kind}>
              <Select name="invest_kind" defaultValue={account?.invest_kind ?? "cajita"}>
                {INVEST_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t.invest.kinds[k]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.invest.rate} hint={t.invest.rateHint}>
              <Input name="interest_rate" inputMode="decimal" defaultValue={account?.interest_rate ?? ""} placeholder="10.5" />
            </Field>
            <Field label={t.invest.maturity} hint={t.invest.maturityHint} className="sm:col-span-2">
              <Input name="maturity_date" type="date" defaultValue={account?.maturity_date ?? ""} />
            </Field>
          </>
        )}

        {type !== "cash" && type !== "loan" && type !== "investment" && (
          <div className="space-y-2 sm:col-span-2">
            <span className="text-sm font-medium">{f.walletName}</span>
            {suggestions.length > 0 ? (
              <div className="rounded-2xl border border-brand/50 bg-brand/10 p-3">
                <p className="mb-2 text-xs font-semibold text-muted">{f.detected}</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => addWallet(c)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-semibold active:scale-95"
                    >
                      <CreditCard className="size-4 text-brand-text" /> {c}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              walletNames.length === 0 && <p className="text-xs text-muted">{f.noDetected}</p>
            )}
            {walletNames.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {walletNames.map((w) => (
                  <span key={w} className="inline-flex items-center gap-1.5 rounded-full bg-text px-3 py-1.5 text-sm font-semibold text-bg">
                    <Check className="size-4" /> {w}
                    <button
                      type="button"
                      aria-label={`${t.common.delete} ${w}`}
                      onClick={() => setWalletNames((x) => x.filter((y) => y !== w))}
                      className="ml-1 opacity-70 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <Input
              value={walletText}
              onChange={(e) => setWalletText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addWallet(walletText);
                  setWalletText("");
                }
              }}
              onBlur={() => {
                if (walletText.trim()) {
                  addWallet(walletText);
                  setWalletText("");
                }
              }}
              placeholder={f.walletPh}
            />
            <p className="text-xs text-muted">{f.walletHint}</p>
          </div>
        )}

        <Field label={f.name} className="sm:col-span-2">
          <Input
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === "credit_card" ? f.namePhCard : type === "investment" ? t.invest.namePh : f.namePh}
          />
        </Field>
        <Field
          label={debt ? f.owe : type === "investment" ? (account ? t.invest.valueNow : t.invest.startAmount) : f.balance}
          hint={type === "investment" ? (account ? t.invest.valueHint : t.invest.startHint) : account ? f.adjustHint : undefined}
        >
          <MoneyInput name="balance" defaultValue={account?.balance} />
        </Field>
        {(type === "credit_card" || type === "bnpl") && (
          <Field label={f.limit}>
            <MoneyInput name="credit_limit" defaultValue={account?.credit_limit} />
          </Field>
        )}
        {type === "credit_card" && (
          <>
            <Field label={f.statementDay}>
              <Input name="statement_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.statement_day ?? ""} />
            </Field>
            <Field label={f.dueDay}>
              <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.due_day ?? ""} />
            </Field>
            <Field label={f.last4}>
              <Input name="last4" inputMode="numeric" maxLength={4} pattern="\d{4}" defaultValue={account?.last4 ?? ""} />
            </Field>
            <Field label={f.handlingFee} hint={f.handlingFeeHint}>
              <MoneyInput name="handling_fee" defaultValue={account?.handling_fee || undefined} />
            </Field>
          </>
        )}
        {debt && (
          <Field label={f.rate} hint={f.rateHint}>
            <Input name="interest_rate" inputMode="decimal" defaultValue={account?.interest_rate ?? ""} placeholder="2.1" />
          </Field>
        )}
        {type === "credit_card" && (
          <label className="flex items-start gap-3 rounded-2xl border border-border p-3 sm:col-span-2">
            <input type="checkbox" name="auto_interest" defaultChecked={account?.auto_interest ?? false} className="mt-0.5 size-5 accent-[var(--brand)]" />
            <span className="text-sm">
              <span className="font-semibold">{f.autoInterest}</span>
              <span className="block text-xs text-muted">{f.autoInterestHint}</span>
            </span>
          </label>
        )}
        {type === "loan" && (
          <Field label={f.loanDay}>
            <Input name="due_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={account?.due_day ?? ""} />
          </Field>
        )}
      </div>
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm font-medium text-income">{state.message}</p>}
      {state?.ok && account && <Toast text={state.message ?? t.common.saved} />}
      <Button type="submit" variant="brand" size="lg" className={cn("w-full")} disabled={pending}>
        {pending ? t.common.saving : account ? t.tx.saveChanges : f.submitNew}
      </Button>
    </form>
  );
}
