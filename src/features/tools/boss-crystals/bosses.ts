import { bossIconUrl } from "../../../lib/mapleResource";

export interface Boss {
  name: string;
  icon: string;
  meso: number;
  shared?: string[];
  preset?: string[];
  /**
   * Monthly boss (Black Mage): resets on the 1st at 00:00 UTC instead of the
   * weekly Thursday reset, and its crystal is exempt from the per-character 14
   * crystal cap while still counting toward the account-wide 180 weekly total.
   */
  monthly?: boolean;
  /**
   * Largest party the boss admits, when it is not the usual 6. Caps the party-size
   * selector and is clamped against on load, so a saved size from before a boss's
   * cap was recorded can't leave the select showing a value it no longer offers.
   */
  maxParty?: number;
}

/** Party cap for a boss with no explicit `maxParty`. */
export const DEFAULT_MAX_PARTY = 6;

// haku.network `ui/boss` icon by id (ids from `manifests/v268/boss.json`).
const icon = bossIconUrl;

// v272 made Hard Hilla, Chaos Pink Bean and Normal Cygnus daily bosses and removed Easy Cygnus, so they
// left this weekly list. Saves from before v272 had their rows first; loadState maps those away.
const PRE_V272_REMOVED = ["Hilla (Hard)", "Pink Bean (Chaos)", "Cygnus (Easy)", "Cygnus (Normal)"];

// Bosses added since saves began recording boss names, so saves without names never had rows for them.
const ADDED_SINCE_V272 = new Set(["Bellona (Easy)", "Bellona (Normal)", "Bellona (Hard)"]);

