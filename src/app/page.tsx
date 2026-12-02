import { Splash } from "@/components/brand/splash";
import { OpenApp } from "./abrir/open-app";

// La raíz muestra la misma pantalla de arranque que /abrir (sirve también para la app
// instalada antes, cuyo inicio es "/"): estática e instantánea, y entra al inicio por detrás.
export const dynamic = "force-static";

export default function Root() {
  return (
    <>
      <Splash />
      <OpenApp />
    </>
  );
}
