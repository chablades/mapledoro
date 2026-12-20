"use client";

import AppShell from "../../components/AppShell";
import BugReportWorkspace from "../../features/bug-report/BugReportWorkspace";

export default function BugReportPage() {
  return (
    <AppShell currentPath="/bug-report">
      <BugReportWorkspace />
    </AppShell>
  );
}
