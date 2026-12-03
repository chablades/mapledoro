"use client";

import DocsShell from "../../../features/docs/DocsShell";
import CombatPowerDoc from "../../../features/docs/combat-power/CombatPowerDoc";

export default function CombatPowerDocPage() {
  return <DocsShell activeHref="/docs/combat-power">{() => <CombatPowerDoc />}</DocsShell>;
}
