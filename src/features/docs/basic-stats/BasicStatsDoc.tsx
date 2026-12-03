import { Formula, InlineTex, Table } from "../docsParts";

const STAT_TEX = String.raw`\begin{aligned} &\left\lfloor \text{Base Value} \times \left(1 + \tfrac{\text{\% Value}}{100}\right) \right\rfloor \\ &+ \text{\% Value Not Applied} \end{aligned}`;
const EXAMPLE_TEX = String.raw`\lfloor 2505 \times 1.5 \rfloor + 5000 = 8757`;

const PART_ROWS = [
  ["Base Value", "AP, gear, skills, Legion, Legion Artifact, Champion Insignia"],
  ["% Value", "Gear, skills, Hyper Stats (HP only)"],
  ["% Value Not Applied", "Arcane and Sacred Symbols, Hyper Stats (except HP), HEXA Stat, Inner Ability, Legion"],
] as const;

export default function BasicStatsDoc() {
  return (
    <>
      <h1 className="docs-title">Basic Stats</h1>
      <div className="docs-prose">
        <p>For STR, DEX, INT, LUK and HP.</p>
      </div>

      <div className="docs-stage-heading" id="formula">
        <h2>Formula</h2>
      </div>
      <Formula tex={STAT_TEX} />
      <div className="docs-prose">
        <p>
          <strong>Example:</strong> 2,505 Base Value, 50% Value and 5,000 % Value Not Applied:{" "}
          <InlineTex tex={EXAMPLE_TEX} />
        </p>
      </div>

      <div className="docs-stage-heading" id="parts">
        <h2>What goes where</h2>
      </div>
      <Table head={["Part", "Comes from"]} rows={PART_ROWS} />
    </>
  );
}
