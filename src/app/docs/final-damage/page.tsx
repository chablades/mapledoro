"use client";

import DocsShell from "../../../features/docs/DocsShell";
import FinalDamageDoc from "../../../features/docs/final-damage/FinalDamageDoc";

export default function FinalDamageDocPage() {
  return <DocsShell activeHref="/docs/final-damage">{() => <FinalDamageDoc />}</DocsShell>;
}
