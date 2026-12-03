"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import AppShell from "../../components/AppShell";
import type { AppTheme } from "../../components/themes";
import { formatShortDate } from "../tools/date";
import { DOC_SECTIONS, findDocPage, type DocPage } from "./docsNav";

// Docs shape lives in globals.css (`.docs-*`); the theme colors reach it as custom properties.
function themeVars(theme: AppTheme): CSSProperties {
  return {
    "--docs-text": theme.text,
    "--docs-muted": theme.muted,
    "--docs-border": theme.border,
    "--docs-panel": theme.panel,
    "--docs-accent": theme.accent,
    "--docs-accent-soft": theme.accentSoft,
    "--docs-accent-text": theme.accentText,
  } as CSSProperties;
}

function NavPage({ page, active }: { page: DocPage; active: boolean }) {
  if (!page.href) {
    return <span className="docs-nav-link" data-planned="true">{page.title}</span>;
  }
  return (
    <>
      <Link href={page.href} className="docs-nav-link" aria-current={active ? "page" : undefined}>
        {page.title}
      </Link>
      {active && page.headings && (
        <ul className="docs-nav-toc">
          {page.headings.map((h) => (
            <li key={h.id}>
              <a href={`#${h.id}`}>{h.title}</a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FoldIcon({ open }: { open: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6h8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      {!open && <path d="M6 2v8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />}
    </svg>
  );
}

// A category tree: each section folds open and shut, and the one holding the current page
// starts open.
function DocsNav({ activeHref }: { activeHref: Route }) {
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(DOC_SECTIONS.filter((s) => s.pages.some((p) => p.href === activeHref)).map((s) => s.title)),
  );
  const toggle = (title: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  // Phones only: the tree starts folded behind a Contents button so the article comes first.
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <nav aria-label="Docs" className="docs-nav" data-mobile-open={mobileOpen}>
      <div className="docs-nav-top">
        <Link href="/docs" className="docs-nav-home">
          Doro Docs
        </Link>
        <button
          type="button"
          className="docs-nav-mobile-toggle"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          Contents
          <FoldIcon open={mobileOpen} />
        </button>
      </div>
      <ul className="docs-nav-tree">
        {DOC_SECTIONS.map((section) => {
          const isOpen = open.has(section.title);
          return (
            <li key={section.title}>
              <button
                type="button"
                className="docs-nav-section"
                aria-expanded={isOpen}
                onClick={() => toggle(section.title)}
              >
                {section.title}
                <FoldIcon open={isOpen} />
              </button>
              {isOpen && (
                <ul className="docs-nav-pages">
                  {section.pages.map((page) => (
                    <li key={page.title}>
                      <NavPage page={page} active={page.href === activeHref} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DocMeta({ page }: { page: DocPage }) {
  if (!page.version && !page.updated) return null;
  return (
    <div className="docs-meta">
      {page.version && <span>{page.version}</span>}
      {page.updated && <span>Updated {formatShortDate(Date.parse(`${page.updated}T00:00:00Z`))}</span>}
    </div>
  );
}

const READABLE_PAGES = DOC_SECTIONS.flatMap((s) => s.pages).filter(
  (p): p is DocPage & { href: Route } => p.href !== undefined,
);

// Previous and next page, in the sidebar's order.
function DocPager({ activeHref }: { activeHref: Route }) {
  const index = READABLE_PAGES.findIndex((p) => p.href === activeHref);
  if (index === -1) return null;
  const prev = index > 0 ? READABLE_PAGES[index - 1] : undefined;
  const next = READABLE_PAGES.at(index + 1);
  return (
    <nav aria-label="Previous and next page" className="docs-pager">
      {prev && (
        <Link href={prev.href} className="docs-pager-link">
          <small>Previous</small>
          {prev.title}
        </Link>
      )}
      {next && (
        <Link href={next.href} className="docs-pager-link" data-side="next">
          <small>Next</small>
          {next.title}
        </Link>
      )}
    </nav>
  );
}

interface DocsShellProps {
  activeHref: Route;
  /** The landing page is itself the contents, so it hides the sidebar. */
  showNav?: boolean;
  children: (theme: AppTheme) => ReactNode;
}

export default function DocsShell({ activeHref, showNav = true, children }: DocsShellProps) {
  const page = findDocPage(activeHref);
  return (
    <AppShell currentPath="/docs">
      {({ theme }) => (
        <div className="page-content">
          <div className={showNav ? "docs-layout" : "docs-layout docs-layout-wide"} style={themeVars(theme)}>
            {showNav && <DocsNav activeHref={activeHref} />}
            <article className="docs-article fade-in">
              {page && <DocMeta page={page} />}
              {children(theme)}
              <DocPager activeHref={activeHref} />
            </article>
          </div>
        </div>
      )}
    </AppShell>
  );
}
