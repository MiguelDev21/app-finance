import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme";
import { I18nProvider } from "@/i18n/client";
import { getLang } from "@/i18n/server";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Pila", template: "%s · Pila" },
  description: "Ponte pila con tu plata: salario, gastos, tarjetas y deudas en un solo lugar.",
  applicationName: "Pila",
  appleWebApp: { capable: true, title: "Pila", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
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
    <html lang={lang === "en" ? "en" : "es-CO"} suppressHydrationWarning className={jakarta.variable}>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <I18nProvider lang={lang}>{children}</I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
