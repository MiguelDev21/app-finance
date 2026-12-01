"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, CreditCard, Home, PieChart, Plus, Settings, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/inicio", key: "home", Icon: Home },
  { href: "/movimientos", key: "transactions", Icon: ArrowLeftRight },
  { href: "/cuentas", key: "accounts", Icon: Wallet },
  { href: "/deudas", key: "debts", Icon: CreditCard },
  { href: "/presupuestos", key: "budgets", Icon: PieChart },
  { href: "/ajustes", key: "settings", Icon: Settings },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Barra lateral para tablet horizontal y escritorio. */
export function Sidebar({ name }: { name: string }) {
  const path = usePathname();
  const { t } = useT();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
      <Link href="/inicio" className="px-2">
        <Logo />
      </Link>
      <Link
        href="/movimientos/nuevo"
        className="mt-8 flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand font-semibold text-brand-ink hover:brightness-95"
      >
        <Plus className="size-5" /> {t.nav.register}
      </Link>
      <nav className="mt-6 flex flex-1 flex-col gap-1">
        {NAV.map(({ href, key, Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
              isActive(path, href) ? "bg-text text-bg" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <Icon className="size-5" /> {t.nav[key]}
          </Link>
        ))}
      </nav>
      <p className="truncate px-3 text-xs text-muted">{name}</p>
    </aside>
  );
}

/** Barra inferior estilo app para iPhone, con botón central de registrar. */
export function BottomNav() {
  const path = usePathname();
  const { t } = useT();
  const items = [NAV[0], NAV[1], null, NAV[3], NAV[5]];
  return (
    <nav className="bottom-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-2">
        {items.map((item, i) =>
          item === null ? (
            <li key="add" className="flex justify-center">
              <Link
                href="/movimientos/nuevo"
                aria-label={t.nav.registerAria}
                className="-mt-7 mb-1 flex size-14 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg shadow-brand/30 ring-4 ring-bg active:scale-95"
              >
                <Plus className="size-7" strokeWidth={2.5} />
              </Link>
            </li>
          ) : (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 pb-2 text-[11px] font-semibold",
                  isActive(path, item.href) ? "text-text" : "text-muted",
                )}
              >
                <item.Icon className="size-6" strokeWidth={isActive(path, item.href) ? 2.4 : 1.8} />
                {t.nav[item.key]}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

/** Encabezado móvil con logo. */
export function MobileTop() {
  const { t } = useT();
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/inicio">
          <Logo className="scale-90 origin-left" />
        </Link>
        <Link href="/cuentas" className="rounded-full p-2 text-muted hover:text-text" aria-label={t.nav.accounts}>
          <Wallet className="size-5" />
        </Link>
      </div>
    </header>
  );
}
