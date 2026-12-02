import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pila — tu plata bajo control",
    short_name: "Pila",
    description: "Salario, gastos, tarjetas y deudas en un solo lugar.",
    id: "/",
    start_url: "/abrir",
    scope: "/",
    display: "standalone",
    background_color: "#0F1A14",
    theme_color: "#0F1A14",
    lang: "es-CO",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
