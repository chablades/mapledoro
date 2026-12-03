import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo, type KeyboardEvent, type ReactNode } from "react";
import { ItemIcon, NpcSprite, SkillIcon } from "../../../components/ResourceImage";
import { InlineTex, Table, type Cell } from "../docsParts";

// Maple Administrator (npc 9010000), quoting the first page of her in-game Combat Power explanation.
export function AdminQuote() {
  return (
    <figure className="docs-admin">
      <NpcSprite id="9010000" size={150} alt="Maple Administrator" className="docs-admin-sprite" />
      <blockquote className="docs-admin-bubble">
        <p className="docs-admin-heading">What is Combat Power?</p>
        <p>
          Combat Power is a number that represents the character&apos;s overall growth, excluding factors that differ
          depending on the character&apos;s job, so that you can conveniently compare the growth level with other
          characters.
        </p>
        <p>
          Unlike Damage Range, comparison with other characters is possible, but please be aware that these numbers
          are different from the actual character&apos;s damage calculation.
        </p>
        <footer>– Maple Administrator</footer>
      </blockquote>
    </figure>
  );
}

export type RefTab = "stat" | "attack" | "damage" | "fd" | "class";

// Clickable parts carry data-tab (KaTeX \htmlData, needs trust); clicks are caught on the wrapper.
const TERM_TEX: Record<string, { tab: RefTab; tex: string }> = {
  stat: { tab: "stat", tex: String.raw`\text{Stat}` },
  attack: { tab: "attack", tex: String.raw`\text{Attack}` },
  dmg: { tab: "damage", tex: String.raw`\left(1 + \tfrac{\text{Damage} + \text{Boss}}{100}\right)` },
  crit: { tab: "damage", tex: String.raw`\left(1.35 + \tfrac{\text{Critical Damage}}{100}\right)` },
  fd: { tab: "fd", tex: String.raw`\text{Final Damage}` },
  cls: { tab: "class", tex: String.raw`\text{Class factor}` },
};

// Two line breaks: 2 rows on wide screens, 4 on phones (CSS shows one), so it never scrolls.
const LAYOUTS = {
  wide: [["stat", "attack", "dmg"], ["crit", "fd", "cls"]],
  narrow: [["stat", "attack"], ["dmg"], ["crit"], ["fd", "cls"]],
};

function formulaHtml(active: RefTab, rows: string[][], ownLine = false): string {
  const term = (key: string) => {
    const t = TERM_TEX[key];
    const cls = t.tab === active ? "docs-cp-term is-active" : "docs-cp-term";
    return String.raw`\htmlData{tab=${t.tab}}{\htmlClass{${cls}}{${t.tex}}}`;
  };
  const lines = rows.map((row, i) => (i === 0 ? String.raw`0.01 \times ` : String.raw`\times `) + row.map(term).join(String.raw` \times `));
  // On phones "Combat Power =" gets its own line, so the rest of the formula has the full width.
  const tex = ownLine
    ? String.raw`\begin{aligned} &\text{Combat Power} = \\ &\Big\lfloor\, ${lines.join(String.raw` \\ &\quad `)} \,\Big\rfloor \end{aligned}`
    : String.raw`\begin{aligned} \text{Combat Power} = \Big\lfloor\, &${lines.join(String.raw` \\ &`)} \,\Big\rfloor \end{aligned}`;
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: true, trust: true, strict: false });
  // Each clickable part becomes a focusable button, so the formula works by keyboard too.
  return html.replaceAll('data-tab="', 'role="button" tabindex="0" data-tab="');
}

export function FormulaBar({ active, onPick }: { active: RefTab; onPick: (tab: RefTab) => void }) {
  const wide = useMemo(() => formulaHtml(active, LAYOUTS.wide), [active]);
  const narrow = useMemo(() => formulaHtml(active, LAYOUTS.narrow, true), [active]);
  const pickFrom = (target: EventTarget) => {
    const tab = (target as HTMLElement).closest<HTMLElement>("[data-tab]")?.dataset.tab;
    if (tab) onPick(tab as RefTab);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    pickFrom(e.target);
  };
  return (
    // The buttons live inside KaTeX's HTML, so clicks and keys are handled here, on their wrapper.
    <div className="docs-cp-formula" role="presentation" onClick={(e) => pickFrom(e.target)} onKeyDown={onKeyDown}>
      <div className="docs-formula docs-cp-wide" dangerouslySetInnerHTML={{ __html: wide }} />
      <div className="docs-formula docs-cp-narrow" dangerouslySetInnerHTML={{ __html: narrow }} />
    </div>
  );
}

