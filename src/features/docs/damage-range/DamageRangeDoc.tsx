import { Formula, InlineTex, Table, type Cell } from "../docsParts";

const ATT_TEX = String.raw`\left\lfloor \text{Base Value} \times \left(1 + \tfrac{\text{\% Value}}{100}\right) \right\rfloor`;
const ATT_EXAMPLE_TEX = String.raw`\lfloor 2005 \times 1.13 \rfloor = 2265`;

const RANGE_TEX = String.raw`\begin{aligned} \Big\lfloor\, &\text{round}\left(\tfrac{\text{Weapon Constant} \times \text{Stat} \times \text{ATT}}{100}\right) \\ &\times \left(1 + \tfrac{\text{Damage}}{100}\right) \times \left(1 + \tfrac{\text{Final Damage}}{100}\right) \Big\rfloor \end{aligned}`;
const RANGE_EXAMPLE_TEX = String.raw`\begin{aligned} &\text{round}\left(\tfrac{1.3 \times 200000 \times 4000}{100}\right) = 10400000 \\ &\lfloor 10400000 \times 1.5 \times 1.2 \rfloor = 18720000 \end{aligned}`;

const STAT_ROWS: Cell[][] = [
  ["Most classes", { tex: String.raw`4 \times \text{Main Stat} + \text{Secondary Stat}` }],
  ["Dual Blade, Shadower, Cadena", { tex: String.raw`4 \times \text{LUK} + \text{DEX} + \text{STR}` }],
  ["Xenon", { tex: String.raw`3.5 \times (\text{STR} + \text{DEX} + \text{LUK})` }],
  [
    "Demon Avenger",
    {
      tex: String.raw`\left\lfloor \dfrac{\text{Pure HP}}{3.5} \right\rfloor + 0.8 \times \left\lfloor \dfrac{\text{HP} - \text{Pure HP}}{3.5} \right\rfloor + \text{STR}`,
      after: 'Pure HP is the "Basic" line in the HP tooltip. Some characters have 125 more than others at the same level.',
    },
  ],
];

export default function DamageRangeDoc() {
  return (
    <>
      <h1 className="docs-title">Attack Power and Damage Range</h1>

      <div className="docs-stage-heading" id="attack-power">
        <h2>Attack Power / Magic ATT</h2>
      </div>
      <Formula tex={ATT_TEX} />
      <div className="docs-prose">
        <p>
          <strong>Example:</strong> 2,005 Base Value and 13% Value: <InlineTex tex={ATT_EXAMPLE_TEX} />
        </p>
      </div>

      <div className="docs-stage-heading" id="damage-range">
        <h2>Damage Range</h2>
      </div>
      <Formula tex={RANGE_TEX} />
      <div className="docs-prose">
        <p>Your Weapon Constant is in the Damage Range tooltip. Magicians use Magic ATT.</p>
        <p>
          <strong>Example:</strong> 1.3 Weapon Constant, 200,000 Stat, 4,000 ATT, 50% Damage and 20% Final Damage:
        </p>
      </div>
      <Formula tex={RANGE_EXAMPLE_TEX} />

      <div className="docs-stage-heading" id="stat">
        <h2>Stat</h2>
      </div>
      <Table head={["Class", "Stat"]} rows={STAT_ROWS} stack />
    </>
  );
}
