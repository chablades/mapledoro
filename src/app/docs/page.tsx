"use client";

import AppShell from "../../components/AppShell";
import DocsLanding from "../../features/docs/DocsLanding";

export default function DocsIndexPage() {
  return (
    <AppShell currentPath="/docs">
      <DocsLanding />
    </AppShell>
  );
}
