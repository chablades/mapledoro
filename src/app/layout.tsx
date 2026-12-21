import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Nunito, Fredoka } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { ThemeProvider } from "../components/ThemeContext";
import { COLOR_MODE_STORAGE, THEME_CSS, THEME_KEY_STORAGE, isColorMode, isThemeKey } from "../components/themes";
import { STATUS_CSS } from "../components/statusColors";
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
    icon: "/icons/doro-64.png",
    shortcut: "/icons/doro-64.png",
    apple: "/icons/doro-192.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();

  const cookieThemeKey = cookieStore.get(THEME_KEY_STORAGE)?.value;
  const initialThemeKey = isThemeKey(cookieThemeKey) ? cookieThemeKey : "default";

  const cookieColorMode = cookieStore.get(COLOR_MODE_STORAGE)?.value;
  const initialColorMode = isColorMode(cookieColorMode) ? cookieColorMode : "light";

  // `data-theme` and `data-mode` select the theme's CSS variables (THEME_CSS),
  // and ThemeProvider keeps them in sync after a change. The same rules set
  // `color-scheme`, which tells the browser which way to paint the widget chrome
  // it draws itself (the date input's calendar icon, scrollbars, <select> menus).
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable}`}
      data-theme={initialThemeKey}
      data-mode={initialColorMode}
    >
      <head>
        <style>{`${THEME_CSS}\n${STATUS_CSS}`}</style>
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
