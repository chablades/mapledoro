"use client";

import { LinkRow, LinkRowPanel } from "../../components/LinkRow";
import { theme } from "../../components/themes";
import { DOC_SECTIONS, type DocPage } from "./docsNav";

/** What a page covers, in a line: its own section headings. */
function pageSummary(page: DocPage): string {
  return page.headings?.map((heading) => heading.title).join(", ") ?? "";
}

/** Docs landing: the same page as the Tools, Games and Guides landings, a panel per category
 *  with its pages listed inside. A page without a link yet is listed dimmed. */
export default function DocsLanding() {
  return (
    <div className="page-content">
      <div className="page-container">
        <h1 className="page-title" style={{ color: theme.text }}>
          Doro Docs
        </h1>
        <div className="page-subtitle" style={{ color: theme.muted }}>
          How MapleStory&apos;s numbers are calculated
        </div>
        <div className="fade-in" style={{ display: "grid", gap: "1.25rem" }}>
          {DOC_SECTIONS.map((section) => (
            <LinkRowPanel key={section.title} label={section.title}>
              {section.pages.map((page) => (
                <LinkRow
                  key={page.title}
                  href={page.href ?? "/docs"}
                  title={page.title}
                  description={pageSummary(page)}
                  disabled={!page.href}
                />
              ))}
            </LinkRowPanel>
          ))}
        </div>
      </div>
    </div>
  );
}
