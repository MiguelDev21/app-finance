import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme";
import { I18nProvider } from "@/i18n/client";
import { getLang } from "@/i18n/server";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

// [ancho px, alto px, ancho pantalla, alto pantalla, densidad] de los iPhone más comunes
const SPLASH_SIZES: [number, number, number, number, number][] = [
  [1320, 2868, 440, 956, 3], // 16 Pro Max / 17 Pro Max
  [1260, 2736, 420, 912, 3], // iPhone Air
  [1206, 2622, 402, 874, 3], // 16 Pro / 17 / 17 Pro
  [1290, 2796, 430, 932, 3], // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [1179, 2556, 393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [1284, 2778, 428, 926, 3], // 12/13 Pro Max, 14 Plus
  [1170, 2532, 390, 844, 3], // 12, 13, 14, 16e
  [1125, 2436, 375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [1242, 2688, 414, 896, 3], // XS Max, 11 Pro Max
  [828, 1792, 414, 896, 2], // XR, 11
  [1242, 2208, 414, 736, 3], // 6s/7/8 Plus
  [750, 1334, 375, 667, 2], // SE 2/3, 6s/7/8
];

export const metadata: Metadata = {
  title: { default: "Pila", template: "%s · Pila" },
  description: "Ponte pila con tu plata: salario, gastos, tarjetas y deudas en un solo lugar.",
  applicationName: "Pila",
  appleWebApp: {
    capable: true,
    title: "Pila",
    statusBarStyle: "black-translucent",
    // Pantallas de arranque: iOS las muestra al abrir la app instalada (en vez del negro)
    startupImage: SPLASH_SIZES.map(([w, h, dw, dh, r]) => ({
      url: `/splash?w=${w}&h=${h}`,
      media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
  // Next 15 solo pone "mobile-web-app-capable"; algunas versiones de iOS todavía miran la etiqueta de Apple
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0F0C" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html
      lang={lang === "en" ? "en" : "es-CO"}
      suppressHydrationWarning
      className={jakarta.variable}
      // Fondo oscuro de la marca desde el primer instante (antes de que cargue el CSS): nada de blanco
      style={{ backgroundColor: "#0F1A14" }}
    >
      <body className="font-sans antialiased">
        <ThemeProvider>
          <I18nProvider lang={lang}>{children}</I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
