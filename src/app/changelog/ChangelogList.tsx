// A server component on purpose: a page's entries are sent as its HTML rather than as script.
// Each page of the list has its own address (/changelog, /changelog/2, ...), all built ahead
// of time.

import type { CSSProperties } from "react";
import type { Route } from "next";
import Link from "next/link";
import AppShell from "../../components/AppShell";
import { STATUS, type StatusKind } from "../../components/statusColors";
import { theme } from "../../components/themes";
import { CHANGELOG, CHANGELOG_PAGE_COUNT, ENTRIES_PER_PAGE, type ChangelogEntry } from "./entries";

const TYPE_LABEL: Record<ChangelogEntry["changes"][number]["type"], string> = {
  added: "Added",
  changed: "Changed",
  fixed: "Fixed",
};

const TYPE_STATUS: Record<ChangelogEntry["changes"][number]["type"], StatusKind> = {
  added: "success",
  changed: "info",
  fixed: "warning",
};

// Each date lists Added, then Changed, then Fixed, whatever order the entries
// were written in. The sort is stable, so the written order holds within a type.
const TYPE_ORDER = Object.keys(TYPE_LABEL);
const SORTED_CHANGELOG: ChangelogEntry[] = CHANGELOG.map((entry) => ({
  ...entry,
  changes: [...entry.changes].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)),
}));

const pageHref = (page: number) => (page === 1 ? "/changelog" : `/changelog/${page}`) as Route;

const pagerLinkStyle: CSSProperties = {
  border: `1px solid ${theme.border}`,
  borderRadius: "999px",
  background: theme.panel,
  color: theme.text,
  padding: "0.45rem 0.8rem",
  fontSize: "0.8rem",
  fontWeight: 800,
  textDecoration: "none",
};

/** Previous or Next: a link to that page, or the same pill dimmed at either end of the list. */
function PagerLink({ label, to }: { label: string; to: number | null }) {
  if (to === null) return <span aria-disabled="true" style={{ ...pagerLinkStyle, opacity: 0.45, cursor: "not-allowed" }}>{label}</span>;
  return <Link href={pageHref(to)} style={pagerLinkStyle}>{label}</Link>;
}

/** One page of the changelog, inside the app shell. */
export default function ChangelogList({ page }: { page: number }) {
  const firstEntry = (page - 1) * ENTRIES_PER_PAGE;
  const visibleEntries = SORTED_CHANGELOG.slice(firstEntry, firstEntry + ENTRIES_PER_PAGE);

  return (
    <AppShell currentPath="/changelog">
      <div className="page-content">
        <div className="page-container">
          <div className="page-title" style={{ color: theme.text }}>
            Changelog
          </div>
          <div className="page-subtitle" style={{ color: theme.muted }}>
            Notable updates to MapleDoro, newest first.
          </div>

          <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            {visibleEntries.map((entry) => (
              <div
                key={entry.date}
                className="fade-in panel-card"
                style={{
                  background: theme.panel,
                  border: `1px solid ${theme.border}`,
                  borderRadius: "14px",
                  padding: "1.25rem 1.5rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "0.75rem",
                    marginBottom: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ fontSize: "1.05rem", fontWeight: 800, color: theme.text }}>
                    {entry.date}
                  </div>
                </div>
                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                  }}
                >
                  {entry.changes.map((change) => (
                    <li
                      key={change.text}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.6rem",
                        fontSize: "0.88rem",
                        color: theme.text,
                        fontWeight: 400,
                        lineHeight: 1.6,
                      }}
                    >
                      <span
                        className="changelog-type-pill"
                        style={{
                          background: STATUS[TYPE_STATUS[change.type]].fill,
                          color: STATUS[TYPE_STATUS[change.type]].on,
                        }}
                      >
                        {TYPE_LABEL[change.type]}
                      </span>
                      <span>{change.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {CHANGELOG_PAGE_COUNT > 1 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                marginTop: "1rem",
                flexWrap: "wrap",
              }}
            >
              <div style={{ color: theme.muted, fontSize: "0.82rem", fontWeight: 700 }}>
                Showing {firstEntry + 1}-{Math.min(firstEntry + ENTRIES_PER_PAGE, CHANGELOG.length)} of {CHANGELOG.length}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <PagerLink label="Previous" to={page > 1 ? page - 1 : null} />
                <span style={{ color: theme.muted, fontSize: "0.82rem", fontWeight: 800 }}>
                  {page} / {CHANGELOG_PAGE_COUNT}
                </span>
                <PagerLink label="Next" to={page < CHANGELOG_PAGE_COUNT ? page + 1 : null} />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
