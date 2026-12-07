"use client";

/**
 * Navegación tipo app (pestañas), hecha para que NUNCA se bloquee:
 *
 *  • Pestañas (Inicio, Movimientos, Presupuestos, Deudas): se cambian con replace,
 *    así no se acumulan en el historial.
 *  • Secciones (Ajustes, Cuentas, Pendientes, Registrar): desde una pestaña se abren
 *    encima (push); desde otra sección la reemplazan (replace). Atrás → la pestaña.
 *  • Si desde una sección vuelves a una pestaña, se intenta quitar la sección del
 *    historial con history.go(); si el navegador no responde en 350 ms, se navega
 *    igual (replace). Nada depende de que el historial cuadre.
 *
 * El estado vive solo en memoria (se reinicia al abrir la app): no hay copias
 * guardadas que se puedan desincronizar.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export const MAIN_TABS = ["/inicio", "/movimientos", "/presupuestos", "/deudas"];
const base = (p: string) => p.split("?")[0].split("#")[0];
export const isMainTab = (p: string) => MAIN_TABS.includes(base(p));

// Cuántas páginas pusimos encima de la pestaña (solo lo que sabemos con certeza)
let depth = 0;
let prevPath: string | null = null;
let currentPath: string | null = null;

type Router = ReturnType<typeof useRouter>;

function goTab(router: Router, href: string) {
  if (depth <= 0) {
    router.replace(href);
    return;
  }
  // Volver hasta la pestaña y cambiarla, con red de seguridad si no hay a dónde volver.
  const steps = depth;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener("popstate", onPop);
    depth = 0;
    router.replace(href);
  };
  const onPop = () => setTimeout(finish, 30);
  window.addEventListener("popstate", onPop);
  window.history.go(-steps);
  setTimeout(finish, 350);
}

function goSection(router: Router, href: string) {
  if (!currentPath || isMainTab(currentPath)) {
    depth = 1;
    router.push(href);
  } else {
    router.replace(href);
  }
}

const plain = (e: React.MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
type LinkProps = Omit<React.ComponentProps<typeof Link>, "href"> & { href: string };

/** Enlace a una pestaña principal (barra inferior, barra lateral, logo). */
export function TabLink({ href, onClick, ...p }: LinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        goTab(router, href);
      }}
      {...p}
    />
  );
}

/** Enlace a una sección (íconos de arriba, botón Registrar). */
export function SectionLink({ href, onClick, ...p }: LinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        goSection(router, href);
      }}
      {...p}
    />
  );
}

/** "‹ Volver": si la página anterior es esa, usa atrás; si no, la reemplaza. */
export function BackLink({ href, onClick, ...p }: LinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !plain(e)) return;
        e.preventDefault();
        if (prevPath && base(prevPath) === base(href) && depth > 1) router.back();
        else router.replace(href);
      }}
      {...p}
    />
  );
}

/**
 * Vuelve a la vista desde la que entraste (después de guardar o eliminar).
 * Si no hay a dónde volver (abriste el enlace directo), va a `fallback`.
 */
export function goBack(router: Router, fallback: string) {
  if (depth > 0 && prevPath) {
    router.back();
    // La vista anterior puede estar en caché: que traiga los datos nuevos
    setTimeout(() => router.refresh(), 120);
  } else {
    router.replace(fallback);
  }
}

/** Lleva la cuenta de páginas encima de la pestaña. Va una vez en el layout de la app. */
export function NavStackTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const onPop = () => {
      depth = Math.max(0, depth - 1);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (pathname === currentPath) return;
    prevPath = currentPath;
    currentPath = pathname;
    if (isMainTab(pathname)) depth = 0;
    // Dentro de una sección (Ajustes → Atajos → Apple Pay) suma un paso
    else if (prevPath && !isMainTab(prevPath) && pathname.startsWith(`${base(prevPath)}/`)) depth += 1;
  }, [pathname]);

  return null;
}
