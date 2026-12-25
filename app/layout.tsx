import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Forum, Montserrat } from "next/font/google";
import Script from "next/script";
import { Shell } from "@/components/shell";
import { uz } from "@/lib/i18n/uz";
import { appUrl } from "@/lib/telegram";
import "./globals.css";
const ui = Montserrat({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--f-ui" });
const display = Forum({ weight: "400", subsets: ["latin", "latin-ext", "cyrillic"], variable: "--f-display" });
export const metadata: Metadata = { metadataBase: new URL(appUrl()), title: uz["app.name"], description: uz["app.tagline"], openGraph: { title: uz["app.name"], description: uz["app.tagline"], images: ["/hero.webp"] } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fdf0e1" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz-Latn" className={`${ui.variable} ${display.variable}`} suppressHydrationWarning>
      <body><Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" /><Shell>{children}</Shell></body>
    </html>
  );
}
