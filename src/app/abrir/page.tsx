import { Splash } from "@/components/brand/splash";
import { OpenApp } from "./open-app";

// Página de entrada de la app instalada (start_url del manifest).
// Es estática: llega del CDN al instante, muestra la marca y carga el inicio por detrás.
export const dynamic = "force-static";

export default function Abrir() {
  return (
    <>
      <Splash />
      <OpenApp />
    </>
  );
}
