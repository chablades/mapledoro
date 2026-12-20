import { toCharacterKey } from "./characterKeys";
import type { StoredFlameLine } from "../setup/data/flameData";
import type { NormalizedCharacterData } from "./types";
import { MAX_CHARACTERS_PER_WORLD } from "./constants";
import {
  clearStorageWriteFailure,
  reportStorageWriteFailure,
} from "../../../lib/storageWriteFailure";

const CHARACTERS_STORE_VERSION = 1 as const;
/** Exported for the Drive restore preview (Settings), which pulls this key's
 *  raw value out of a downloaded backup payload to compare rosters. */
export const CHARACTERS_STORE_STORAGE_KEY = "mapledoro_characters_store_v1";

export interface CharacterMarriage {
  isMarried: boolean | null;
  partnerName: string | null;
}

export interface CharacterSoul {
  type: "mugong" | "ephenia" | "none" | null;
  // Applies to whichever soul `type` is active. Mu Gong and Ephenia both have Lv 1 and Lv 2
  // tiers.
  soulLevel: 1 | 2 | null;
}

export interface StoredTripleStatField {
  base: string;
  percent: string;
  percentUnapplied: string;
}

interface StoredCooldownReductionField {
  seconds: string;
  percent: string;
}

export interface StoredHyperStat {
  /** One allocation map (HyperStatCategoryId → level 1–15) per preset. */
  presets: Record<string, number>[];
  activePreset: number;
}

/** Oz ring levels (OzRingId → 1–6). Older records may also carry a `ringMode` flag and a
 *  `totallingStats` block from before the ring consolidation removed the Totalling Ring and
 *  the standard-vs-continuous choice; both are ignored on read and dropped on the next save. */
export interface StoredOzRings {
  levels: Record<string, number>;
}

/** Buffs entered in the MapleScouter buffs step. */
export interface StoredScouterBuffs {
  bossSlayers?: number;
  undeterred?: number;
  forTheGuild?: number;
  hardHitter?: number;
  statPotionValue?: number;
  sayramElixir?: true;
  collectorElixir?: true;
  honorableElixir?: true;
  heroEcho?: true;
  legionMight?: true;
  masarayuGift?: true;
  extremePotion?: true;
  extremeGreenPotion?: true;
  mvpSuperpower?: true;
  vipBuff?: true;
  brightMoonlight?: true;
  believeInYourself?: true;
  gourmandPower?: true;
  enlightenedOne?: true;
  peerlessMarble?: true;
  candiedApple?: true;
  caretakerSupport?: true;
  sparklingRedStar?: true;
  /** The old single "Lv. 11 Sacred Symbols" answer, all or nothing. Still read for characters
   *  saved before maxedSymbols (see scouter/sacredSymbols.ts), never written any more. */
  maxedSacredSymbol?: true;
  /** Sacred Symbol regions at Lv 11 (scouter/sacredSymbols.ts): ticked in MapleScouter Setup's
   *  Buffs step, or derived from saved symbol levels by Full Setup. */
  maxedSymbols?: string[];
  greatHeroBoost?: true;
  legendaryHero?: true;
  advWeaponTempering?: true;
  sparklingBlueStar?: true;
  onyxApple?: true;
  tengusJudgement?: true;
  fishBuff?: true;
  ssiwsCheese?: true;
  witchStew?: true;
  energizerDrink?: true;
  energizerDrinkMagic?: true;
  attackPotionV?: true;
  magicPotionV?: true;
  genepass?: true;
  renown?: Partial<Record<"allStats" | "atkMagAtk" | "bossDmg" | "ignoreDef" | "critDmg", number>>;
}

/** MapleScouter-flow inputs: character data fed to the ranking, not a tool. */
export interface StoredScouterData {
  ozRings?: StoredOzRings;
  buffs?: StoredScouterBuffs;
  /** Scouter-relevant legendary Inner Ability line. "neither" is a real, deliberate answer
   *  rather than the same as unanswered, so it must round-trip like any other value. */
  innerAbilityLine?: "passive" | "multiTarget" | "neither";
}

/** One Familiars preset's slot: a picked familiar plus its rolled lines.
 *  `tier` is kept as a loose string (rather than importing `FamiliarTier` from
 *  setup/data/familiarsData) to avoid the model layer depending on setup/data. */
export interface StoredFamiliarSlot {
  familiarId: number | null;
  mobId: string;
  name: string;
  tier: string;
  line1: string;
  line2: string;
}

export interface StoredFamiliarPreset {
  familiars: StoredFamiliarSlot[];
  badges: string[];
}

/** Character-bound Familiars setup data: per-character game data, not a tool, since no
 *  standalone `/tools/familiars` page reads or writes this. */
export interface StoredFamiliarsData {
  presets: StoredFamiliarPreset[];
  /** Which preset, 0 to 4, is the one equipped in-game. Always saved as 0, the same policy
   *  as Equipment, Hyper Stat, Inner Ability and HEXA Stat's activePreset. */
  activePreset: number;
}

/** Character-bound V Matrix node levels: per-character game data, not a tool, since no
 *  standalone `/tools/v-matrix` page reads or writes this. */
export interface StoredVMatrixData {
  levels: Record<string, number>;
}

/** Wild Hunter legion-attacker grade (derived from the WH's level). */
export type WhLegionRank = "B" | "A" | "S" | "SS" | "SSS";

/** Per-character link skill levels. Mastery of a link skill is genuinely shared across a
 *  world's roster, summed per contributing class (see computeLinkSkillsFromRoster), so a
 *  same-world Bishop and Arch Mage F/P read the identical Empirical Knowledge total. But a link
 *  skill also has to be equipped to affect a given character, and equip slots are limited, so
 *  mastering a link through one alt does not mean every character on the account is running it.
 *  That is why storage lives per character rather than per world: a character's own
 *  value is floored by what the roster proves is mastered, but is independently editable
 *  at or above that floor. A Kanna that does not equip Hoyoung's link stores 0 for Bravado
 *  even when a same-world Hoyoung has mastered it to 3. See computeLinkSkillsFromRoster in
 *  linkSkillsData.ts for the floor, and propagateLinkSkillFloors for the sibling floor-raise
 *  sync that keeps stale floors from lingering once a later alt is added. */
export type LinkSkillId =
  | "unfairAdvantage" | "tideOfBattle" | "solus" | "timeToPrepare"
  | "termsAndConditions" | "elementalism" | "qiCultivation" | "bravado"
  | "empiricalKnowledge" | "thiefsCunning"
  | "nobleFire" | "spiritOfFreedom" | "cygnusBlessing" | "adventurersCuriosity"
  | "piratesBlessing" | "invincibleBelief" | "wildRage" | "furyUnleashed"
  | "guidingStars" | "runePersistence" | "moonlitBladeLearnings" | "innateGift"
  | "judgment" | "naturesFriend" | "lightWash" | "spiritGuideBlessing"
  | "knightsWatch" | "phantomInstinct" | "groundedBody" | "closeCall"
  | "rhinnesBlessing" | "comboKillBlessing" | "hybridLogic" | "ironWill"
  | "elvenBlessing" | "covenant";

export type LinkSkillsData = Partial<Record<LinkSkillId, number>>;

const LINK_SKILL_IDS = new Set<LinkSkillId>([
  "unfairAdvantage", "tideOfBattle", "solus", "timeToPrepare",
  "termsAndConditions", "elementalism", "qiCultivation", "bravado",
  "empiricalKnowledge", "thiefsCunning",
  "nobleFire", "spiritOfFreedom", "cygnusBlessing", "adventurersCuriosity",
  "piratesBlessing", "invincibleBelief", "wildRage", "furyUnleashed",
  "guidingStars", "runePersistence", "moonlitBladeLearnings", "innateGift",
  "judgment", "naturesFriend", "lightWash", "spiritGuideBlessing",
  "knightsWatch", "phantomInstinct", "groundedBody", "closeCall",
  "rhinnesBlessing", "comboKillBlessing", "hybridLogic", "ironWill",
  "elvenBlessing",
]);