const TABS: { id: RefTab; label: string }[] = [
  { id: "stat", label: "Stat" },
  { id: "attack", label: "Attack" },
  { id: "damage", label: "Damage and Critical Damage" },
  { id: "fd", label: "Final Damage" },
  { id: "class", label: "Class factor" },
];

export function RefTabs({ active, onPick }: { active: RefTab; onPick: (tab: RefTab) => void }) {
  return (
    <div className="docs-tabs" role="tablist" aria-label="Combat Power breakdown">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`cp-tab-${t.id}`}
          aria-selected={active === t.id}
          aria-controls="cp-panel"
          className="docs-tab"
          onClick={() => onPick(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

type Icon = { kind: "skill" | "item"; id: string; name: string };

interface CountItem {
  text: string;
  note?: string;
  icons?: Icon[];
}

// Icons only where the game has one for that exact thing. Ids from manifests/v272 skill.json / item.json.
const COUNTED: CountItem[] = [
  { text: "AP", note: "your base stats" },
  { text: "Equipment", note: "potentials, flames, Star Force, and scrolls on Interactive worlds" },
  { text: "Arcane and Sacred Symbols, Inner Ability, Hyper Stats and HEXA Stats" },
  { text: "Traits", note: "only Willpower's Max HP, for Demon Avengers" },
  { text: "Legion", note: "member bonuses, stat bonuses, artifacts and champions" },
  {
    text: "Familiars and Titles",
    icons: [
      { kind: "skill", id: "80011951", name: "Summon Familiars" },
      { kind: "item", id: "03700339", name: "Root Abyss Master" },
    ],
  },
  {
    text: "Arrows, throwing stars and bullets",
    note: "the ones in use",
    icons: [
      { kind: "item", id: "02060000", name: "Arrow for Bow" },
      { kind: "item", id: "02070000", name: "Subi Throwing-Stars" },
      { kind: "item", id: "02330000", name: "Bullet" },
    ],
  },
  {
    text: "Blessing of the Fairy or Empress's Blessing",
    note: "the higher one, KMS classes only",
    icons: [
      { kind: "skill", id: "0000012", name: "Blessing of the Fairy" },
      { kind: "skill", id: "0000073", name: "Empress's Blessing" },
    ],
  },
  {
    text: "Pet skills",
    note: "Interactive worlds only, like Dream Luna and Butterfly Garden",
    icons: [
      { kind: "skill", id: "80000550", name: "Dream Luna" },
      { kind: "skill", id: "80000643", name: "Butterfly Garden Light" },
    ],
  },
  {
    text: "Event skills",
    note: "like Beyond Burning",
    icons: [{ kind: "skill", id: "80000940", name: "Beyond Burning" }],
  },
  {
    text: "Star Force Conversion",
    note: "Xenon and Demon Avenger",
    icons: [{ kind: "skill", id: "30010232", name: "Star Force Conversion" }],
  },
  {
    text: "Tanadian Ruin or Decisive Willpower",
    note: "the Genesis or Destiny Weapon's 10% Final Damage",
    icons: [
      { kind: "skill", id: "80002632", name: "Tanadian Ruin" },
      { kind: "skill", id: "80003873", name: "Decisive Willpower" },
    ],
  },
  {
    text: "Ruin Force Shield",
    note: "10% Final Damage for Demon Slayers and Demon Avengers",
    icons: [{ kind: "item", id: "01099015", name: "Ruin Force Shield" }],
  },
  {
    text: "Heroic bonuses",
    note: "+5 ATT / Magic ATT and +200 HP, plus Final Damage that scales with level",
    icons: [{ kind: "skill", id: "80000186", name: "Heroic" }],
  },
];

const LEFT_OUT: CountItem[] = [
  { text: "Your class's skills", note: "nothing from your passives, actives or Hyper Skills counts" },
  {
    text: "Link skills, guild skills and Will of the Alliance",
    icons: [{ kind: "skill", id: "0000190", name: "Will of the Alliance" }],
  },
  { text: "Buffs and consumables" },
  { text: "Level, Arcane Power and Sacred Power" },
  {
    text: "Every other stat window line",
    // In the stat window's own order, read row by row.
    note: "Damage Range, Ignore Defense, Normal Enemy Damage, Critical Rate, Cooldown Reduction, Buff Duration, Cooldown Not Applied, Ignore Elemental Resistance, Additional Status Damage, Summons Duration Increase",
  },
  {
    text: "Astra Infusion",
    note: "the Astra Force Shield's 10% Final Damage",
    icons: [{ kind: "skill", id: "80004098", name: "Astra Infusion" }],
  },
  {
    text: "Astra Hourglass",
    note: "Zero's Astra secondary, its Boss Damage",
    icons: [{ kind: "item", id: "01723700", name: "Astra Hourglass" }],
  },
];

function CountRow({ item }: { item: CountItem }) {
  return (
    <li>
      <span className="docs-count-text">
        {item.text}
        {item.note && <small>{item.note}</small>}
      </span>
      {item.icons && (
        <span className="docs-count-icons">
          {item.icons.map((icon) =>
            icon.kind === "skill" ? (
              <SkillIcon key={icon.id} id={icon.id} size={28} alt={icon.name} />
            ) : (
              <ItemIcon key={icon.id} id={icon.id} size={28} alt={icon.name} />
            ),
          )}
        </span>
      )}
    </li>
  );
}

export function WhatCounts() {
  return (
    <div className="docs-count-cols">
      <div>
        <h3>Included</h3>
        <ul className="docs-count-list">
          {COUNTED.map((item) => (
            <CountRow key={item.text} item={item} />
          ))}
        </ul>
      </div>
      <div>
        <h3>Excluded</h3>
        <ul className="docs-count-list" data-tone="no">
          {LEFT_OUT.map((item) => (
            <CountRow key={item.text} item={item} />
          ))}
        </ul>
      </div>
    </div>
  );
}

const STAT_ROWS: Cell[][] = [
  ["Most classes", { tex: String.raw`4 \times \text{Main Stat} + \text{Secondary Stat}` }],
  ["Dual Blade, Shadower, Cadena", { tex: String.raw`4 \times \text{LUK} + \text{DEX} + \text{STR}` }],
  [
    "Xenon",
    {
      tex: String.raw`2.975 \times (\text{STR} + \text{DEX} + \text{LUK})`,
      after: "lower above 8.5M Combat Power, see Class factor",
    },
  ],
  [
    "Demon Avenger",
    {
      tex: String.raw`{0.75 \times \left(\dfrac{\text{Pure HP}}{3.5} + 0.8 \times \dfrac{\text{HP} - \text{Pure HP}}{3.5} + \text{STR}\right)}`,
    },
  ],
];

function StatPanel() {
  return (
    <>
      <Table head={["Class", "Stat"]} rows={STAT_ROWS} stack />

      <h3 className="docs-panel-heading">Getting each stat</h3>
      <p className="docs-panel-note docs-panel-lead">
        Your stat window&apos;s totals include what your skills add, so work out each stat in your class&apos;s row
        from its hover tooltip instead:
      </p>
      <ol className="docs-steps">
        <li>
          Hover the stat in your stat window. The three totals at the top, under <strong>[Applied Value]</strong>,
          are what you start from.
        </li>
        <li>
          Take <strong>Base Value</strong> and subtract the Skills and Usable Item lines in the{" "}
          <strong>[Base Value]</strong> section.
        </li>
        <li>
          <AddBack
            items={[
              ["Xenon and Demon Avenger", <>Star Force Conversion</>],
              ["Demon Avengers on Heroic", <>+200 HP</>],
            ]}
          />
        </li>
        <li>
          Take <strong>% Value</strong> and subtract the Skills line in the <strong>[% Value]</strong> section, if
          there is one.
        </li>
        <li>Multiply the two, then round down.</li>
        <li>
          Add <strong>% Value Not Applied</strong>, minus the Skills line in the{" "}
          <strong>[% Value Not Applied]</strong> section, if there is one.
        </li>
      </ol>
      <ExampleSteps
        intro={<>a Dawn Warrior&apos;s STR.</>}
        steps={[
          ["Step 2", <>Base Value 2,505 − 400 Skills = 2,105</>],
          ["Step 3", <>nothing to add back (not a Xenon or Demon Avenger)</>],
          ["Step 4", <>% Value 65%, with no Skills line to subtract</>],
          ["Step 5", <>2,105 × 1.65 = 3,473.25, rounded down to 3,473</>],
          ["Step 6", <>+ 500 % Value Not Applied = <strong>3,973</strong></>],
        ]}
      />
      <p className="docs-panel-note">
        Demon Avengers: Pure HP is the &quot;Basic&quot; line in the HP tooltip.
      </p>
    </>
  );
}

const BOW_ROWS = [
  ["Destiny", 250, 349],
  ["Genesis", 200, 318],
  ["Arcane Umbra, Zero Type 9", 200, 276],
  ["AbsoLab, Challenger's, Zero Type 7–8", "160 to 180", 192],
  ["Fafnir", 150, 160],
  ["Utgard", 140, 115],
  ["Zakum's Poisonic", 110, 102],
  ["Frozen", 100, 115],
] as const;

const BAND_ROWS = [
  ["0-9", 15],
  ["10-19", 28],
  ["20-29", 35],
  ["30-39", 45],
  ["40-49", 55],
  ["50-59", 65],
  ["60-69", 75],
  ["70-79", 80],
  ["80-89", 85],
  ["90-99", 90],
  ["100-109", 95],
  ["110-119", 100],
  ["120-129", 105],
  ["130-139", 110],
  ["140-149", 115],
] as const;

// Weapon ATT per star from 16 up, by weapon level (maplestorywiki Star Force stat tables). Lv. 250 has no
// per-star source; only its 123 total for stars 16 to 22 is verified, and the page states that instead.
const STAR_ROWS: Cell[][] = [
  ["16", 8, 9, 13],
  ["17", 8, 9, 13],
  ["18", 9, 10, 14],
  ["19", 10, 11, 14],
  ["20", 11, 12, 15],
  ["21", 12, 13, 16],
  ["22", 13, 14, 17],
];

// Flame ATT % of base. Boss weapons: (level ÷ 40 rounded down + 1) × tier × 1.1^(tier − 3), tiers 3 to 7.
// Other weapons: (level ÷ 40 rounded down + 1) × tier × 1.1^(tier − 1), tiers 1 to 5. Kept to 3 decimals so the
// rounded-up bow flame comes out right.
const FLAME_ROWS: Cell[][] = [
  ["3", "12%", "15%", "18%", "21%"],
  ["4", "17.6%", "22%", "26.4%", "30.8%"],
  ["5", "24.2%", "30.25%", "36.3%", "42.35%"],
  ["6", "31.944%", "39.93%", "47.916%", "55.902%"],
  ["7", "40.995%", "51.244%", "61.492%", "71.741%"],
];

const FLAME_OTHER_ROWS: Cell[][] = [
  ["1", "1%", "2%", "3%", "4%"],
  ["2", "2.2%", "4.4%", "6.6%", "8.8%"],
  ["3", "3.63%", "7.26%", "10.89%", "14.52%"],
  ["4", "5.324%", "10.648%", "15.972%", "21.296%"],
  ["5", "7.321%", "14.641%", "21.962%", "29.282%"],
];

function AttackPanel() {
  return (
    <>
      <p className="docs-panel-note docs-panel-lead">
        Combat Power swaps your weapon for a <strong>bow</strong> of the same set. Your stars and flame tier stay the
        same, but their ATT is recalculated on the bow. Scrolls carry over as they are. For magicians, every ATT below means
        Magic ATT.
      </p>
      <p className="docs-panel-note docs-panel-lead">
        Bow Master, Pathfinder, Wind Archer, Mercedes, Kain, Shadower, Dual Blade, Cadena, Khali and Hoyoung weapons
        already have the bow&apos;s ATT, so they do not need the swap.
      </p>

      <h3 className="docs-panel-heading">1. The bow swap</h3>
      <p className="docs-panel-note docs-panel-lead">
        The swap needs the bow&apos;s total: its base + your scroll ATT (Interactive only) + your stars + your
        flame. If your weapon&apos;s set has its own bow, that bow&apos;s ATT is the base. Use the weapon&apos;s
        original level, not the flame-reduced one. Some common sets:
      </p>
      <div className="docs-panel-tables">
        <div>
          <h3>Weapon sets</h3>
          <Table head={["Set", "Level", "Bow ATT"]} rows={BOW_ROWS} />
        </div>
        <div>
          <h3>Weapons with no matching bow</h3>
          <Table head={["Level", "Bow ATT"]} rows={BAND_ROWS} />
        </div>
      </div>
      <p className="docs-panel-note">
        <strong>Lv. 150 weapons with no matching bow</strong> work differently. Instead of a table value, find the Fafnir weapon of
        the same type as yours and subtract 160 from its ATT. Subtract that from your weapon&apos;s base ATT, and use the
        result as the bow&apos;s base. Then do the stars and flame below as usual.
      </p>
      <p className="docs-panel-note">
        <strong>Example:</strong> Cursed Kaiserium is a two-handed sword with 250 base ATT. The Fafnir two-handed sword has 171 ATT, and
        171 − 160 = 11, so the bow&apos;s base is 250 − 11 = <strong>239</strong>.
      </p>
      <p className="docs-panel-note docs-panel-lead">Then work out your stars and flame on the bow:</p>
      <ol className="docs-steps">
        <li>
          <strong>Stars 1 to 15:</strong> start from the bow&apos;s base + scroll ATT. Each star adds your current total ÷
          50, rounded down, + 1.
        </li>
        <li>
          <strong>Stars 16 to 22:</strong> a flat amount per star, from the table below.
        </li>
        <li>
          <strong>Flame:</strong> find your flame&apos;s tier in the flame tables below (your weapon&apos;s flame ATT ÷
          its base ATT gives the %, and it will match one of the two tables). Multiply the bow&apos;s base by that tier&apos;s %, then round up.
        </li>
      </ol>
      <div className="docs-panel-tables">
        <div>
          <h3>Stars 16 to 22 (per star)</h3>
          <Table head={["Star", "Lv. 150", "Lv. 160", "Lv. 200"]} rows={STAR_ROWS} />
          <p className="docs-panel-note">At Lv. 250 (Destiny weapons), stars 16 to 22 add 123 in total.</p>
        </div>
        <div>
          <h3>Flame %, boss weapons</h3>
          <Table head={["Tier", "Lv. 150", "Lv. 160", "Lv. 200", "Lv. 250"]} rows={FLAME_ROWS} />
        </div>
        <div>
          <h3>Flame %, other weapons</h3>
          <Table head={["Tier", "Lv. 0", "Lv. 40", "Lv. 80", "Lv. 120"]} rows={FLAME_OTHER_ROWS} />
        </div>
      </div>
      <ExampleSteps
        intro={<>a Genesis Energy Chain (Lv. 200) with 643 ATT: 255 base + 72 scroll + 223 from 22 stars + 93 flame. Its bow starts at 318 base + 72 scroll = 390.</>}
        steps={[
          ["Stars 1 to 15", <>+144 (390 → 534)</>],
          ["Stars 16 to 22", <>+102</>],
          ["Flame", <>93 ÷ 255 = 36.47%, tier 5 at Lv. 200. 318 × 36.3% = 115.4, rounded up to 116</>],
          ["Bow total", <>318 + 72 + 144 + 102 + 116 = <strong>752</strong></>],
        ]}
      />

      <h3 className="docs-panel-heading">2. Getting your Attack</h3>
      <ol className="docs-steps">
        <li>
          Hover Attack Power or Magic ATT in your stat window, whichever your class uses. The two totals at the top,
          under <strong>[Applied Value]</strong>, are what you start from.
        </li>
        <li>
          Take <strong>Base Value</strong> and subtract the Skills and Usable Item lines in the <strong>[Base Value]</strong>{" "}
          section.
        </li>
        <li>
          <AddBack
            items={[
              ["KMS classes", <>the higher of Blessing of the Fairy or Empress&apos;s Blessing</>],
              ["Pet skills", <>their ATT</>],
              ["Throwing stars, arrows or bullets in use", <>their ATT</>],
              ["Characters on Heroic", <>+5 ATT</>],
            ]}
          />
        </li>
        <li>
          <strong>Swap:</strong> from that, subtract your weapon&apos;s total ATT and add the bow&apos;s total from part 1.
        </li>
        <li>
          Take <strong>% Value</strong> and subtract the Skills line in the <strong>[% Value]</strong> section.
        </li>
        <li>Multiply the two, then round down.</li>
      </ol>
      <ExampleSteps
        intro={<>a Xenon (Interactive world) with the weapon from part 1, whose bow total is 752.</>}
        steps={[
          ["Step 2", <>Base Value 3,000 − 250 Skills = 2,750</>],
          ["Step 3", <>+ 30 from Empress&apos;s Blessing + 24 from pet skills = 2,804</>],
          ["Step 4", <>2,804 − 643 weapon + 752 bow = 2,913</>],
          ["Step 5", <>% Value 120%, with no Skills line to subtract</>],
          ["Step 6", <>2,913 × 2.20 = 6,408.6, rounded down to <strong>6,408</strong></>],
        ]}
      />
    </>
  );
}

const DAMAGE_EXAMPLE_TEX = String.raw`1 + \tfrac{120}{100} = 2.2`;
const CRIT_EXAMPLE_TEX = String.raw`1.35 + \tfrac{50}{100} = 1.85`;
// An "Add back:" step: one line per case as [who, what].
function AddBack({ items }: { items: [string, ReactNode][] }) {
  return (
    <>
      Add back:
      <ul>
        {items.map(([who, what]) => (
          <li key={who}>
            <strong>{who}:</strong> {what}
          </li>
        ))}
      </ul>
    </>
  );
}

// Worked example: an intro line, then one line per step as [label, content].
function ExampleSteps({ intro, steps }: { intro: ReactNode; steps: [string, ReactNode][] }) {
  return (
    <>
      <p className="docs-panel-note">
        <strong>Example:</strong> {intro}
      </p>
      <ul className="docs-example-steps">
        {steps.map(([label, content]) => (
          <li key={label}>
            <strong>{label}:</strong> {content}
          </li>
        ))}
      </ul>
    </>
  );
}

function DamagePanel() {
  return (
    <>
      <h3 className="docs-panel-heading docs-panel-heading-first">Damage + Boss Damage</h3>
      <ol className="docs-steps">
        <li>Hover Damage and Boss Damage in your stat window.</li>
        <li>Take the total of each one from your stat window and subtract its Skills and Usable Item lines.</li>
        <li>
          <AddBack
            items={[
              ["Event skills", <>their Damage / Boss Damage</>],
            ]}
          />
        </li>
        <li>Add the two together.</li>
      </ol>
      <ExampleSteps
        intro={<>a Paladin.</>}
        steps={[
          ["Step 2", <>Damage 50% − 30% Skills = 20%. Boss Damage 100%, with no Skills line to subtract</>],
          ["Step 3", <>no event skills</>],
          ["Step 4", <>20% + 100% = <strong>120%</strong>. In the Combat Power formula at the top: <InlineTex tex={DAMAGE_EXAMPLE_TEX} /></>],
        ]}
      />
      <p className="docs-panel-note">
        Zero counts only one weapon&apos;s Boss Damage (its 30% and any Boss Damage from its flame), and none from the Astra Hourglass.
      </p>

      <h3 className="docs-panel-heading">Critical Damage</h3>
      <ol className="docs-steps">
        <li>Hover Critical Damage in your stat window.</li>
        <li>Take its total from your stat window and subtract its Skills and Usable Item lines.</li>
        <li>Combat Power adds a flat 35% to it, for every class.</li>
      </ol>
      <ExampleSteps
        intro={<>the same Paladin.</>}
        steps={[
          ["Step 2", <>Critical Damage 80% − 30% Skills = 50%</>],
          ["Step 3", <>35% + 50% = <strong>85%</strong>. In the Combat Power formula at the top: <InlineTex tex={CRIT_EXAMPLE_TEX} /></>],
        ]}
      />
      <p className="docs-panel-note">
        The game&apos;s tooltip says Critical Damage &quot;is added to your base Critical Damage multiplier of 20-50%&quot;,
        and 35% is the middle of that.
      </p>
    </>
  );
}

const FD_ROWS = [
  ["Genesis or Destiny Weapon", "×1.10"],
  ["Ruin Force Shield (Demon Slayer, Demon Avenger)", "×1.10"],
  ["Heroic, Lv. 1-99", "×1.15"],
  ["Heroic, Lv. 100-149", "×1.20"],
  ["Heroic, Lv. 150-199", "×1.25"],
  ["Heroic, Lv. 200-249", "×1.35"],
  ["Heroic, Lv. 250+", "×1.45"],
] as const;

function FdPanel() {
  return (
    <>
      <p className="docs-panel-note docs-panel-lead">
        Multiply together every source you have. With none, the Final Damage factor is 1.
      </p>
      <Table head={["Source", "Factor"]} rows={FD_ROWS} />
      <p className="docs-panel-note">
        <strong>Example:</strong> a Lv. 260 Heroic Demon Avenger with a Genesis Weapon and the Ruin Force Shield: 1.10 ×
        1.10 × 1.45 = <strong>1.7545</strong>.
      </p>
      <p className="docs-panel-note">Ignore the Final Damage % in your stat window.</p>
    </>
  );
}

const CLASS_ROWS: Cell[][] = [
  ["Most classes", "×1"],
  ["Hero, one-handed sword", "×0.9306"],
  ["Paladin, one-handed weapon", "×0.9254"],
  ["Dawn Warrior, one-handed sword", "×0.9254"],
  [
    "Xenon, Base CP above 8.5M",
    {
      tex: String.raw`\times \dfrac{\max\left(0.75,\ 0.85 - 0.10 \log_{10} \dfrac{\text{Base CP}}{8{,}500{,}000}\right)}{0.85}`,
    },
  ],
  [
    "Demon Avenger, Base CP above 21,137,872",
    {
      tex: String.raw`\times \dfrac{\min\left(0.8500000238,\ 0.75 + 0.08 \log_{10} \dfrac{\text{Base CP}}{21{,}137{,}872}\right)}{0.75}`,
    },
  ],
];

function ClassPanel() {
  return (
    <>
      <p className="docs-panel-note docs-panel-lead">
        A last multiplier the game applies to a few classes.
      </p>
      <ul className="docs-steps">
        <li>
          <strong>Hero, Paladin and Dawn Warrior</strong> holding a one-handed weapon: the factor is their one-handed
          weapon constant divided by their two-handed one.
        </li>
        <li>
          <strong>Xenon and Demon Avenger:</strong> Base CP is the Combat Power formula excluding the class factor (not rounded).
        </li>
      </ul>
      <Table head={["Class", "Factor"]} rows={CLASS_ROWS} stack />
      <p className="docs-panel-note">
        Round the second term (the one with the log) to 6 decimals. 0.8500000238 is just 0.85 stored as a float.
      </p>
      <p className="docs-panel-note">Zero shows the same Combat Power in Alpha and Beta form.</p>
    </>
  );
}

export function RefPanel({ tab }: { tab: RefTab }) {
  return (
    <div className="docs-figure" role="tabpanel" id="cp-panel" aria-labelledby={`cp-tab-${tab}`}>
      {tab === "stat" && <StatPanel />}
      {tab === "attack" && <AttackPanel />}
      {tab === "damage" && <DamagePanel />}
      {tab === "fd" && <FdPanel />}
      {tab === "class" && <ClassPanel />}
    </div>
  );
}
