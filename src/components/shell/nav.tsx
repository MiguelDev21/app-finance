"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftRight, CreditCard, Home, Inbox, PieChart, Plus, Settings, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { MAIN_TABS, SectionLink, TabLink } from "@/components/shell/nav-stack";

const NAV = [
  { href: "/inicio", key: "home", Icon: Home },
  { href: "/movimientos", key: "transactions", Icon: ArrowLeftRight },
  { href: "/presupuestos", key: "budgets", Icon: PieChart },
  { href: "/deudas", key: "debts", Icon: CreditCard },
  { href: "/cuentas", key: "accounts", Icon: Wallet },
  { href: "/inversiones", key: "investments", Icon: TrendingUp },
  { href: "/ajustes", key: "settings", Icon: Settings },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Barra lateral para tablet horizontal y escritorio. */
function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-debt px-1.5 text-[11px] font-bold leading-5 text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Sidebar({ name, pending = 0 }: { name: string; pending?: number }) {
  const path = usePathname();
  const { t } = useT();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
      <TabLink href="/inicio" className="px-2">
        <Logo />
      </TabLink>
      <SectionLink
        href="/movimientos/nuevo"
        className="mt-8 flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand font-semibold text-brand-ink hover:brightness-95"
      >
        <Plus className="size-5" /> {t.nav.register}
      </SectionLink>
      <SectionLink
        href="/agente"
        className={cn(
          "mt-2 flex h-11 items-center gap-3 rounded-2xl border px-3 text-sm font-semibold transition",
          isActive(path, "/agente") ? "border-brand bg-brand/15 text-text" : "border-brand/40 text-text hover:bg-brand/10",
        )}
      >
        <Sparkles className="size-5 text-brand" /> {t.agent.nav}
      </SectionLink>
      <nav className="mt-6 flex flex-1 flex-col gap-1">
        {NAV.map(({ href, key, Icon }) => {
          const L = MAIN_TABS.includes(href) ? TabLink : SectionLink;
          return (
          <L
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
              isActive(path, href) ? "bg-text text-bg" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <Icon className="size-5" /> {t.nav[key]}
          </L>
          );
        })}
        <SectionLink
          href="/pendientes"
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
            isActive(path, "/pendientes") ? "bg-text text-bg" : "text-muted hover:bg-surface-2 hover:text-text",
          )}
        >
          <Inbox className="size-5" /> {t.inbox.nav}
          <CountBadge n={pending} />
        </SectionLink>
      </nav>
      <p className="truncate px-3 text-xs text-muted">{name}</p>
    </aside>
  );
}

/** Barra inferior estilo app para iPhone, con botón central de registrar. */
/**
 * Detecta si el teclado del iPhone está abierto: un campo de texto tiene el foco
 * o el área visible se encogió. Así la barra inferior se esconde y el teclado
 * queda por encima de todo, como en una app nativa.
 */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const isTextField = (el: Element | null) =>
      !!el &&
      (el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        (el.tagName === "INPUT" &&
          !["button", "submit", "checkbox", "radio", "range", "color", "file", "hidden"].includes((el as HTMLInputElement).type)) ||
        (el as HTMLElement).isContentEditable);

    // Se esconde solo si el teclado está REALMENTE abierto (la pantalla visible se encoge).
    // Antes bastaba con que un campo tuviera el foco: al abrir "Registrar", el monto toma el foco
    // solo, iOS no muestra el teclado, y la barra quedaba escondida (y así seguía al devolverse).
    const check = () => {
      const vv = window.visualViewport;
      if (vv) setOpen(window.innerHeight - vv.height > 120 && isTextField(document.activeElement));
      else setOpen(isTextField(document.activeElement));
    };
    const later = () => setTimeout(check, 80);
    check();
    document.addEventListener("focusin", later);
    document.addEventListener("focusout", later);
    window.visualViewport?.addEventListener("resize", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      document.removeEventListener("focusin", later);
      document.removeEventListener("focusout", later);
      window.visualViewport?.removeEventListener("resize", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [path]); // al cambiar de pantalla se vuelve a revisar
  return open;
}

export function BottomNav() {
  const path = usePathname();
  const { t } = useT();
  const keyboardOpen = useKeyboardOpen();
  // Inicio · Movimientos · [+] · Presupuestos · Deudas  (Cuentas y Ajustes van arriba)
  const items = [NAV[0], NAV[1], null, NAV[2], NAV[3]];
  return (
    <nav
      aria-hidden={keyboardOpen}
      className={cn(
        "bottom-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-xl transition-transform duration-200 lg:hidden",
        keyboardOpen && "pointer-events-none invisible translate-y-full",
      )}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-2">
        {items.map((item, i) =>
          item === null ? (
            <li key="add" className="flex justify-center">
              <SectionLink
                href="/movimientos/nuevo"
                aria-label={t.nav.registerAria}
                className="-mt-7 mb-1 flex size-14 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg shadow-brand/30 ring-4 ring-bg active:scale-95"
              >
                <Plus className="size-7" strokeWidth={2.5} />
              </SectionLink>
            </li>
          ) : (
            <li key={item.href}>
              <TabLink
                href={item.href}
                aria-current={isActive(path, item.href) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 pb-2 text-[11px] transition active:scale-90",
                  isActive(path, item.href) ? "font-extrabold text-text" : "font-semibold text-muted",
                )}
              >
                {/* La pestaña activa lleva una cápsula de color: se ve de un vistazo */}
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200",
                    isActive(path, item.href) ? "bg-brand text-brand-ink" : "",
                  )}
                >
                  <item.Icon className="size-[22px]" strokeWidth={isActive(path, item.href) ? 2.5 : 1.8} />
                </span>
                {t.nav[item.key]}
              </TabLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

/** Encabezado móvil con logo. */
export function MobileTop({ pending = 0 }: { pending?: number }) {
  const { t } = useT();
  const path = usePathname();
  const top = (href: string) =>
    cn(
      "relative rounded-full p-2 transition active:scale-90",
      isActive(path, href) ? "bg-brand text-brand-ink" : "text-muted hover:text-text",
    );
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <TabLink href="/inicio">
          <Logo className="scale-90 origin-left" />
        </TabLink>
        <div className="flex items-center gap-1">
          <SectionLink href="/agente" className={top("/agente")} aria-label={t.agent.nav}>
            <Sparkles className="size-5" />
          </SectionLink>
          <SectionLink href="/pendientes" className={top("/pendientes")} aria-label={t.inbox.nav}>
            <Inbox className="size-5" />
            {pending > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-debt px-1 text-[10px] font-bold leading-5 text-white">
                {pending > 99 ? "99+" : pending}
              </span>
            )}
          </SectionLink>
          <SectionLink href="/cuentas" className={top("/cuentas")} aria-label={t.nav.accounts}>
            <Wallet className="size-5" />
          </SectionLink>
          <SectionLink href="/ajustes" className={top("/ajustes")} aria-label={t.nav.settings}>
            <Settings className="size-5" />
          </SectionLink>
        </div>
      </div>
    </header>
  );
}
