"use client";

/**
 * Crear categorías: una sola ventana emergente que se usa en Presupuestos (botón "Nueva")
 * y al registrar un movimiento (ficha "+ Nueva").
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createCategoryQuick } from "@/app/actions/categories";
import { CATEGORY_ICONS } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Sheet } from "@/components/ui/sheet";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { CATEGORY_COLORS, CUSTOM_ICONS } from "@/lib/category-style";
import type { Category } from "@/lib/types";

/** Selector de ícono + color. */
function StylePicker({ icon, color, onIcon, onColor }: { icon: string; color: string; onIcon: (v: string) => void; onColor: (v: string) => void }) {
  const { t } = useT();
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <span className="text-sm font-medium">{t.cats.icon}</span>
        <div className="grid grid-cols-7 gap-1.5">
          {CUSTOM_ICONS.map((key) => {
            const Icon = CATEGORY_ICONS[key];
            if (!Icon) return null;
            return (
              <button
                key={key}
                type="button"
                aria-label={key}
                aria-pressed={icon === key}
                onClick={() => onIcon(key)}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-xl border transition active:scale-90",
                  icon === key ? "border-text" : "border-transparent bg-surface-2",
                )}
                style={icon === key ? { background: `${color}22`, color } : undefined}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">{t.cats.color}</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={color === c}
              onClick={() => onColor(c)}
              className={cn("size-8 rounded-full transition active:scale-90", color === c && "ring-2 ring-text ring-offset-2 ring-offset-bg")}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * La ventana para crear una categoría. No usa <form> a propósito: también se abre desde
 * el formulario de movimiento, y un formulario dentro de otro no funciona bien.
 */
export function CategoryModal({
  open,
  onClose,
  kind: fixedKind,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  /** Si viene, el tipo queda fijo (p. ej. al registrar un gasto). Si no, se puede elegir. */
  kind?: "expense" | "income";
  onCreated?: (c: Category) => void;
}) {
  const { t } = useT();
  const [kind, setKind] = useState<"expense" | "income">(fixedKind ?? "expense");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [amount, setAmount] = useState("");
  const [keywords, setKeywords] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const k = fixedKind ?? kind;

  const close = () => {
    setName("");
    setIcon("tag");
    setColor(CATEGORY_COLORS[0]);
    setAmount("");
    setKeywords("");
    setError(null);
    onClose();
  };

  const save = () => {
    if (!name.trim()) return setError(t.cats.errors.name);
    const fd = new FormData();
    fd.set("name", name);
    fd.set("kind", k);
    fd.set("icon", icon);
    fd.set("color", color);
    fd.set("keywords", keywords);
    if (k === "expense" && amount) fd.set("amount", amount);
    start(async () => {
      const r = await createCategoryQuick(fd);
      if (!r.ok) return setError(r.error);
      onCreated?.(r.category);
      close();
    });
  };

  return (
    <Sheet open={open} onClose={close} title={k === "income" ? t.cats.newIncome : t.cats.newExpense}>
      <div
        className="space-y-4"
        onKeyDown={(e) => {
          // Enter guarda la categoría (y no envía el formulario del movimiento que está detrás)
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
            e.preventDefault();
            e.stopPropagation();
            save();
          }
        }}
      >
        {!fixedKind && (
          <div className="grid grid-cols-2 gap-2">
            {(["expense", "income"] as const).map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={kind === x}
                onClick={() => setKind(x)}
                className={cn(
                  "rounded-2xl border px-3 py-2 text-sm font-semibold transition active:scale-95",
                  kind === x ? "border-text bg-text text-bg" : "border-border text-muted",
                )}
              >
                {x === "expense" ? t.txType.expense : t.txType.income}
              </button>
            ))}
          </div>
        )}
        <Field label={t.cats.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t.cats.namePh} />
        </Field>
        <StylePicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
        {k === "expense" && (
          <Field label={t.cats.limit} hint={t.cats.limitHint}>
            <MoneyInput name="cat_limit" onValueChange={setAmount} />
          </Field>
        )}
        <Field label={t.cats.keywords} hint={t.cats.keywordsHint}>
          <Input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder={t.cats.keywordsPh} />
        </Field>
        {error && <p className="text-sm font-medium text-expense">{error}</p>}
        <Button type="button" variant="brand" size="lg" className="w-full" disabled={pending} onClick={save}>
          {pending ? t.common.saving : onCreated ? t.cats.createUse : t.cats.create}
        </Button>
      </div>
    </Sheet>
  );
}

/** Ficha "+ Nueva" dentro de la cuadrícula de categorías del formulario de movimiento. */
export function NewCategoryTile({ kind, onCreated }: { kind: "expense" | "income"; onCreated: (c: Category) => void }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border p-2.5 text-center text-xs font-semibold text-muted transition hover:bg-surface-2 active:scale-95"
      >
        <span className="flex size-8 items-center justify-center rounded-xl bg-surface-2">
          <Plus className="size-4" />
        </span>
        {t.cats.newShort}
      </button>
      <CategoryModal open={open} onClose={() => setOpen(false)} kind={kind} onCreated={onCreated} />
    </>
  );
}

/** Botón "+ Nueva" de Presupuestos. */
export function NewCategoryButton() {
  const { t } = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-brand-ink active:scale-95"
      >
        <Plus className="size-4" /> {t.cats.newShort}
      </button>
      <CategoryModal open={open} onClose={() => setOpen(false)} onCreated={() => router.refresh()} />
    </>
  );
}