/** Max percent for the "Damage of Final Attack Skills" Maple Union artifact. */
export const LEGION_ARTIFACT_FINAL_ATK_MAX = 30;

/** One Legion Artifact Crystal: a level (0-5) and up to 3 assigned stat lines (by id,
 *  see LegionArtifactStatId in setup/data/legionArtifactData.ts, kept as a loose string here
 *  so the model layer does not depend on setup/data). */
export interface StoredLegionCrystal {
  level: number;
  stats: (string | null)[];
}

/**
 * Per-world account-level scouter inputs (Legion is per-world). The WH rank is
 * derived from the highest Wild Hunter in that world's roster. `artifactExtraTarget`/
 * `artifactFinalAttackDmg` are the 2 fields MapleScouter's API needs; MapleScouter setup
 * asks for them directly, full_setup derives them from the real Legion Artifact board
 * (`StoredLegionArtifact`, below) instead. See legionArtifactData.ts and
 * useCharacterSetupController.ts's applyScouterLegionForWorld.
 */
export interface StoredScouterLegion {
  // "none" is a deliberate "No Wild Hunter" answer, distinct from `undefined`, which means the
  // question was never answered. See resolveWhLegionRank in useCharacterSetupController.ts for
  // why the distinction matters.
  wildHunterRank?: WhLegionRank | "none";
  /** "+1 targets hit on multi-target skills & EXP acquired" artifact is active. */
  artifactExtraTarget?: boolean;
  /** "Damage of Final Attack Skills" artifact bonus, as a percent (1–30). */
  artifactFinalAttackDmg?: number;
}

/**
 * Per-world Legion Artifact progress: the real game data collected by full_setup's dedicated
 * step, as opposed to the 2 fields `StoredScouterLegion` derives from it for MapleScouter's
 * API.
 */
export interface StoredLegionArtifact {
  /** Legion Artifact level (0-60); gates which of the 9 crystals are unlocked. */
  artifactLevel?: number;
  /** The 9 crystals, indexed to match LEGION_CRYSTALS order. */
  crystals?: StoredLegionCrystal[];
}

export interface StoredCharacterStats {
  hp: StoredTripleStatField;
  str: StoredTripleStatField;
  dex: StoredTripleStatField;
  int: StoredTripleStatField;
  luk: StoredTripleStatField;
  damage: string;
  bossDamage: string;
  ignoreDefense: string;
  attackPower: StoredTripleStatField;
  magicAtt: StoredTripleStatField;
  criticalRate: string;
  criticalDamage: string;
  buffDuration: string;
  cooldownReduction: StoredCooldownReductionField;
  cooldownSkip: string;
  ignoreElementalResistance: string;
  additionalStatusDamage: string;
  summonDuration: string;
  arcanePower: string;
  sacredPower: string;
  /** Resource bar shown alongside HP, a raw number rather than a triple field. Labeled "MP"
   *  by default, though some classes replace it with Demon Fury or Time Force, see ClassSkillData.resourceLabel. Profile-pencil only, never asked in
   *  the guided Setup flows, and optional for back-compat with records saved before it was
   *  collected. */
  mp?: string;
  /** In-game Character Info window stat. Profile-pencil only, same reasoning as mp. */
  normalEnemyDamage?: string;
  /** Demon Avenger only: the "Basic" line in the HP tooltip (Pure HP), which their Damage Range
   *  counts in full. Optional, see damageRangeData.ts for the fallback. */
  basicHp?: string;
  /** Hyper Stat allocation (3 swappable presets). Optional for back-compat with
   *  records saved before hyper stat was collected. */
  hyperStat?: StoredHyperStat;
  /** Inner Ability, 3 swappable presets with 3 tiered lines each. A Character Info fact,
   *  found in the in-game Stats window, collected on the Stats setup step. */
  innerAbility?: StoredInnerAbility;
}

export interface StoredEquipmentItem {
  id?: string;
  name: string;
  /** Upgrades the player logged on this item. Kept in JSON and card exports only, never the QR. */
  starForce?: number;
  flame?: StoredFlameLine[];
}

/** The per-preset equipment grid: everything that swaps between in-game equip presets. */
export interface StoredEquipmentPreset {
  rings: [StoredEquipmentItem | null, StoredEquipmentItem | null, StoredEquipmentItem | null, StoredEquipmentItem | null];
  /** The extra special skill ring a Lv. 4+ Ring of Restraint or Continuous Ring unlocks (see
   *  specialRingData.ts). Optional: records saved before it existed don't have it. */
  skillRing?: StoredEquipmentItem | null;
  face: StoredEquipmentItem | null;
  eye: StoredEquipmentItem | null;
  earring: StoredEquipmentItem | null;
  pendants: [StoredEquipmentItem | null, StoredEquipmentItem | null];
  belt: StoredEquipmentItem | null;
  pocket: StoredEquipmentItem | null;
  hat: StoredEquipmentItem | null;
  cape: StoredEquipmentItem | null;
  top: StoredEquipmentItem | null;
  glove: StoredEquipmentItem | null;
  bottom: StoredEquipmentItem | null;
  shoe: StoredEquipmentItem | null;
  shoulder: StoredEquipmentItem | null;
  medal: StoredEquipmentItem | null;
  weapon: StoredEquipmentItem | null;
  secondary: StoredEquipmentItem | null;
  emblem: StoredEquipmentItem | null;
  android: StoredEquipmentItem | null;
  heart: StoredEquipmentItem | null;
  badge: StoredEquipmentItem | null;
}

/** Inner Ability tier; "" means the line's rank hasn't been set yet. */
export type StoredIATier = "" | "rare" | "epic" | "unique" | "legendary";

export interface StoredInnerAbilityLine {
  tier: StoredIATier;
  value: string;
}

export interface StoredInnerAbilityPreset {
  lines: [StoredInnerAbilityLine, StoredInnerAbilityLine, StoredInnerAbilityLine];
}

export interface StoredInnerAbility {
  /** Which preset (0-2) is the primary/displayed one. */
  activePreset: number;
  presets: [StoredInnerAbilityPreset, StoredInnerAbilityPreset, StoredInnerAbilityPreset];
}

export interface StoredCharacterEquipment {
  /** Three equipment presets (the grid). */
  presets: [StoredEquipmentPreset, StoredEquipmentPreset, StoredEquipmentPreset];
  /** Which preset (0-2) is the primary/displayed one. */
  activePreset: number;
  // Shared across presets (title, totems, and symbols are separate from the equip preset).
  title: StoredEquipmentItem | null;
  totems: [StoredEquipmentItem | null, StoredEquipmentItem | null, StoredEquipmentItem | null];
  pets: [StoredEquipmentItem | null, StoredEquipmentItem | null, StoredEquipmentItem | null];
  petEquips: [StoredEquipmentItem | null, StoredEquipmentItem | null, StoredEquipmentItem | null];
}

export interface ExpHistoryEntry {
  date: number;
  level: number;
  exp: number;
}

const EXP_HISTORY_MAX_DAYS = 90;
export const EXP_HISTORY_DAY_MS = 24 * 60 * 60 * 1000;

// Nexon's character and ranking data refreshes once per real-world day, through a batch job
// observed starting at 16:00 UTC and almost always finishing by 17:00 UTC, with rare outliers
// running to about 17:30 UTC and none later so far. Not at UTC midnight. A refresh taken before
// that update lands returns the previous day's frozen snapshot, so which day a snapshot belongs
// to has to be anchored to Nexon's update cadence rather than literal UTC midnight.
//
// Padded about 30 minutes past the observed worst case so a delayed update is not misread as
// having already landed. Tightened from a much wider 3 hour pad after a refresh landed in the
// old dead zone and was folded into the previous day's entry instead of creating its own,
// merging two days of gains into one inflated delta. Revisit the margin if a delayed update is
// ever seen running later than about 17:30 UTC.
export const NEXON_DAILY_UPDATE_CUTOFF_HOUR_UTC = 18;

/** Which "Nexon day" a timestamp falls into: an integer equal for any two timestamps between
 *  one NEXON_DAILY_UPDATE_CUTOFF_HOUR_UTC and the next. Shared with the EXP chart's own date
 *  bucketing and labeling so storage and display always agree. */
