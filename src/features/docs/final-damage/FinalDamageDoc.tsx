import { Formula, InlineTex, Table } from "../docsParts";

const FD_TEX = String.raw`\left(1 + \tfrac{\text{Source 1}}{100}\right) \times \left(1 + \tfrac{\text{Source 2}}{100}\right) \times \dots - 1`;
const EXAMPLE_TEX = String.raw`1.2 \times 1.1 - 1 = 32\%`;

const SOURCE_ROWS = [
  ["Class skills", "Depends on your class"],
  ["Genesis or Destiny Weapon", "10%"],
  ["Ruin Force Shield or Astra Infusion", "10% (Demon Slayer and Demon Avenger)"],
  ["Heroic worlds", "15% at Lv. 1, 20% at 100, 25% at 150, 35% at 200, 45% at 250"],
] as const;

export default function FinalDamageDoc() {
  return (
    <>
      <h1 className="docs-title">Final Damage</h1>
      <div className="docs-prose">
        <p>Final Damage sources multiply each other.</p>
      </div>

      <div className="docs-stage-heading" id="formula">
        <h2>Formula</h2>
      </div>
      <Formula tex={FD_TEX} />
      <div className="docs-prose">
        <p>
          <strong>Example:</strong> 20% from class skills and 10% from a Genesis Weapon: <InlineTex tex={EXAMPLE_TEX} />
        </p>
      </div>

      <div className="docs-stage-heading" id="sources">
        <h2>Sources</h2>
      </div>
      <Table head={["Source", "Final Damage"]} rows={SOURCE_ROWS} />
    </>
  );
}
