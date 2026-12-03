"use client";

import Link from "next/link";
import { DOC_SECTIONS } from "./docsNav";

/** Docs landing: a block per category, its pages listed inside. */
export default function DocsLanding() {
  return (
    <>
      <header className="docs-landing-head">
        <h1 className="docs-title">Doro Docs</h1>
      </header>
      <div className="docs-blocks">
        {DOC_SECTIONS.map((section) => (
          <section key={section.title} className="docs-block">
            <h2>{section.title}</h2>
            <p>{section.summary}</p>
            <ul>
              {section.pages.map((p) => (
                <li key={p.title}>
                  {p.href ? (
                    <Link href={p.href}>{p.title}</Link>
                  ) : (
                    <span data-planned="true">
                      {p.title} <span className="docs-toc-soon">planned</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