export function nexonDayIndex(ms: number): number {
  return Math.floor((ms - NEXON_DAILY_UPDATE_CUTOFF_HOUR_UTC * 60 * 60 * 1000) / EXP_HISTORY_DAY_MS);
}

function isSameNexonDay(a: number, b: number): boolean {
  return nexonDayIndex(a) === nexonDayIndex(b);
}

/** Appends an EXP/level snapshot, deduping to at most one entry per Nexon day (see
 *  nexonDayIndex) and pruning entries past the 90-day tracking window. A no-op when
 *  level/exp match the last entry, so repeat refreshes with no real progress don't grow
 *  the array. */
export function appendExpHistoryEntry(
  existing: ExpHistoryEntry[] | undefined,
  level: number,
  exp: number,
  now: number = Date.now(),
): ExpHistoryEntry[] {
  const pruned = (existing ?? []).filter((e) => now - e.date <= EXP_HISTORY_MAX_DAYS * EXP_HISTORY_DAY_MS);
  const last = pruned[pruned.length - 1];
  if (last && last.level === level && last.exp === exp) return pruned;
  if (last && isSameNexonDay(last.date, now)) return [...pruned.slice(0, -1), { date: now, level, exp }];
  return [...pruned, { date: now, level, exp }];
}

// Key Stats is deliberately not one of these. It is fixed chrome at the top of every Overview
// layout, alongside the Scouter figure and WSE row, and never customizable.
export type OverviewSectionId =
  | "arcaneSymbols"
  | "hexaStat"
  | "hexaSkills"
  | "vMatrix"
  | "gear"
  | "familiars"
  | "innerAbility"
  | "expBar"
  | "expLevel";

export interface StoredCharacterRecord {
  ign: string;
  worldId: number;
  characterID: number;
  characterName: string;
  worldID: number;
  level: number;
  exp: number;
  jobName: string;
  characterImgURL: string;
  isSearchTarget: boolean;
  startRank: number;
  overallRank: number;
  overallGap: number;
  legionRank: number;
  legionGap: number;
  legionLevel: number;
  raidPower: number;
  tierID: number;
  score: number;
  fetchedAt: number;
  expiresAt: number;
  gender: "male" | "female" | null;
  marriage: CharacterMarriage | null;
  isLiberated: boolean | null;
  weaponHand: "1h" | "2h" | null;
  hasRuinForceShield: boolean | null;
  soul: CharacterSoul | null;
  stats: StoredCharacterStats;
  equipment: StoredCharacterEquipment;
  tools?: Record<string, unknown>;
  expHistory?: ExpHistoryEntry[];
  scouter?: StoredScouterData;
  familiars?: StoredFamiliarsData;
  vMatrix?: StoredVMatrixData;
  linkSkills?: LinkSkillsData;
  overviewLayout?: OverviewSectionId[];
  meta: {
    addedAt: number;
    updatedAt: number;
  };
}

/** Mergeable sections offered by the JSON import conflict picker when the imported
 *  IGN already exists. `identity` bundles gender, marriage, isLiberated, weaponHand and
 *  hasRuinForceShield into one row, since those are exactly the fields the Bio bookmark's edit
 *  pencil lets someone hand-correct after setup, so keeping them separate from a blanket
 *  take-imported avoids reverting a correction. `soul` rides along with `scouter` instead,
 *  being scouter-feeding data the Bio bookmark never surfaces. See
 *  mergeImportedCharacterRecord. */
export type ImportSectionId =
  | "identity"
  | "stats"
  | "equipment"
  | "vMatrix"
  | "linkSkills"
  | "familiars"
  | "scouter"
  | "tools"
  | "expHistory"
  | "overviewLayout";

// Display order for the import conflict picker, tuned by hand rather than derived from another
// ordering such as the profile's bookmark order.
export const IMPORT_SECTION_DEFS: { id: ImportSectionId; label: string }[] = [
  { id: "overviewLayout", label: "Overview Layout" },
  { id: "identity", label: "Gender & Marriage" },
  { id: "expHistory", label: "EXP History" },
  { id: "scouter", label: "Scouter" },
  { id: "stats", label: "Stats" },
  { id: "equipment", label: "Gear" },
  { id: "vMatrix", label: "V Matrix" },
  { id: "linkSkills", label: "Link Skills" },
  { id: "familiars", label: "Familiars" },
  { id: "tools", label: "Tool Data" },
];

export interface CharactersStore {
  version: typeof CHARACTERS_STORE_VERSION;
  order: string[];
  // Per-world: worldID (as string key) -> character id
  mainCharacterIdByWorld: Record<string, string>;
  // Per-world: worldID (as string key) -> character ids
  championCharacterIdsByWorld: Record<string, string[]>;
  charactersById: Record<string, StoredCharacterRecord>;
  // Per-world: worldID (as string key) -> account-level scouter inputs (WH legion, …)
  scouterLegionByWorld: Record<string, StoredScouterLegion>;
  // Per-world: worldID (as string key) -> real Legion Artifact board progress
  legionArtifactByWorld: Record<string, StoredLegionArtifact>;
  // Per-world: worldID (as string key) -> hand-entered link skill mastery totals, for players
  // who don't track every character on the world. Only values above what the tracked roster
  // proves are kept (see LinkSkillsSection in LegionPanel.tsx). Not the old per-world
  // `linkSkillsByWorld` key, renamed so any leftover data under that name can't resurface.
  linkSkillTotalsByWorld: Record<string, LinkSkillsData>;
  // Per-character: character id -> the Boss 380 HEXA the overview's Scouter figure last showed
  scouterSeenByCharacter: Record<string, StoredScouterSeen>;
  updatedAt: number;
}

/** What the overview's Scouter figure last showed for a character, and what it showed before
 *  that value changed, so the figure can show what the latest change did (scouter/useScouterChange.ts). */
