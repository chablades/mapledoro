"use client";

import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import AppTopNav from "./AppTopNav";
import { NAV_LINKS } from "./nav-links";
import ScrollToTopButton from "./ScrollToTopButton";
import { theme } from "./themes";
import { useTheme } from "./ThemeContext";

const FOOTER_LINKS: { label: string; href: Route }[] = [
  { label: "About", href: "/about" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Changelog", href: "/changelog" },
  { label: "Report a Bug", href: "/bug-report" },
];

const BUG_REPORT_HREF: Route = "/bug-report";

// The bug report form preselects the page the reporter was on.
function footerHref(href: Route, currentPath: string): Route {
  if (href !== BUG_REPORT_HREF || currentPath === BUG_REPORT_HREF) return href;
  return `/bug-report?from=${encodeURIComponent(currentPath)}`;
}

interface AppShellProps {
  currentPath: string;
  children: ReactNode;
}

export default function AppShell({ currentPath, children }: AppShellProps) {
  const { colorMode, setColorMode } = useTheme();

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100dvh",
        background: theme.bg,
        color: theme.text,
        transition: "background 0.35s ease, color 0.35s ease",
        overflowX: "hidden",
      }}
    >
      <a
        href="#main-content"
        className="skip-link"
        style={{ background: theme.accent }}
      >
        Skip to main content
      </a>

      <AppTopNav
        currentPath={currentPath}
        navLinks={NAV_LINKS}
        colorMode={colorMode}
        onColorModeChange={setColorMode}
      />

      <main id="main-content" className="page-shell">
        {children}
      </main>

      <footer
        style={{
          padding: "1.5rem 1.5rem 1.5rem 2.75rem",
          borderTop: `1px solid ${theme.border}`,
          background: theme.panel,
          marginTop: "auto",
          transition: "background 0.35s ease, border-color 0.35s ease",
        }}
      >
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <nav
            aria-label="Footer navigation"
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1.25rem",
              marginBottom: "1rem",
              paddingBottom: "1rem",
              borderBottom: `1px solid ${theme.border}`,
            }}
          >
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={footerHref(link.href, currentPath)}
                // Rarely followed, and on every page: not worth a server request each per visit.
                prefetch={false}
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  color: theme.accentText,
                  textDecoration: "none",
                }}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div
            style={{
              fontSize: "0.75rem",
              color: theme.muted,
              lineHeight: "1.6",
              fontWeight: 600,
            }}
          >
            <div style={{ marginBottom: "0.5rem", color: theme.text, fontWeight: 800 }}>
              MapleDoro: A Non-Commercial Fan Project
            </div>
            <p style={{ marginBottom: "0.5rem" }}>
              MapleDoro is a free, open-source tool created for the MapleStory
              community. This project is not affiliated with, endorsed, or
              supported by Nexon, Wizet, or any of their partners.
            </p>
            <p style={{ margin: 0 }}>
              MapleStory and all related assets, including but not limited to
              images, characters, and names, are the intellectual property and
              registered trademarks of Nexon. All rights reserved to their
              respective owners.
            </p>
          </div>
        </div>
      </footer>

      <ScrollToTopButton />
    </div>
  );
}
