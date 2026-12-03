/*
  Doro Docs registry: the landing page, the sidebar and each page's version line read this.
  A page without `href` is planned: listed (muted) but not linked yet.
*/
import type { Route } from "next";

interface DocHeading {
  id: string;
  title: string;
}

export interface DocPage {
  title: string;
  href?: Route;
  /** Game version the page was written against, and the date it was last checked. */
  version?: string;
  updated?: string;
  /** In-page sections, listed under the page in the sidebar while it is open. */
  headings?: DocHeading[];
}

interface DocSection {
  title: string;
  summary: string;
  pages: DocPage[];
}

export const DOC_SECTIONS: DocSection[] = [
  {
    title: "Character stats",
    summary: "How the stat window's numbers are calculated.",
    pages: [
      {
        title: "Combat Power",
        href: "/docs/combat-power",
        version: "v272",
        updated: "2026-12-03",
        headings: [
          { id: "formula", title: "Formula" },
          { id: "included", title: "What's included" },
          { id: "breakdown", title: "Breakdown" },
          { id: "caveats", title: "Caveats" },
          { id: "sources", title: "Sources" },
        ],
      },
      {
        title: "Basic Stats",
        href: "/docs/basic-stats",
        version: "v272",
        updated: "2026-12-03",
        headings: [
          { id: "formula", title: "Formula" },
          { id: "parts", title: "What goes where" },
        ],
      },
      {
        title: "Attack Power and Damage Range",
        href: "/docs/damage-range",
        version: "v272",
        updated: "2026-12-03",
        headings: [
          { id: "attack-power", title: "Attack Power / Magic ATT" },
          { id: "damage-range", title: "Damage Range" },
          { id: "stat", title: "Stat" },
        ],
      },
      {
        title: "Final Damage",
        href: "/docs/final-damage",
        version: "v272",
        updated: "2026-12-03",
        headings: [
          { id: "formula", title: "Formula" },
          { id: "sources", title: "Sources" },
        ],
      },
    ],
  },
];

export function findDocPage(href: Route): DocPage | undefined {
  for (const section of DOC_SECTIONS) {
    const page = section.pages.find((p) => p.href === href);
    if (page) return page;
  }
  return undefined;
}
