"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Barra fina arriba que aparece apenas tocas un enlace y termina cuando la
 * nueva pantalla carga. Así siempre se nota que la app respondió al toque
 * (y no hace falta tocar varias veces).
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");

  // Termina cuando cambia la ruta
  useEffect(() => {
    setState((s) => (s === "loading" ? "done" : s));
    const id = setTimeout(() => setState("idle"), 320);
    return () => clearTimeout(id);
  }, [pathname, search]);

  // Empieza al tocar cualquier enlace interno
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      let url: URL;
      try {
        url = new URL(href, location.href);
      } catch {
        return;
      }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setState("loading");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Seguro: si algo falla, la barra no se queda pegada
  useEffect(() => {
    if (state !== "loading") return;
    const id = setTimeout(() => setState("idle"), 12000);
    return () => clearTimeout(id);
  }, [state]);

  if (state === "idle") return null;
  return <div className={state === "done" ? "nav-progress nav-progress-done" : "nav-progress"} aria-hidden />;
}
