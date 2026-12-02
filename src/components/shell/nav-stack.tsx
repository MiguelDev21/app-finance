"use client";

/**
 * Navegación tipo app nativa (pestañas) sobre el historial del navegador.
 *
 *  • Pestañas principales (Inicio, Movimientos, Presupuestos, Deudas): son la "raíz".
 *    Cambiar de pestaña no se acumula en el historial y desde una pestaña no hay "atrás".
 *  • Secciones (Ajustes, Cuentas, Pendientes, Registrar…): se abren encima de la pestaña
 *    en la que estabas. Abrir otra sección no se apila: atrás siempre vuelve a la pestaña.
 *  • Dentro de una sección (Ajustes → Atajos → Apple Pay) sí se apila normal.
 *
 * Llevamos una copia del historial de la app en sessionStorage ("pila_stack") para saber
 * cuántos pasos hay que devolver con history.go() antes de cambiar de pestaña.
 */

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export const MAIN_TABS = ["/inicio", "/movimientos", "/presupuestos", "/deudas"];
const KEY = "pila_stack";
const AFTER = "pila_after_pop";
const REPLACE = "pila_replace";

const base = (p: string) => p.split("?")[0].split("#")[0];
export const isMainTab = (p: string) => MAIN_TABS.includes(base(p));

function read(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function write(s: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s.slice(-30)));
  } catch {
    /* modo privado */
  }
}
const flag = {
  set: (k: string, v: string) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  },
  take: (k: string) => {
    try {
      const v = sessionStorage.getItem(k);
      sessionStorage.removeItem(k);
      return v;
    } catch {
      return null;
    }
  },
};

type Router = ReturnType<typeof useRouter>;
type Mode = "push" | "replace";

/** Vuelve a la raíz (la pestaña) y desde ahí navega a href. */
function fromRoot(router: Router, href: string, mode: Mode) {
  const n = read().length;
  if (n <= 1) {
    if (mode === "replace") flag.set(REPLACE, "1");
    router[mode](href);
    return;
  }
  flag.set(AFTER, JSON.stringify({ href, mode, at: Date.now() }));
  window.history.go(-(n - 1));
}

export function useAppNav() {
  const router = useRouter();
  return {
    /** Ir a una pestaña principal: el historial queda solo con ella. */
    tab: (href: string) => fromRoot(router, href, "replace"),
    /** Abrir una sección encima de la pestaña actual (sin apilar secciones). */
    section: (href: string) => fromRoot(router, href, "push"),
    /** Atrás de verdad si la página anterior es href; si no, la reemplaza. */
    back: (href: string) => {
      const s = read();
      if (s.length >= 2 && base(s[s.length - 2]) === base(href)) router.back();
      else {
        flag.set(REPLACE, "1");
        router.replace(href);
      }
    },
  };
}

const plain = (e: React.MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

type LinkProps = Omit<React.ComponentProps<typeof Link>, "href"> & { href: string };

/** Enlace a una pestaña principal (barra inferior, barra lateral, logo). */
export function TabLink({ href, onClick, ...p }: LinkProps) {
  const nav = useAppNav();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        nav.tab(href);
      }}
      {...p}
    />
  );
}

/** Enlace a una sección (íconos de arriba, botón Registrar). */
export function SectionLink({ href, onClick, ...p }: LinkProps) {
  const nav = useAppNav();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        nav.section(href);
      }}
      {...p}
    />
  );
}

/** "‹ Volver": usa el atrás del historial cuando corresponde, para no apilar páginas. */
export function BackLink({ href, onClick, ...p }: LinkProps) {
  const nav = useAppNav();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        nav.back(href);
      }}
      {...p}
    />
  );
}

/** Lleva la copia del historial. Va una sola vez en el layout de la app. */
export function NavStackTracker() {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const popped = useRef(false);
  const booted = useRef(false);

  useEffect(() => {
    const onPop = () => {
      popped.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const qs = search.toString();
    const path = qs ? `${pathname}?${qs}` : pathname;
    let s = read();

    // Primera vez en esta carga: arrancamos con la página actual como raíz.
    if (!booted.current) {
      booted.current = true;
      popped.current = false;
      if (!s.length || base(s[s.length - 1]) !== pathname) write([path]);
      return;
    }

    if (popped.current) {
      popped.current = false;
      // Atrás (gesto o botón): recortamos hasta la página a la que volvimos
      let i = s.lastIndexOf(path);
      if (i < 0) for (let j = s.length - 1; j >= 0; j--) if (base(s[j]) === pathname) { i = j; break; }
      s = i >= 0 ? s.slice(0, i + 1) : [...s.slice(0, -1), path];
      write(s.length ? s : [path]);
      const after = flag.take(AFTER);
      if (after) {
        const { href, mode, at } = JSON.parse(after) as { href: string; mode: Mode; at: number };
        // Solo si viene de un cambio de pestaña reciente (no de un gesto viejo)
        if (Date.now() - at < 4000 && (base(href) !== pathname || mode === "push")) {
          if (mode === "replace") flag.set(REPLACE, "1");
          router[mode](href);
        }
      }
      return;
    }

    if (flag.take(REPLACE)) {
      s[Math.max(0, s.length - 1)] = path;
      write(s);
      return;
    }
    if (s[s.length - 1] === path) return;

    // Llegaste a una pestaña principal por otro camino (p. ej. después de guardar un movimiento):
    // se limpia el historial para que desde la pestaña no haya "atrás".
    if (isMainTab(pathname) && s.length >= 1 && !(s.length === 1 && base(s[0]) === pathname)) {
      write([...s, path]);
      flag.set(AFTER, JSON.stringify({ href: path, mode: "replace", at: Date.now() }));
      window.history.go(-s.length);
      return;
    }

    // Mismo lugar con otros filtros (mes, tipo…): no suma un paso nuevo
    if (s.length && base(s[s.length - 1]) === pathname) s[s.length - 1] = path;
    else s.push(path);
    write(s);
  }, [pathname, search, router]);

  return null;
}