export const BOSSES: Boss[] = [
  { name: "Crimson Queen (Chaos)", icon: icon("6"), meso: 81000000, preset: ["cra", "akechi", "nlomien"] },
  { name: "Von Bon (Chaos)", icon: icon("5"), meso: 81000000, preset: ["cra", "akechi", "nlomien"] },
  { name: "Pierre (Chaos)", icon: icon("4"), meso: 81000000, preset: ["cra", "akechi", "nlomien"] },
  { name: "Zakum (Chaos)", icon: icon("1"), meso: 81000000, preset: ["cra", "akechi", "nlomien", "ctene"] },
  { name: "Princess No", icon: icon("18"), meso: 81000000, preset: ["cra", "akechi", "nlomien", "ctene"] },
  { name: "Magnus (Hard)", icon: icon("10"), meso: 95062500, preset: ["cra", "akechi", "nlomien", "ctene", "ekalos"] },
  { name: "Vellum (Chaos)", icon: icon("7"), meso: 105062500, preset: ["cra", "akechi", "nlomien", "ctene", "ekalos"] },
  { name: "Papulatus (Chaos)", icon: icon("22"), meso: 132250000, preset: ["akechi", "nlomien", "ctene", "ekalos"] },
  { name: "Akechi Mitsuhide", icon: icon("107"), meso: 144000000, preset: ["akechi", "nlomien", "ctene", "ekalos"] },
  { name: "Lotus (Normal)", icon: icon("13"), meso: 162562500, shared: ["Lotus (Hard)", "Lotus (Extreme)"], preset: ["nlomien"] },
  { name: "Lotus (Hard)", icon: icon("13"), meso: 444675000, shared: ["Lotus (Normal)", "Lotus (Extreme)"], preset: ["ctene", "ekalos"] },
  { name: "Lotus (Extreme)", icon: icon("13"), meso: 1397500000, maxParty: 2, shared: ["Lotus (Normal)", "Lotus (Hard)"] },
  { name: "Damien (Normal)", icon: icon("15"), meso: 169000000, shared: ["Damien (Hard)"], preset: ["nlomien"] },
  { name: "Damien (Hard)", icon: icon("15"), meso: 421875000, shared: ["Damien (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Guardian Angel Slime (Normal)", icon: icon("29"), meso: 231673500, shared: ["Guardian Angel Slime (Chaos)"] },
  { name: "Guardian Angel Slime (Chaos)", icon: icon("29"), meso: 600578125, shared: ["Guardian Angel Slime (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Lucid (Easy)", icon: icon("19"), meso: 237009375, shared: ["Lucid (Normal)", "Lucid (Hard)"] },
  { name: "Lucid (Normal)", icon: icon("19"), meso: 253828125, shared: ["Lucid (Easy)", "Lucid (Hard)"] },
  { name: "Lucid (Hard)", icon: icon("19"), meso: 504000000, shared: ["Lucid (Easy)", "Lucid (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Will (Easy)", icon: icon("23"), meso: 246744750, shared: ["Will (Normal)", "Will (Hard)"] },
  { name: "Will (Normal)", icon: icon("23"), meso: 279075000, shared: ["Will (Easy)", "Will (Hard)"] },
  { name: "Will (Hard)", icon: icon("23"), meso: 621810000, shared: ["Will (Easy)", "Will (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Gloom (Normal)", icon: icon("26"), meso: 297675000, shared: ["Gloom (Chaos)"] },
  { name: "Gloom (Chaos)", icon: icon("26"), meso: 563945000, shared: ["Gloom (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Darknell (Normal)", icon: icon("27"), meso: 316875000, shared: ["Darknell (Hard)"] },
  { name: "Darknell (Hard)", icon: icon("27"), meso: 667920000, shared: ["Darknell (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Verus Hilla (Normal)", icon: icon("24"), meso: 581880000, shared: ["Verus Hilla (Hard)"] },
  { name: "Verus Hilla (Hard)", icon: icon("24"), meso: 762105000, shared: ["Verus Hilla (Normal)"], preset: ["ctene", "ekalos"] },
  { name: "Chosen Seren (Normal)", icon: icon("28"), meso: 889021875, shared: ["Chosen Seren (Hard)", "Chosen Seren (Extreme)"] },
  { name: "Chosen Seren (Hard)", icon: icon("28"), meso: 1096562500, shared: ["Chosen Seren (Normal)", "Chosen Seren (Extreme)"], preset: ["ekalos"] },
  { name: "Chosen Seren (Extreme)", icon: icon("28"), meso: 4235000000, shared: ["Chosen Seren (Normal)", "Chosen Seren (Hard)"] },
  { name: "Kalos the Guardian (Easy)", icon: icon("30"), meso: 937500000, shared: ["Kalos the Guardian (Normal)", "Kalos the Guardian (Chaos)", "Kalos the Guardian (Extreme)"], preset: ["ekalos"] },
  { name: "Kalos the Guardian (Normal)", icon: icon("30"), meso: 1300000000, shared: ["Kalos the Guardian (Easy)", "Kalos the Guardian (Chaos)", "Kalos the Guardian (Extreme)"] },
  { name: "Kalos the Guardian (Chaos)", icon: icon("30"), meso: 2600000000, shared: ["Kalos the Guardian (Easy)", "Kalos the Guardian (Normal)", "Kalos the Guardian (Extreme)"] },
  { name: "Kalos the Guardian (Extreme)", icon: icon("30"), meso: 5200000000, shared: ["Kalos the Guardian (Easy)", "Kalos the Guardian (Normal)", "Kalos the Guardian (Chaos)"] },
  { name: "First Adversary (Easy)", icon: icon("35"), meso: 985000000, maxParty: 3, shared: ["First Adversary (Normal)", "First Adversary (Hard)", "First Adversary (Extreme)"] },
  { name: "First Adversary (Normal)", icon: icon("35"), meso: 1365000000, maxParty: 3, shared: ["First Adversary (Easy)", "First Adversary (Hard)", "First Adversary (Extreme)"] },
  { name: "First Adversary (Hard)", icon: icon("35"), meso: 2940000000, maxParty: 3, shared: ["First Adversary (Easy)", "First Adversary (Normal)", "First Adversary (Extreme)"] },
  { name: "First Adversary (Extreme)", icon: icon("35"), meso: 5880000000, maxParty: 3, shared: ["First Adversary (Easy)", "First Adversary (Normal)", "First Adversary (Hard)"] },
  { name: "Kaling (Easy)", icon: icon("31"), meso: 1031250000, shared: ["Kaling (Normal)", "Kaling (Hard)", "Kaling (Extreme)"] },
  { name: "Kaling (Normal)", icon: icon("31"), meso: 1506500000, shared: ["Kaling (Easy)", "Kaling (Hard)", "Kaling (Extreme)"] },
  { name: "Kaling (Hard)", icon: icon("31"), meso: 2990000000, shared: ["Kaling (Easy)", "Kaling (Normal)", "Kaling (Extreme)"] },
  { name: "Kaling (Extreme)", icon: icon("31"), meso: 6026000000, shared: ["Kaling (Easy)", "Kaling (Normal)", "Kaling (Hard)"] },
  { name: "Limbo (Normal)", icon: icon("33"), meso: 2100000000, maxParty: 3, shared: ["Limbo (Hard)"] },
  { name: "Limbo (Hard)", icon: icon("33"), meso: 3745000000, maxParty: 3, shared: ["Limbo (Normal)"] },
  { name: "Baldrix (Normal)", icon: icon("34"), meso: 2800000000, maxParty: 3, shared: ["Baldrix (Hard)"] },
  { name: "Baldrix (Hard)", icon: icon("34"), meso: 4200000000, maxParty: 3, shared: ["Baldrix (Normal)"] },
  { name: "Malefic Star (Normal)", icon: icon("37"), meso: 1452000000, maxParty: 3, shared: ["Malefic Star (Hard)"] },
  { name: "Malefic Star (Hard)", icon: icon("37"), meso: 3990000000, maxParty: 3, shared: ["Malefic Star (Normal)"] },
  { name: "Bellona (Easy)", icon: icon("41"), meso: 1165000000, maxParty: 3, shared: ["Bellona (Normal)", "Bellona (Hard)"] },
  { name: "Bellona (Normal)", icon: icon("41"), meso: 1730400000, maxParty: 3, shared: ["Bellona (Easy)", "Bellona (Hard)"] },
  { name: "Bellona (Hard)", icon: icon("41"), meso: 4135000000, maxParty: 3, shared: ["Bellona (Easy)", "Bellona (Normal)"] },
  { name: "Jupiter (Normal)", icon: icon("38"), meso: 2965000000, maxParty: 3, shared: ["Jupiter (Hard)"] },
  { name: "Jupiter (Hard)", icon: icon("38"), meso: 5953000000, maxParty: 3, shared: ["Jupiter (Normal)"] },
  // Monthly boss. Keep last so its rows stay contiguous for the XLSX top-14 formula.
  { name: "Black Mage (Hard)", icon: icon("25"), meso: 4500000000, monthly: true, shared: ["Black Mage (Extreme)"] },
  { name: "Black Mage (Extreme)", icon: icon("25"), meso: 18000000000, monthly: true, shared: ["Black Mage (Hard)"] },
];

/** Row order of saves that predate recorded boss names. */
export const LEGACY_BOSS_NAMES: readonly string[] = [
  ...PRE_V272_REMOVED,
  ...BOSSES.map((b) => b.name).filter((name) => !ADDED_SINCE_V272.has(name)),
];

// Boss indices flagged `monthly` (Black Mage). Used to reset their cleared flags
// on the monthly cadence and to exempt them from the per-character 14 crystal cap.
export const MONTHLY_INDICES: ReadonlySet<number> = new Set(
  BOSSES.flatMap((b, i) => (b.monthly ? [i] : [])),
);

// Precomputed: for each boss index, the indices of its shared bosses
const _nameToIdx = new Map(BOSSES.map((b, i) => [b.name, i]));
export const SHARED_INDICES: ReadonlyArray<readonly number[]> = BOSSES.map((b) =>
  (b.shared ?? []).map((name) => _nameToIdx.get(name)!),
);

export interface BossGroup {
  label: string;
  bossIndices: number[];
}

export const BOSS_GROUPS: BossGroup[] = (() => {
  const DIFFICULTY_SUFFIXES = ["(Easy)", "(Normal)", "(Hard)", "(Chaos)", "(Extreme)"];
  const strip = (name: string) => {
    for (const suffix of DIFFICULTY_SUFFIXES) {
      if (name.endsWith(suffix)) return name.slice(0, -suffix.length).trimEnd();
    }
    return name;
  };
  const groups: BossGroup[] = [];
  let current: BossGroup | null = null;
  for (let i = 0; i < BOSSES.length; i++) {
    const label = strip(BOSSES[i].name);
    if (!current || current.label !== label) {
      current = { label, bossIndices: [i] };
      groups.push(current);
    } else {
      current.bossIndices.push(i);
    }
  }
  return groups;
})();

export const PRESETS = [
  { key: "", label: "Empty" },
  { key: "cra", label: "CRA" },
  { key: "akechi", label: "Akechi" },
  { key: "nlomien", label: "NLomien" },
  { key: "ctene", label: "CTene" },
  { key: "ekalos", label: "EKalos" },
] as const;

