"use client";

import DocsShell from "../../features/docs/DocsShell";
import DocsLanding from "../../features/docs/DocsLanding";

export default function DocsIndexPage() {
  return (
    <DocsShell activeHref="/docs" showNav={false}>
      {() => <DocsLanding />}
    </DocsShell>
  );
}
