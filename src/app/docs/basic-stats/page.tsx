"use client";

import DocsShell from "../../../features/docs/DocsShell";
import BasicStatsDoc from "../../../features/docs/basic-stats/BasicStatsDoc";

export default function BasicStatsDocPage() {
  return <DocsShell activeHref="/docs/basic-stats">{() => <BasicStatsDoc />}</DocsShell>;
}