export interface StoredScouterSeen {
  /** Boss 380 HEXA. */
  last: number;
  previous?: number;
  /** Boss 300 HEXA alongside it, for the Scouter bookmark's strip. Missing on entries saved
   *  before it was tracked, until the next visit records it. */
  last300?: number;
  previous300?: number;
  /** When `last` replaced `previous`, as an ISO date. */
  changedAt?: string;
  /** Set once the overview has played this change's animation to the end. */
  seen?: true;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

/**
 * Whether a record carries the facts a character cannot exist without: who it is, where it
 * is, and what it is. Everything else on NormalizedCharacterData is ranking metadata that
 * `normalizeRankingFields` defaults instead, because none of it identifies anyone.
 *
 * This deliberately validates far less than the type declares, and the reason is a real
 * incident: Nexon's ranking API dropped characterID, startRank, isSearchTarget and score
 * from its rows (and added starSum). Those arrived as undefined, were spread into stored
 * records, and on the next load a strict check here rejected the whole record -- which then
 * dropped it from `order` and from the main/champion maps, so a player's main and champions
 * silently disappeared. A cosmetic rank field going missing upstream must never be able to
 * delete someone's character, so only identity is load-bearing here.
 */
function isNormalizedCharacterData(value: unknown): value is NormalizedCharacterData {
  return (
    isObject(value) &&
    typeof value.characterName === "string" &&
    typeof value.worldID === "number" &&
    typeof value.level === "number" &&
    typeof value.jobName === "string"
  );
}

/** A ranking field that survived, or a safe default in its place. Keeps a parsed record
 *  matching its declared type even when upstream stopped sending part of the row, so a
 *  reader never sees the `undefined` the interface says is impossible. */
function numOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** The non-identity half of NormalizedCharacterData, defaulted field by field. Split out
 *  so the parse path stays within the cognitive-complexity cap. */
function normalizeRankingFields(
  value: Record<string, unknown>,
): Omit<NormalizedCharacterData, "characterName" | "worldID" | "level" | "jobName"> {
  return {
    characterID: numOr(value.characterID, 0),
    exp: numOr(value.exp, 0),
    characterImgURL: typeof value.characterImgURL === "string" ? value.characterImgURL : FALLBACK_AVATAR_SRC,
    isSearchTarget: typeof value.isSearchTarget === "boolean" ? value.isSearchTarget : false,
    startRank: numOr(value.startRank, 0),
    overallRank: numOr(value.overallRank, 0),
    overallGap: numOr(value.overallGap, 0),
    legionRank: numOr(value.legionRank, 0),
    legionGap: numOr(value.legionGap, 0),
    legionLevel: numOr(value.legionLevel, 0),
    raidPower: numOr(value.raidPower, 0),
    tierID: numOr(value.tierID, 0),
    score: numOr(value.score, 0),
    fetchedAt: numOr(value.fetchedAt, 0),
    // A record whose expiry did not survive is treated as already stale, so the next lookup
    // refreshes it rather than trusting a value that was never really there.
    expiresAt: numOr(value.expiresAt, 0),
  };
}

function createEmptyTripleStatField(): StoredTripleStatField {
  return { base: "", percent: "", percentUnapplied: "" };
}

function createEmptyCharacterStats(): StoredCharacterStats {
  return {
    hp: createEmptyTripleStatField(),
    str: createEmptyTripleStatField(),
    dex: createEmptyTripleStatField(),
    int: createEmptyTripleStatField(),
    luk: createEmptyTripleStatField(),
    damage: "",
    bossDamage: "",
    ignoreDefense: "",
    attackPower: createEmptyTripleStatField(),
    magicAtt: createEmptyTripleStatField(),
    criticalRate: "",
    criticalDamage: "",
    buffDuration: "",
    cooldownReduction: { seconds: "", percent: "" },
    cooldownSkip: "",
    ignoreElementalResistance: "",
    additionalStatusDamage: "",
    summonDuration: "",
    arcanePower: "",
    sacredPower: "",
    mp: "",
    normalEnemyDamage: "",
    basicHp: "",
    hyperStat: { presets: [{}, {}, {}], activePreset: 0 },
    innerAbility: createEmptyInnerAbility(),
  };
}

function createEmptyEquipmentPreset(): StoredEquipmentPreset {
  return {
    rings: [null, null, null, null],
    skillRing: null,
    face: null,
    eye: null,
    earring: null,
    pendants: [null, null],
    belt: null,
    pocket: null,
    hat: null,
    cape: null,
    top: null,
    glove: null,
    bottom: null,
    shoe: null,
    shoulder: null,
    medal: null,
    weapon: null,
    secondary: null,
    emblem: null,
    android: null,
    heart: null,
    badge: null,
  };
}

function createEmptyInnerAbilityPreset(): StoredInnerAbilityPreset {
  return { lines: [{ tier: "", value: "" }, { tier: "", value: "" }, { tier: "", value: "" }] };
}

function createEmptyInnerAbility(): StoredInnerAbility {
  return {
    activePreset: 0,
    presets: [createEmptyInnerAbilityPreset(), createEmptyInnerAbilityPreset(), createEmptyInnerAbilityPreset()],
  };
}

function createEmptyCharacterEquipment(): StoredCharacterEquipment {
  return {
    presets: [createEmptyEquipmentPreset(), createEmptyEquipmentPreset(), createEmptyEquipmentPreset()],
    activePreset: 0,
    title: null,
    totems: [null, null, null],
    pets: [null, null, null],
    petEquips: [null, null, null],
  };
}

function isStoredTripleStatField(value: unknown): value is StoredTripleStatField {
  return (
    isObject(value) &&
    typeof value.base === "string" &&
    typeof value.percent === "string" &&
    typeof value.percentUnapplied === "string"
  );
}

function isStoredCooldownReductionField(value: unknown): value is StoredCooldownReductionField {
  return (
    isObject(value) &&
    typeof value.seconds === "string" &&
    typeof value.percent === "string"
  );
}

function parseMarriage(value: unknown): CharacterMarriage | null {
  if (!isObject(value)) return null;
  return {
    isMarried: typeof value.isMarried === "boolean" ? value.isMarried : null,
    partnerName: typeof value.partnerName === "string" && value.partnerName ? value.partnerName : null,
  };
}

function parseSoul(value: unknown): CharacterSoul | null {
  if (!isObject(value)) return null;
  const type = value.type;
  const levelRaw = value.soulLevel;
  return {
    type: type === "mugong" || type === "ephenia" || type === "none" ? type : null,
    soulLevel: levelRaw === 1 || levelRaw === 2 ? levelRaw : null,
  };
}

function isStoredCharacterStats(value: unknown): value is StoredCharacterStats {
  return (
    isObject(value) &&
    isStoredTripleStatField(value.hp) &&
    isStoredTripleStatField(value.str) &&
    isStoredTripleStatField(value.dex) &&
    isStoredTripleStatField(value.int) &&
    isStoredTripleStatField(value.luk) &&
    typeof value.damage === "string" &&
    typeof value.bossDamage === "string" &&
    typeof value.ignoreDefense === "string" &&
    isStoredTripleStatField(value.attackPower) &&
    isStoredTripleStatField(value.magicAtt) &&
    typeof value.criticalRate === "string" &&
    typeof value.criticalDamage === "string" &&
    typeof value.buffDuration === "string" &&
    isStoredCooldownReductionField(value.cooldownReduction) &&
    typeof value.cooldownSkip === "string" &&
    typeof value.ignoreElementalResistance === "string" &&
    typeof value.additionalStatusDamage === "string" &&
    typeof value.summonDuration === "string" &&
    typeof value.arcanePower === "string" &&
    typeof value.sacredPower === "string"
  );
}

function isStoredFlameLine(value: unknown): boolean {
  return isObject(value) && typeof value.line === "string" && typeof value.tier === "number";
}

function isStoredEquipmentItem(value: unknown): value is StoredEquipmentItem {
  return (
    isObject(value) &&
    typeof value.name === "string" &&
    (value.id === undefined || typeof value.id === "string") &&
    (value.starForce === undefined || typeof value.starForce === "number") &&
    (value.flame === undefined || (Array.isArray(value.flame) && value.flame.every(isStoredFlameLine)))
  );
}

function isNullableStoredEquipmentItem(value: unknown): value is StoredEquipmentItem | null {
  return value === null || isStoredEquipmentItem(value);
}

function isStoredEquipmentPreset(value: unknown): value is StoredEquipmentPreset {
  return (
    isObject(value) &&
    Array.isArray(value.rings) &&
    value.rings.length === 4 &&
    value.rings.every(isNullableStoredEquipmentItem) &&
    (value.skillRing === undefined || isNullableStoredEquipmentItem(value.skillRing)) &&
    isNullableStoredEquipmentItem(value.face) &&
    isNullableStoredEquipmentItem(value.eye) &&
    isNullableStoredEquipmentItem(value.pocket) &&
    Array.isArray(value.pendants) &&
    value.pendants.length === 2 &&
    value.pendants.every(isNullableStoredEquipmentItem) &&
    isNullableStoredEquipmentItem(value.weapon) &&
    isNullableStoredEquipmentItem(value.secondary) &&
    isNullableStoredEquipmentItem(value.emblem) &&
    isNullableStoredEquipmentItem(value.hat) &&
    isNullableStoredEquipmentItem(value.top) &&
    isNullableStoredEquipmentItem(value.bottom) &&
    isNullableStoredEquipmentItem(value.shoulder) &&
    isNullableStoredEquipmentItem(value.android) &&
    isNullableStoredEquipmentItem(value.cape) &&
    isNullableStoredEquipmentItem(value.glove) &&
    isNullableStoredEquipmentItem(value.shoe) &&
    isNullableStoredEquipmentItem(value.medal) &&
    isNullableStoredEquipmentItem(value.heart)
  );
}

function isStoredCharacterEquipment(value: unknown): value is StoredCharacterEquipment {
  return (
    isObject(value) &&
    Array.isArray(value.presets) &&
    value.presets.length === 3 &&
    value.presets.every(isStoredEquipmentPreset) &&
    typeof value.activePreset === "number" &&
    isNullableStoredEquipmentItem(value.title) &&
    Array.isArray(value.totems) &&
    value.totems.length === 3 &&
    value.totems.every(isNullableStoredEquipmentItem)
  );
}

/** Migrate the pre-preset flat equipment shape (grid fields at top level) into preset 1. */
function migrateFlatEquipment(value: Record<string, unknown>): StoredCharacterEquipment | null {
  // Capture the shared fields before the grid-shape guard narrows `value`.
  const title = value.title;
  const totems = value.totems;
  if (!isStoredEquipmentPreset(value)) return null;
  const empty = createEmptyCharacterEquipment();
  return {
    presets: [value, empty.presets[1], empty.presets[2]],
    activePreset: 0,
    title: isNullableStoredEquipmentItem(title) ? title : null,
    totems: Array.isArray(totems) && totems.length === 3 && totems.every(isNullableStoredEquipmentItem)
      ? (totems as StoredCharacterEquipment["totems"])
      : [null, null, null],
    pets: empty.pets,
    petEquips: empty.petEquips,
  };
}

/** Read equipment from a stored record, migrating older shapes; falls back to empty. */
function readStoredEquipment(value: unknown): StoredCharacterEquipment {
  if (isStoredCharacterEquipment(value)) return { ...createEmptyCharacterEquipment(), ...value };
  if (isObject(value)) {
    const migrated = migrateFlatEquipment(value);
    if (migrated) return migrated;
  }
  return createEmptyCharacterEquipment();
}

function createEmptyCharactersStore(): CharactersStore {
  return {
    version: CHARACTERS_STORE_VERSION,
    order: [],
    mainCharacterIdByWorld: {},
    championCharacterIdsByWorld: {},
    charactersById: {},
    scouterLegionByWorld: {},
    legionArtifactByWorld: {},
    linkSkillTotalsByWorld: {},
    scouterSeenByCharacter: {},
    updatedAt: 0,
  };
}

/** What the server renders and what hydration starts from, before storage is read. */
export const EMPTY_CHARACTERS_STORE: CharactersStore = createEmptyCharactersStore();

export function createStoredCharacterRecord(args: {
  character: NormalizedCharacterData;
  gender?: "male" | "female" | null;
  marriage?: CharacterMarriage | null;
  isLiberated?: boolean | null;
  weaponHand?: "1h" | "2h" | null;
  hasRuinForceShield?: boolean | null;
  soul?: CharacterSoul | null;
  stats?: StoredCharacterStats;
  equipment?: StoredCharacterEquipment;
  tools?: Record<string, unknown>;
  expHistory?: ExpHistoryEntry[];
  addedAt?: number;
  updatedAt?: number;
}): StoredCharacterRecord {
  return {
    ign: args.character.characterName,
    worldId: args.character.worldID,
    ...args.character,
    gender: args.gender ?? null,
    marriage: args.marriage ?? null,
    isLiberated: args.isLiberated ?? null,
    weaponHand: args.weaponHand ?? null,
    hasRuinForceShield: args.hasRuinForceShield ?? null,
    soul: args.soul ?? null,
    stats: args.stats ?? createEmptyCharacterStats(),
    equipment: args.equipment ?? createEmptyCharacterEquipment(),
    tools: args.tools,
    expHistory: args.expHistory ?? appendExpHistoryEntry(undefined, args.character.level, args.character.exp, args.updatedAt),
    meta: {
      addedAt: args.addedAt ?? Date.now(),
      updatedAt: args.updatedAt ?? Date.now(),
    },
  };
}

function parseOptionalRecord<T>(value: unknown): T | undefined {
  return isObject(value) ? (value as T) : undefined;
}

function isExpHistoryEntry(value: unknown): value is ExpHistoryEntry {
  return isObject(value) && typeof value.date === "number" && typeof value.level === "number" && typeof value.exp === "number";
}

function parseExpHistory(value: unknown): ExpHistoryEntry[] | undefined {
  return Array.isArray(value) && value.every(isExpHistoryEntry) ? value : undefined;
}

const OVERVIEW_SECTION_IDS: readonly OverviewSectionId[] = [
  "arcaneSymbols", "hexaStat", "hexaSkills", "vMatrix", "gear", "familiars", "innerAbility", "expBar", "expLevel",
];

function parseOverviewLayout(value: unknown): OverviewSectionId[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((id): id is OverviewSectionId => OVERVIEW_SECTION_IDS.includes(id as OverviewSectionId));
}

export function parseStoredCharacterRecord(
  value: unknown,
  idHint: string | null,
): StoredCharacterRecord | null {
  if (!isObject(value)) return null;
  // Identity is the only hard requirement (see isNormalizedCharacterData). Everything that
  // can be recovered is recovered rather than costing the player a character: `ign` falls
  // back to the store key it was filed under and then to characterName, `worldId` to the
  // ranking row's own worldID, and `meta` to fresh timestamps.
  if (!isNormalizedCharacterData(value)) return null;
  const ign = typeof value.ign === "string" && value.ign ? value.ign : (idHint ?? value.characterName);
  const worldId = typeof value.worldId === "number" ? value.worldId : value.worldID;
  const meta = isObject(value.meta) ? value.meta : {};

  return {
    characterName: value.characterName,
    worldID: value.worldID,
    level: value.level,
    jobName: value.jobName,
    ...normalizeRankingFields(value),
    ign,
    worldId,
    gender: value.gender === "male" || value.gender === "female" ? value.gender : null,
    marriage: parseMarriage(value.marriage),
    isLiberated: typeof value.isLiberated === "boolean" ? value.isLiberated : null,
    weaponHand: value.weaponHand === "1h" || value.weaponHand === "2h" ? value.weaponHand : null,
    hasRuinForceShield: typeof value.hasRuinForceShield === "boolean" ? value.hasRuinForceShield : null,
    soul: parseSoul(value.soul),
    stats: isStoredCharacterStats(value.stats) ? value.stats : createEmptyCharacterStats(),
    equipment: readStoredEquipment(value.equipment),
    tools: parseOptionalRecord<Record<string, unknown>>(value.tools),
    expHistory: parseExpHistory(value.expHistory),
    scouter: parseOptionalRecord<StoredScouterData>(value.scouter),
    familiars: parseOptionalRecord<StoredFamiliarsData>(value.familiars),
    vMatrix: parseOptionalRecord<StoredVMatrixData>(value.vMatrix),
    linkSkills: parseOptionalLinkSkills(value.linkSkills),
    overviewLayout: parseOverviewLayout(value.overviewLayout),
    meta: {
      addedAt: typeof meta.addedAt === "number" ? meta.addedAt : Date.now(),
      updatedAt: typeof meta.updatedAt === "number" ? meta.updatedAt : Date.now(),
    },
  };
}

// The only host characterImgURL is ever legitimately set to, Nexon's own ranking API (see
// api/characters/lookup/route.ts), and the one already allowlisted for it in next.config.mjs.
// A JSON import is untrusted input, and without this check a crafted
// characterImgURL renders as a real <img src> the moment the preview card mounts,
// before the user has confirmed anything, leaking their IP to an attacker-chosen host.
const TRUSTED_CHARACTER_IMAGE_HOST = "msavatar1.nexon.net";

// Mirrors FALLBACK_SRC in CharacterAvatar.tsx, duplicated rather than imported because that is
// a "use client" component file and this is a plain data module.
const FALLBACK_AVATAR_SRC = "https://haku.network/api/img/avatar/2000/stand1.png";

function isTrustedCharacterImageUrl(url: string): boolean {
  try {
    return new URL(url).hostname === TRUSTED_CHARACTER_IMAGE_HOST;
  } catch {
    return false;
  }
}

/** Parses/validates an unknown JSON value as an importable StoredCharacterRecord.
 *  Reuses parseStoredCharacterRecord's defensiveness exactly, so import accepts anything
 *  export can produce and nothing stricter. The exception is characterImgURL, re-checked
 *  against the one host it can legitimately be (see isTrustedCharacterImageUrl) and falling
 *  back to CharacterAvatar's FALLBACK_SRC rather than trusting an arbitrary URL from an
 *  untrusted file. */
function parseImportedCharacterRecord(value: unknown): StoredCharacterRecord | null {
  const record = parseStoredCharacterRecord(value, null);
  if (!record) return null;
  if (isTrustedCharacterImageUrl(record.characterImgURL)) return record;
  return { ...record, characterImgURL: FALLBACK_AVATAR_SRC };
}

/** Merges `imported` onto `existing` one ImportSectionId at a time: "mine" keeps
 *  existing's value untouched, "imported" takes imported's value. Required
 *  non-sectioned scalars (level, exp, jobName, rank/score fields, characterImgURL,
 *  fetchedAt and expiresAt) always come from imported wholesale, since keeping the existing
 *  value is meaningless for fields the app's own lookup refreshes and nobody hand-edits.
 *  meta.addedAt always keeps the existing value, and meta.updatedAt is always Date.now(),
 *  matching the persist effect's convention. */
export function mergeImportedCharacterRecord(
  existing: StoredCharacterRecord,
  imported: StoredCharacterRecord,
  choices: Record<ImportSectionId, "mine" | "imported">,
): StoredCharacterRecord {
  const take = <T,>(id: ImportSectionId, mine: T, theirs: T): T =>
    choices[id] === "imported" ? theirs : mine;

  return {
    ...imported,
    ign: existing.ign,
    gender: take("identity", existing.gender, imported.gender),
    marriage: take("identity", existing.marriage, imported.marriage),
    isLiberated: take("identity", existing.isLiberated, imported.isLiberated),
    weaponHand: take("identity", existing.weaponHand, imported.weaponHand),
    hasRuinForceShield: take("identity", existing.hasRuinForceShield, imported.hasRuinForceShield),
    soul: take("scouter", existing.soul, imported.soul),
    stats: take("stats", existing.stats, imported.stats),
    equipment: take("equipment", existing.equipment, imported.equipment),
    vMatrix: take("vMatrix", existing.vMatrix, imported.vMatrix),
    linkSkills: take("linkSkills", existing.linkSkills, imported.linkSkills),
    familiars: take("familiars", existing.familiars, imported.familiars),
    scouter: take("scouter", existing.scouter, imported.scouter),
    tools: take("tools", existing.tools, imported.tools),
    expHistory: take("expHistory", existing.expHistory, imported.expHistory),
    overviewLayout: take("overviewLayout", existing.overviewLayout, imported.overviewLayout),
    meta: {
      addedAt: existing.meta.addedAt,
      updatedAt: Date.now(),
    },
  };
}

/** One world's worth of exportable data: every character on that world plus the world-scoped
 *  facts no per-character export can carry, meaning the Legion Artifact board, its
 *  MapleScouter-derived summary, and Main and Champion role assignments. Roles are
 *  carried as character keys from toCharacterKey, meaning the lowercased IGN, rather than the
 *  internal characterID, which this feature's CLAUDE.md notes is never a stable identity.
 *  Resolving a role back to a real character happens at apply time, after
 *  that character has actually been upserted into the importing account's roster. */
export interface WorldExportPayload {
  kind: "world";
  version: 1;
  worldID: number;
  characters: StoredCharacterRecord[];
  legionArtifact?: StoredLegionArtifact;
  scouterLegion?: StoredScouterLegion;
  /** The Legion panel's hand-entered link skill totals for this world. */
  linkSkillTotals?: LinkSkillsData;
  mainCharacterKey: string | null;
  championCharacterKeys: string[];
}

/** Parses/validates an unknown JSON value as an importable WorldExportPayload.
 *  Each character reuses parseImportedCharacterRecord's exact defensiveness; invalid
 *  characters are dropped rather than failing the whole import. Role keys are only
 *  checked for shape here, a string or string array. Whether they match one of `characters` is
 *  a decision for the apply step rather than this parser.
 *
 *  Rejects the whole payload if `characters` exceeds MAX_CHARACTERS_PER_WORLD, or if any
 *  two characters share the same IGN (case-insensitive, the same identity toCharacterKey
 *  uses everywhere). exportWorldJson can produce neither, since it writes one world's roster,
 *  itself capped at MAX_CHARACTERS_PER_WORLD with every IGN unique, so a file violating either
 *  was hand-edited or corrupted rather than a real export. Both are a hard reject rather than a
 *  silent truncate or dedupe, so nothing is dropped without the user learning the file itself
 *  is the problem. */
export function parseImportedWorldPayload(value: unknown): WorldExportPayload | null {
  if (!isObject(value) || value.kind !== "world" || typeof value.worldID !== "number") return null;
  if (!Array.isArray(value.characters)) return null;
  if (value.characters.length > MAX_CHARACTERS_PER_WORLD) return null;
  const characters = value.characters
    .map(parseImportedCharacterRecord)
    .filter((c): c is StoredCharacterRecord => c !== null);
  if (characters.length === 0) return null;
  const characterKeys = characters.map(toCharacterKey);
  if (new Set(characterKeys).size !== characterKeys.length) return null;
  // Every character in a real export lives on the exported world (exportWorldJson writes one
  // world's roster), so a mismatch means the file was edited.
  if (characters.some((c) => c.worldID !== value.worldID)) return null;

  const legionArtifact = isObject(value.legionArtifact) ? parseLegionArtifactEntry(value.legionArtifact) : undefined;
  const scouterLegion = isObject(value.scouterLegion) ? parseScouterLegionEntry(value.scouterLegion) : undefined;
  const mainCharacterKey = typeof value.mainCharacterKey === "string" ? value.mainCharacterKey : null;
  const championCharacterKeys = Array.isArray(value.championCharacterKeys)
    ? value.championCharacterKeys.filter((k): k is string => typeof k === "string")
    : [];

  return {
    kind: "world",
    version: 1,
    worldID: value.worldID,
    characters,
    legionArtifact: legionArtifact && !isEmptyLegionArtifactEntry(legionArtifact) ? legionArtifact : undefined,
    scouterLegion: scouterLegion && !isEmptyScouterLegionEntry(scouterLegion) ? scouterLegion : undefined,
    linkSkillTotals: parseOptionalLinkSkills(value.linkSkillTotals),
    mainCharacterKey,
    championCharacterKeys,
  };
}

/** The world-scoped data a single-character export carries, so the importer's Scouter has
 *  every input: the Scouter's Legion answers (Wild Hunter rank and the two artifact effects),
 *  the Legion Artifact board, and the Legion panel's link skill totals. */
export interface CharacterExportWorldData {
  scouterLegion?: StoredScouterLegion;
  legionArtifact?: StoredLegionArtifact;
  linkSkillTotals?: LinkSkillsData;
}

/** A single-character export file. Exports made before this wrapper existed are the bare
 *  StoredCharacterRecord, which parseImportedCharacterFile still accepts. */
export interface CharacterExportPayload {
  kind: "character";
  version: 1;
  character: StoredCharacterRecord;
  world: CharacterExportWorldData;
}

/** Parses a single-character export: the current wrapper, or an older bare record with no
 *  world data. The record goes through parseImportedCharacterRecord either way. */
export function parseImportedCharacterFile(
  value: unknown,
): { record: StoredCharacterRecord; world: CharacterExportWorldData } | null {
  if (!isObject(value) || value.kind !== "character") {
    const record = parseImportedCharacterRecord(value);
    return record ? { record, world: {} } : null;
  }
  const record = parseImportedCharacterRecord(value.character);
  if (!record) return null;
  const world = isObject(value.world) ? value.world : {};
  const legionArtifact = isObject(world.legionArtifact) ? parseLegionArtifactEntry(world.legionArtifact) : undefined;
  const scouterLegion = isObject(world.scouterLegion) ? parseScouterLegionEntry(world.scouterLegion) : undefined;
  return {
    record,
    world: {
      legionArtifact: legionArtifact && !isEmptyLegionArtifactEntry(legionArtifact) ? legionArtifact : undefined,
      scouterLegion: scouterLegion && !isEmptyScouterLegionEntry(scouterLegion) ? scouterLegion : undefined,
      linkSkillTotals: parseOptionalLinkSkills(world.linkSkillTotals),
    },
  };
}

/** Whether a world already holds any Legion data of its own. */
export function worldHasLegionData(store: CharactersStore, worldId: number): boolean {
  const key = String(worldId);
  return Boolean(store.legionArtifactByWorld[key] || store.scouterLegionByWorld[key] || store.linkSkillTotalsByWorld[key]);
}

function parseWorldScopedRoles(
  parsed: Record<string, unknown>,
  charactersById: Record<string, StoredCharacterRecord>,
): Pick<CharactersStore, "mainCharacterIdByWorld" | "championCharacterIdsByWorld"> {
  const mainCharacterIdByWorld: Record<string, string> = {};
  if (isObject(parsed.mainCharacterIdByWorld)) {
    for (const [worldId, charId] of Object.entries(parsed.mainCharacterIdByWorld)) {
      if (typeof charId === "string" && charactersById[charId]) {
        mainCharacterIdByWorld[worldId] = charId;
      }
    }
  }

  const championCharacterIdsByWorld: Record<string, string[]> = {};
  if (isObject(parsed.championCharacterIdsByWorld)) {
    for (const [worldId, ids] of Object.entries(parsed.championCharacterIdsByWorld)) {
      if (Array.isArray(ids)) {
        championCharacterIdsByWorld[worldId] = ids.filter(
          (entry): entry is string =>
            typeof entry === "string" && Boolean(charactersById[entry]),
        );
      }
    }
  }

  return { mainCharacterIdByWorld, championCharacterIdsByWorld };
}

function parseLinkSkillsEntry(val: Record<string, unknown>): LinkSkillsData {
  const entry: LinkSkillsData = {};
  for (const [skillId, level] of Object.entries(val)) {
    if (!LINK_SKILL_IDS.has(skillId as LinkSkillId)) continue;
    if (typeof level === "number") entry[skillId as LinkSkillId] = level;
  }
  return entry;
}

/** Per-character `linkSkills` field parse. Unlike vMatrix's untyped `parseOptionalRecord`,
 *  this validates shape, dropping unknown skill ids and non-number levels, via the same
 *  `parseLinkSkillsEntry` the old per-world map used. Link skill levels feed directly into
 *  the Scouter damage calc payload, where a malformed value isn't merely cosmetic. */
function parseOptionalLinkSkills(raw: unknown): LinkSkillsData | undefined {
  if (!isObject(raw)) return undefined;
  const entry = parseLinkSkillsEntry(raw);
  return Object.keys(entry).length > 0 ? entry : undefined;
}

/** Converts the setup wizard's string-valued draft (`{ elementalism: "3", ... }`) into the
 *  numeric shape committed to permanent storage. */
export function linkSkillsDraftToStored(draft: Partial<Record<LinkSkillId, string | number>>): LinkSkillsData {
  const entry: LinkSkillsData = {};
  for (const [skillId, val] of Object.entries(draft)) {
    if (!LINK_SKILL_IDS.has(skillId as LinkSkillId)) continue;
    const level = typeof val === "string" ? parseInt(val, 10) : val;
    if (typeof level === "number" && !isNaN(level)) entry[skillId as LinkSkillId] = level;
  }
  return entry;
}

/** Converts committed link skill levels back into the wizard's string-valued draft, for
 *  prefilling `LinkSkillsSetupStep` on first land. */
export function linkSkillsStoredToDraft(data: LinkSkillsData): Partial<Record<LinkSkillId, string>> {
  const draft: Partial<Record<LinkSkillId, string>> = {};
  for (const [skillId, level] of Object.entries(data)) {
    draft[skillId as LinkSkillId] = String(level);
  }
  return draft;
}

const WH_LEGION_RANKS = new Set<string>(["B", "A", "S", "SS", "SSS"]);
const MAX_LEGION_ARTIFACT_LEVEL = 60;

function parseStoredLegionCrystal(val: unknown): StoredLegionCrystal | null {
  if (!isObject(val)) return null;
  const level = typeof val.level === "number" ? Math.max(0, Math.min(5, Math.floor(val.level))) : 0;
  const stats = Array.isArray(val.stats)
    ? val.stats.map((s) => (typeof s === "string" ? s : null))
    : [];
  return { level, stats };
}

function parseScouterLegionEntry(val: Record<string, unknown>): StoredScouterLegion {
  const entry: StoredScouterLegion = {};
  if (typeof val.wildHunterRank === "string" && (val.wildHunterRank === "none" || WH_LEGION_RANKS.has(val.wildHunterRank))) {
    entry.wildHunterRank = val.wildHunterRank as WhLegionRank | "none";
  }
  if (val.artifactExtraTarget === true) entry.artifactExtraTarget = true;
  if (typeof val.artifactFinalAttackDmg === "number" && val.artifactFinalAttackDmg > 0) {
    entry.artifactFinalAttackDmg = Math.min(Math.floor(val.artifactFinalAttackDmg), LEGION_ARTIFACT_FINAL_ATK_MAX);
  }
  return entry;
}

function isEmptyScouterLegionEntry(entry: StoredScouterLegion): boolean {
  return entry.wildHunterRank === undefined && !entry.artifactExtraTarget && entry.artifactFinalAttackDmg === undefined;
}

function parseScouterLegionByWorld(raw: unknown): Record<string, StoredScouterLegion> {
  if (!isObject(raw)) return {};
  const result: Record<string, StoredScouterLegion> = {};
  for (const [worldId, val] of Object.entries(raw)) {
    if (!isObject(val)) continue;
    const entry = parseScouterLegionEntry(val);
    if (!isEmptyScouterLegionEntry(entry)) result[worldId] = entry;
  }
  return result;
}

function parseLegionArtifactEntry(val: Record<string, unknown>): StoredLegionArtifact {
  const entry: StoredLegionArtifact = {};
  if (typeof val.artifactLevel === "number") {
    entry.artifactLevel = Math.max(0, Math.min(MAX_LEGION_ARTIFACT_LEVEL, Math.floor(val.artifactLevel)));
  }
  if (Array.isArray(val.crystals)) {
    const crystals = val.crystals.map(parseStoredLegionCrystal).filter((c): c is StoredLegionCrystal => c !== null);
    if (crystals.length > 0) entry.crystals = crystals;
  }
  return entry;
}

function isEmptyLegionArtifactEntry(entry: StoredLegionArtifact): boolean {
  return entry.artifactLevel === undefined && entry.crystals === undefined;
}

function parseLinkSkillTotalsByWorld(raw: unknown): Record<string, LinkSkillsData> {
  if (!isObject(raw)) return {};
  const result: Record<string, LinkSkillsData> = {};
  for (const [worldId, val] of Object.entries(raw)) {
    const entry = parseOptionalLinkSkills(val);
    if (entry) result[worldId] = entry;
  }
  return result;
}

function parseLegionArtifactByWorld(raw: unknown): Record<string, StoredLegionArtifact> {
  if (!isObject(raw)) return {};
  const result: Record<string, StoredLegionArtifact> = {};
  for (const [worldId, val] of Object.entries(raw)) {
    if (!isObject(val)) continue;
    const entry = parseLegionArtifactEntry(val);
    if (!isEmptyLegionArtifactEntry(entry)) result[worldId] = entry;
  }
  return result;
}

// Entries for characters no longer in the store are dropped.
function parseScouterSeenByCharacter(raw: unknown, charactersById: Record<string, StoredCharacterRecord>): Record<string, StoredScouterSeen> {
  if (!isObject(raw)) return {};
  const result: Record<string, StoredScouterSeen> = {};
  for (const [id, val] of Object.entries(raw)) {
    if (!charactersById[id] || !isObject(val) || typeof val.last !== "number") continue;
    result[id] = {
      last: val.last,
      ...(typeof val.previous === "number" ? { previous: val.previous } : {}),
      ...(typeof val.last300 === "number" ? { last300: val.last300 } : {}),
      ...(typeof val.previous300 === "number" ? { previous300: val.previous300 } : {}),
      ...(typeof val.changedAt === "string" ? { changedAt: val.changedAt } : {}),
      ...(val.seen === true ? { seen: true as const } : {}),
    };
  }
  return result;
}

/** A discarded record means a player lost a character, and everything recoverable is already
 *  recovered by this point (see parseStoredCharacterRecord), so reaching here means the entry
 *  could not identify anyone at all. Names the identity fields so the cause is visible
 *  instead of the character just being gone. */
function reportDroppedRecord(id: string, entry: unknown): void {
  const v = isObject(entry) ? entry : {};
  const shape = ["characterName", "worldID", "level", "jobName"]
    .map((field) => `${field}: ${typeof v[field]}`)
    .join(", ");
  console.error(
    `[characters] Discarded stored character "${id}": it is missing the identity fields a ` +
    `character cannot exist without (${shape}).`,
  );
}

/** Exported for the Drive restore preview (Settings), which parses the backup's
 *  copy of this store the way a real load would, returning null on a version mismatch rather
 *  than guessing at an unknown shape. */
export function parseCharactersStore(raw: string): CharactersStore | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isObject(parsed)) return null;
    if (parsed.version !== CHARACTERS_STORE_VERSION) return null;

    const charactersByIdInput = isObject(parsed.charactersById) ? parsed.charactersById : {};
    const charactersById: Record<string, StoredCharacterRecord> = {};
    for (const [id, entry] of Object.entries(charactersByIdInput)) {
      const parsedEntry = parseStoredCharacterRecord(entry, id);
      if (!parsedEntry) {
        reportDroppedRecord(id, entry);
        continue;
      }
      charactersById[id] = parsedEntry;
    }

    const order = Array.isArray(parsed.order)
      ? parsed.order.filter(
          (entry): entry is string => typeof entry === "string" && Boolean(charactersById[entry]),
        )
      : [];

    const orderSet = new Set(order);
    for (const id of Object.keys(charactersById)) {
      if (!orderSet.has(id)) order.push(id);
    }

    const { mainCharacterIdByWorld, championCharacterIdsByWorld } =
          parseWorldScopedRoles(parsed, charactersById);

    return {
      version: CHARACTERS_STORE_VERSION,
      order,
      mainCharacterIdByWorld,
      championCharacterIdsByWorld,
      charactersById,
      scouterLegionByWorld: parseScouterLegionByWorld(parsed.scouterLegionByWorld),
      legionArtifactByWorld: parseLegionArtifactByWorld(parsed.legionArtifactByWorld),
      linkSkillTotalsByWorld: parseLinkSkillTotalsByWorld(parsed.linkSkillTotalsByWorld),
      scouterSeenByCharacter: parseScouterSeenByCharacter(parsed.scouterSeenByCharacter, charactersById),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeScouterLegionForWorld(worldId: number, value: StoredScouterLegion) {
  const store = readCharactersStore();
  writeCharactersStore({ ...store, scouterLegionByWorld: { ...store.scouterLegionByWorld, [String(worldId)]: value } });
}

export function writeScouterSeen(characterId: string, value: StoredScouterSeen) {
  const store = readCharactersStore();
  writeCharactersStore({ ...store, scouterSeenByCharacter: { ...store.scouterSeenByCharacter, [characterId]: value } });
}

export function writeLegionArtifactForWorld(worldId: number, value: StoredLegionArtifact) {
  const store = readCharactersStore();
  writeCharactersStore({ ...store, legionArtifactByWorld: { ...store.legionArtifactByWorld, [String(worldId)]: value } });
}

export function writeLinkSkillTotalsForWorld(worldId: number, value: LinkSkillsData) {
  const store = readCharactersStore();
  writeCharactersStore({ ...store, linkSkillTotalsByWorld: { ...store.linkSkillTotalsByWorld, [String(worldId)]: value } });
}

/** Rewrites the roster's display order (the dashboard's My Characters list). `order` holds
 *  every character key, so callers pass a full reordered copy of the current one. */
export function writeCharacterOrder(order: string[]) {
  const store = readCharactersStore();
  writeCharactersStore({ ...store, order });
}

/* Parsed-store cache, keyed on the exact raw string it was parsed from.
 *
 * readCharactersStore() is called many times per interaction, since every tool read goes
 * through characterToolStorage, which reads the whole store per key, and parsing dominates:
 * about 3.8ms for a 60 character roster against 0.02ms to compare the raw string. Keying on
 * the string rather than invalidating explicitly means any write that bypasses
 * writeCharactersStore (Settings' hard reset, devtools, another tab) self-heals on the next
 * read, with no way for the cache to serve data that is no longer on disk.
 *
 * Never populated during SSR: readCharactersStore returns early without a window,
 * so this module-level state can't leak between requests on the server.
 *
 * Every caller gets the same object back until the stored string changes, which is what lets
 * useCharactersStore hand it to React as a snapshot. Never mutate a read result: build the next
 * store and pass it to writeCharactersStore or updateCharactersStore. */
let cachedRaw: string | null | undefined;
let cachedStore: CharactersStore | null = null;

const listeners = new Set<() => void>();

/** Calls `listener` whenever the store changes, from this tab or another one. */
export function subscribeCharactersStore(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    // A null key is a whole-storage clear, such as Settings' reset in another tab.
    if (event.key === null || event.key === CHARACTERS_STORE_STORAGE_KEY) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function writeCharactersStore(nextStore: CharactersStore) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(nextStore);
    window.localStorage.setItem(CHARACTERS_STORE_STORAGE_KEY, raw);
    // Seed the cache with what was just persisted: the serialization is already
    // paid for here, so the read that follows a write is a hit rather than a
    // re-parse. `nextStore` stands in for parseCharactersStore(raw) on the assumption that
    // callers write well-formed stores, since parsing normalizes untrusted persisted data
    // rather than values the app just built.
    cachedRaw = raw;
    cachedStore = nextStore;
    clearStorageWriteFailure("characters");
  } catch {
    // This store is the only copy of the player's character data, so swallowing the failure
    // loses whatever change triggered the write and leaves the app showing state that never
    // reached disk. Surface it instead. The realistic causes are a full quota, since this
    // payload grows with roster size, and storage being blocked entirely.
    //
    // Drop the cache rather than seeding it: `nextStore` holds a change that never
    // reached disk, and reads after a failed write must reflect what actually
    // persisted.
    cachedRaw = undefined;
    cachedStore = null;
    reportStorageWriteFailure("characters");
  }
  for (const listener of listeners) listener();
}

