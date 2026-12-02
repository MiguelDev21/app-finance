"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { createCategory, createCategoryQuick } from "@/app/actions/categories";
import { CATEGORY_ICONS } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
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
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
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
              className={cn("size-8 rounded-full transition active:scale-90", color === c && "ring-2 ring-text ring-offset-2 ring-offset-surface")}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Ficha "+ Nueva" dentro de la cuadrícula de categorías del formulario de movimiento. */
export function NewCategoryTile({ kind, onCreated }: { kind: "expense" | "income"; onCreated: (c: Category) => void }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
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
    );
  }

  const save = () => {
    const fd = new FormData();
    fd.set("name", name);
    fd.set("kind", kind);
    fd.set("icon", icon);
    fd.set("color", color);
    start(async () => {
      const r = await createCategoryQuick(fd);
      if (!r.ok) return setError(r.error);
      onCreated(r.category);
      setOpen(false);
      setName("");
      setError(null);
    });
  };

  // No es un <form> (estaría dentro del formulario del movimiento): se guarda con el botón.
  return (
    <div className="col-span-full space-y-3 rounded-2xl border border-border bg-surface-2 p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">{kind === "income" ? t.cats.newIncome : t.cats.newExpense}</span>
        <button type="button" onClick={() => setOpen(false)} aria-label={t.common.cancel} className="rounded-full p-1 text-muted">
          <X className="size-4" />
        </button>
      </div>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (name.trim()) save();
          }
        }}
        placeholder={t.cats.namePh}
        maxLength={40}
        autoFocus
      />
      <StylePicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      {error && <p className="text-sm text-expense">{error}</p>}
      <Button type="button" variant="brand" className="w-full" disabled={pending || !name.trim()} onClick={save}>
        {pending ? t.common.saving : t.cats.createUse}
      </Button>
    </div>
  );
}

/** Formulario completo en Presupuestos: nombre, ícono, color, tope y palabras clave. */
export function NewCategoryForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(createCategory, null);
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);

  // React limpia los campos solos después de enviar, listo para crear otra.
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="kind" value="expense" />
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="color" value={color} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.cats.name}>
          <Input name="name" required maxLength={40} placeholder={t.cats.namePh} />
        </Field>
        <Field label={t.cats.limit} hint={t.cats.limitHint}>
          <MoneyInput name="amount" />
        </Field>
        <Field label={t.cats.keywords} hint={t.cats.keywordsHint} className="sm:col-span-2">
          <Input name="keywords" placeholder={t.cats.keywordsPh} />
        </Field>
      </div>
      <StylePicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      {state?.error && <p className="text-sm font-medium text-expense">{state.error}</p>}
      {state?.ok && <p className="text-sm font-medium text-income">{state.message}</p>}
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? t.common.saving : t.cats.create}
      </Button>
    </form>
  );
}
