"use client";

import { useState } from "react";
import { AdminQuote, FormulaBar, RefPanel, RefTabs, WhatCounts, type RefTab } from "./combatPowerFigures";

const SOURCES = [
  { name: "Maple Administrator's Combat Power explanation", note: "in game" },
  { name: "MapleStory Wiki: Combat Power", href: "https://maplestorywiki.net/w/Combat_Power" },
  { name: "MapleStory Wiki: Damage Formula", href: "https://maplestorywiki.net/w/Damage_Formula" },
  { name: "MapleStory Wiki: Bonus Stats tables", href: "https://maplestorywiki.net/w/Bonus_Stats/Stat_Tables" },
  {
    name: "MapleStory Wiki: Star Force tables",
    href: "https://maplestorywiki.net/w/Star_Force_Enhancement/Stat_Tables",
  },
] as const;

export default function CombatPowerDoc() {
  const [tab, setTab] = useState<RefTab>("stat");
  const pick = (next: RefTab) => {
    setTab(next);
    document.getElementById("breakdown")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <h1 className="docs-title">Combat Power</h1>
      <AdminQuote />

      <div className="docs-stage-heading" id="formula">
        <h2>Formula</h2>
      </div>
      <FormulaBar active={tab} onPick={pick} />

      <div className="docs-stage-heading" id="included">
        <h2>What&apos;s included</h2>
      </div>
      <div className="docs-prose">
        <p>Combat Power counts most of your stat window, but not all of it.</p>
      </div>
      <WhatCounts />

      <div className="docs-stage-heading" id="breakdown">
        <h2>Breakdown</h2>
      </div>
      <RefTabs active={tab} onPick={setTab} />
      <RefPanel tab={tab} />

      <div className="docs-stage-heading" id="caveats">
        <h2>Caveats</h2>
      </div>
      <ul className="docs-list">
        <li>
          <strong>GMS-only classes</strong> (Lynn, Kanna, Hayato, Mo Xuan, Sia Astelle, Erel Light) don&apos;t get either
          blessing in Combat Power, even though the game says they count.
        </li>
        <li>
          <strong>Xenon</strong>&apos;s stat multiplier goes down from 2.975 to 2.625 between 8.5M and 75M Combat Power.
        </li>
        <li>
          <strong>Demon Avengers</strong> with the same HP can have different Combat Power, because Pure HP counts more than the rest. Pure HP is usually 554 + 90 × level, but some characters have 125 extra, probably depending on which game version they were made in. Their stat multiplier goes up from 0.75 to 0.85 between 21,137,872 and 426,009,149 Combat Power.
        </li>
        <li>
          <strong>Blood Pact</strong> halves the flat HP on a Demon Avenger&apos;s gear. Their HP tooltip already shows it
          halved, so there&apos;s nothing to subtract.
        </li>
        <li>
          The <strong>Ruin Force Shield</strong> can show more Combat Power than the Astra Force Shield even when it&apos;s
          weaker, because Astra Infusion doesn&apos;t count.
        </li>
        <li>
          Weapons upgraded with the old <strong>Miraculous Equip. Scroll</strong> keep their stars as they are, according to the Maple Administrator.
        </li>
      </ul>

      <div className="docs-stage-heading" id="sources">
        <h2>Sources</h2>
      </div>
      <ul className="docs-list docs-sources">
        {SOURCES.map((s) => (
          <li key={s.name}>
            {"href" in s ? (
              <a href={s.href} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>
            ) : (
              <>
                {s.name} <span>({s.note})</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