export function readCharactersStore(): CharactersStore {
  if (typeof window === "undefined") return createEmptyCharactersStore();
  const raw = window.localStorage.getItem(CHARACTERS_STORE_STORAGE_KEY);
  if (cachedStore && raw === cachedRaw) return cachedStore;
  cachedRaw = raw;
  cachedStore = (raw ? parseCharactersStore(raw) : null) ?? createEmptyCharactersStore();
  return cachedStore;
}

/** Applies `update` to the store as it is on disk right now and saves the result. Every change
 *  goes through a fresh read, so nothing is ever written back from an older copy. Returning the
 *  store it was given leaves storage untouched. */
export function updateCharactersStore(update: (store: CharactersStore) => CharactersStore): CharactersStore {
  const store = readCharactersStore();
  const next = update(store);
  if (next === store) return store;
  const stamped = { ...next, updatedAt: Date.now() };
  writeCharactersStore(stamped);
  return stamped;
}

export function selectCharactersList(store: CharactersStore): StoredCharacterRecord[] {
  const result: StoredCharacterRecord[] = [];
  for (const id of store.order) {
    const entry = store.charactersById[id];
    if (entry) result.push(entry);
  }
  return result;
}

export function selectCharacterById(store: CharactersStore, id: string) {
  return store.charactersById[id] ?? null;
}

export function selectCharacterByIgn(store: CharactersStore, ign: string) {
  const normalizedIgn = ign.trim().toLowerCase();
  return (
    selectCharactersList(store).find((entry) => toCharacterKey(entry) === normalizedIgn) ?? null
  );
}

/** First character in roster order that is a world main, or null. */
export function selectMainCharacter(store: CharactersStore) {
  const mainIds = new Set(Object.values(store.mainCharacterIdByWorld));
  for (const id of store.order) {
    if (mainIds.has(id)) return store.charactersById[id] ?? null;
  }
  return null;
}

export function hasStoredCompletedRequiredSetup(store: CharactersStore) {
  return selectCharactersList(store).length > 0;
}

