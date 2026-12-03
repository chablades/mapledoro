"use client";

import DocsShell from "../../../features/docs/DocsShell";
import DamageRangeDoc from "../../../features/docs/damage-range/DamageRangeDoc";

export default function DamageRangeDocPage() {
  return <DocsShell activeHref="/docs/damage-range">{() => <DamageRangeDoc />}</DocsShell>;
}
