import type { Metadata } from "next";
import { Nunito, Fredoka } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { ThemeProvider } from "../components/ThemeContext";
import { DEFAULT_COLOR_MODE, DEFAULT_THEME_KEY, THEME_CSS, THEME_INIT_SCRIPT } from "../components/themes";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // `data-theme` and `data-mode` select the theme's CSS variables (THEME_CSS). The server
  // sends the defaults, THEME_INIT_SCRIPT swaps in the visitor's saved pair before the first
  // paint, and ThemeProvider keeps them in sync after a change. React must leave the pair the
  // script wrote alone, hence suppressHydrationWarning. The same rules set `color-scheme`,
  // which tells the browser which way to paint the widget chrome it draws itself (the date
  // input's calendar icon, scrollbars, <select> menus).
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable}`}
      data-theme={DEFAULT_THEME_KEY}
      data-mode={DEFAULT_COLOR_MODE}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <style>{`${THEME_CSS}\n${STATUS_CSS}`}</style>
        {/* Nearly every page renders game art from the MapleResource host, but the
            browser only discovers it once React paints the first image, so DNS and
            TLS land on the critical path. Opening the connection up front removes
            that handshake. Deliberately no crossOrigin: these are plain no-CORS
            image loads, and a CORS preconnect opens a socket they never reuse. */}
        <link rel="preconnect" href={RESOURCE_BASE} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <StorageWriteFailureBanner />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
