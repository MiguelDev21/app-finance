import { cn } from "@/lib/cn";

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  // Si la tarjeta trae su propio fondo (p. ej. bg-hero), no se le pone el de superficie:
  // sin esto, en modo claro el fondo blanco ganaba y el texto claro no se veía.
  const ownBg = /(^|\s)bg-/.test(className ?? "");
  const hero = /(^|\s)bg-hero\b/.test(className ?? "");
  return (
    <div
      className={cn("min-w-0 rounded-card p-4 sm:p-5", !hero && "border border-border", !ownBg && "bg-surface", className)}
      {...p}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  className,
  ...p
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "brand" | "income" | "expense" | "debt" }) {
  const tones = {
    neutral: "bg-surface-2 text-muted",
    brand: "bg-brand text-brand-ink",
    income: "bg-income/12 text-income",
    expense: "bg-expense/12 text-expense",
    debt: "bg-debt/15 text-debt",
  };
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}
      {...p}
    />
  );
}

export function Progress({ value, tone = "brand" }: { value: number; tone?: "brand" | "expense" | "debt" | "income" }) {
  const color = { brand: "bg-brand", expense: "bg-expense", debt: "bg-debt", income: "bg-income" }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(value)}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-border px-6 py-10 text-center">
      <div aria-hidden className="mb-4 flex items-end gap-1.5">
        <span className="h-4 w-2.5 rounded-full bg-brand/50" />
        <span className="h-6 w-2.5 rounded-full bg-brand/75" />
        <span className="h-8 w-2.5 rounded-full bg-brand" />
      </div>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight lg:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
