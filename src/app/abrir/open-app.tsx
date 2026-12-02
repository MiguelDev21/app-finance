"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Precarga el inicio y entra apenas esté listo (sin pantallas en negro). */
export function OpenApp() {
  const router = useRouter();
  useEffect(() => {
    router.prefetch("/inicio");
    // Pequeña pausa para que la animación se vea fluida y no "parpadee"
    const id = setTimeout(() => router.replace("/inicio"), 350);
    return () => clearTimeout(id);
  }, [router]);
  return null;
}
