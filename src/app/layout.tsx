import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Nunito, Fredoka } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { ThemeProvider } from "../components/ThemeContext";
import { ACCENT_THEMES, composeTheme, type ColorMode } from "../components/themes";
import StorageWriteFailureBanner from "../components/StorageWriteFailureBanner";
import { RESOURCE_BASE } from "../lib/mapleResource";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-body",
  display: "swap",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MapleDoro",
  description: "MapleStory hub for character sharing, events, and reset tracking.",
  icons: {
    icon: "/icons/doro.png",
    shortcut: "/icons/doro.png",
    apple: "/icons/doro.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();

  const cookieThemeKey = cookieStore.get("mapledoro-theme-key")?.value;
  const initialThemeKey =
    cookieThemeKey && Object.prototype.hasOwnProperty.call(ACCENT_THEMES, cookieThemeKey)
      ? cookieThemeKey
      : "default";

  const cookieColorMode = cookieStore.get("mapledoro-color-mode")?.value;
  const initialColorMode: ColorMode =
    cookieColorMode === "light" || cookieColorMode === "dark" ? cookieColorMode : "light";

  // Theme background on <html> so iOS Safari's toolbar tint and overscroll
  // rubber-band reveal the theme color, not default white. `color-scheme` tells
  // the browser which way to paint native widget chrome it draws itself (the
  // date input's calendar icon, scrollbars, <select> menus) — without it they
  // stay light and the dark icon disappears against a dark input. Both are kept
  // in sync after theme changes by ThemeProvider.
  const initialBg = composeTheme(initialThemeKey, initialColorMode).bg;

  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable}`}
      style={{ background: initialBg, colorScheme: initialColorMode }}
    >
      <head>
        {/* Nearly every page renders game art from the MapleResource host, but the
            browser only discovers it once React paints the first image, so DNS and
            TLS land on the critical path. Opening the connection up front removes
            that handshake. Deliberately no crossOrigin: these are plain no-CORS
            image loads, and a CORS preconnect opens a socket they never reuse. */}
        <link rel="preconnect" href={RESOURCE_BASE} />
      </head>
      <body>
        <ThemeProvider initialThemeKey={initialThemeKey} initialColorMode={initialColorMode}>
          {children}
          <StorageWriteFailureBanner />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
