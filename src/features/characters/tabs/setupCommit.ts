// Turns finished setup drafts into saved character data. Every function here reads the store
// fresh and saves through rosterActions, so each write builds on what is actually on disk.

import { toCharacterKey } from "../model/characterKeys";
import {
  appendExpHistoryEntry,
  createStoredCharacterRecord,
  readCharactersStore,
  selectCharacterById,
  type CharactersStore,
  type StoredCharacterEquipment,
  type StoredEquipmentPreset,
  type StoredVMatrixData,
  type WhLegionRank,
  selectCharactersList,
  linkSkillsDraftToStored,
  writeScouterLegionForWorld,
  writeLegionArtifactForWorld,
} from "../model/charactersStore";
import { applyRefreshedCharacter, raiseLinkSkillFloors, removeCharacter, upsertCharacter } from "../model/rosterActions";
import { findClassById, type HexaSkillLevels } from "../../tools/hexa-skills/hexa-classes";
import { getClassDataByNexonJobName } from "../setup/data/classSkillData";
import { deriveWeaponHandFromWeapon } from "../setup/data/classBranch";
import { hexaStatHasData, type HexaStatNode } from "../setup/data/hexaStatData";
import { deriveInnerAbilityLine, innerAbilityHasData } from "../setup/data/innerAbilityData";
import { syncLinkSkillToSiblings } from "../setup/data/linkSkillsData";
import { ARCANE_AREAS, ALL_SACRED_AREAS, type SymbolArea, type SymbolType } from "../../tools/symbols/symbol-data";
import { maxedSymbolsFromLevels } from "../scouter/sacredSymbols";
import type { SymbolState } from "../../tools/symbols/useSymbolState";
import { removeSetupDraftForCharacter } from "../model/setupDraftStorage";
import type { StoredCharacterRecord, StoredScouterBuffs } from "../model/charactersStore";
import {
  convertStatsStepDraftToStored, deriveHasRuinForceShield, deriveIsLiberatedFromWeapon, marriageDraftToStored,
  storedStatsToStatsStepDraft,
} from "../setup/data/statsStepDraft";
import { itemUpgrades, storedEquipmentToDraft, type EquipmentDraft, type EquipmentItem } from "../setup/data/equipmentStepDraft";
import { convertOzRingsDraftToStored, storedOzRingsToOzRingsDraft } from "../setup/data/ozRingData";
import { convertBuffsDraftToStored, normalizeBuffsDraft } from "../setup/data/buffsData";
import {
  convertScouterQuestionsDraftToStored,
  resolveLegionArtifacts,
  whRankFromRoster,
  type LegionArtifactsDraft,
} from "../setup/data/scouterQuestionsData";
import {
  buildDefaultLegionArtifact,
  deriveLegionArtifactFields,
  toStoredLegionCrystals,
  type LegionArtifactBoardDraft,
} from "../setup/data/legionArtifactData";
import type { NormalizedCharacterData } from "../model/types";
import { flowIncludesStep, getRequiredSetupFlowId, type SetupFlowId } from "../setup/flows";
import type { SetupStepId } from "../setup/steps";
import type { HexaMatrixDraft, LevelInput, MarriageDraft, SetupStepDrafts } from "../setup/types";

type EquipmentPresetDraft = NonNullable<EquipmentDraft["presets"]>[number];

function draftItem(v: EquipmentItem | null | undefined) {
  if (!v?.name) return null;
  return { ...(v.id !== undefined && { id: v.id }), name: v.name, ...itemUpgrades(v) };
}

// Merges each slot individually. A slot present in `overrides` (this preset's own
// explicit picks) wins, otherwise it falls through to `base` (preset 0), so an
// untouched slot keeps mirroring preset 0 even when other slots in the same preset
// have been customized. Same per-slot model as EquipmentSetupStep.tsx's activeGrid;
// matches in-game behavior where each equipment slot mirrors independently rather
// than a whole preset diverging at once.
function draftPresetToStored(
  overrides: EquipmentPresetDraft | undefined,
  base: EquipmentPresetDraft | undefined,
): StoredEquipmentPreset {
  const o = overrides ?? {};
  const b = base ?? {};
  const field = (key: keyof EquipmentPresetDraft) => draftItem((o[key] !== undefined ? o[key] : b[key]) ?? null);
  return {
    rings: [field("ring1"), field("ring2"), field("ring3"), field("ring4")],
    skillRing: field("skillRing"),
    face: field("face"), eye: field("eye"), earring: field("earring"),
    pendants: [field("pendant1"), field("pendant2")],
    belt: field("belt"), pocket: field("pocket"),
    hat: field("hat"), cape: field("cape"), top: field("top"),
    glove: field("glove"), bottom: field("bottom"), shoe: field("shoe"),
    shoulder: field("shoulder"), medal: field("medal"),
    weapon: field("weapon"), secondary: field("secondary"), emblem: field("emblem"),
    android: field("android"), heart: field("heart"), badge: field("badge"),
  };
}

function equipmentDraftToStored(d: EquipmentDraft): StoredCharacterEquipment {
  {
    const base = d.presets?.[0];
    const presetAt = (i: number) => draftPresetToStored(d.presets?.[i], base);
    return {
      presets: [presetAt(0), presetAt(1), presetAt(2)],
      // Always saved as preset 1, regardless of which tab was last open while editing.
      // The tab switcher isn't an explicit "this is my active loadout" choice, so trusting
      // it would silently save whatever preset the user happened to edit last.
      activePreset: 0,
      title: draftItem(d.title ?? null),
      totems: [draftItem(d.totem1 ?? null), draftItem(d.totem2 ?? null), draftItem(d.totem3 ?? null)],
      pets: [draftItem(d.pet1 ?? null), draftItem(d.pet2 ?? null), draftItem(d.pet3 ?? null)],
      petEquips: [draftItem(d.petEquip1 ?? null), draftItem(d.petEquip2 ?? null), draftItem(d.petEquip3 ?? null)],
    };
  }
}

// ── Symbols: fold equipment-step levels into the calculator's tools.symbols ───

interface SavedSymbols { type: SymbolType; symbols: Record<string, SymbolState> }

function findSymbolArea(name: string): { area: SymbolArea; type: SymbolType } | null {
  const arcane = ARCANE_AREAS.find((a) => a.name === name);
  if (arcane) return { area: arcane, type: "arcane" };
  const sacred = ALL_SACRED_AREAS.find((a) => a.name === name);
  if (sacred) return { area: sacred, type: "sacred" };
  return null;
}

/** Merge per region: set level, preserving existing calculator fields. */
function buildSymbolsToolData(existing: SavedSymbols | null, levels: Record<string, string>): SavedSymbols {
  const symbols: Record<string, SymbolState> = { ...existing?.symbols };
  for (const [name, raw] of Object.entries(levels)) {
    const level = Number(raw) || 0;
    const found = findSymbolArea(name);
    if (!found) continue;
    const prev = symbols[name];
    // Skip only when there's nothing to update yet (an untouched area shouldn't create a
    // fresh 0-level calculator entry). An existing entry must still update down to 0, or
    // clearing/zeroing a level in the equipment step silently no-ops.
    if (!prev && level < 1) continue;
    symbols[name] = prev
      ? { ...prev, level }
      : { level, current: 0, daily: found.area.daily, weeklyEnabled: found.type === "arcane" };
  }
  return { type: existing?.type ?? "arcane", symbols };
}

// A link skill's mastery reads as one identical number across every character sharing it. A
// Link Skills draft from this run means someone looked at the pre-filled value and kept or
// changed it, so that value becomes every same-world sibling's synced truth (clamped at the
// level-proven floor). Without one, nobody made a deliberate choice, so a stale sibling is only
// raised and never pulled down to a number nobody chose.
function syncOrPropagateLinkSkills(linkSkillsDraft: SetupStepDrafts["link_skills"], saved: StoredCharacterRecord): void {
  if (linkSkillsDraft) {
    syncLinkSkillToSiblings(saved, selectCharactersList(readCharactersStore()), upsertCharacter);
  } else {
    raiseLinkSkillFloors(saved.worldID);
  }
}

const WH_LEGION_RANK_SET = new Set<string>(["B", "A", "S", "SS", "SSS"]);

// Resolves the world's WH Legion rank: roster-derived wins, then the manual pick, then
// whatever was stored. `manual` is undefined when this session never touched the question, in
// which case the existing value must be preserved, since writeScouterLegionForWorld replaces
// the whole per-world blob and dropping it would erase the rank on every unrelated finish.
// It is "none" when someone explicitly picked "No Wild Hunter" or cleared a previous bracket
// pick. "none" is checked explicitly rather than falling through to the WH_LEGION_RANK_SET
// check below, which would resolve it to undefined and make it indistinguishable from never
// having answered, leaving anyone without a Wild Hunter unable to satisfy a completeness
// check.
function resolveWhLegionRank(
  derived: WhLegionRank | null,
  manual: string | undefined,
  existing: WhLegionRank | "none" | undefined,
): WhLegionRank | "none" | undefined {
  if (derived) return derived;
  if (manual === undefined) return existing;
  if (manual === "none") return "none";
  return WH_LEGION_RANK_SET.has(manual) ? (manual as WhLegionRank) : undefined;
}

/**
 * Re-derives the world's WH Legion rank from its roster and persists it if it changed, for
 * the roster changes that never go through the Stats questionnaire: a character added by
 * quick setup, an existing Wild Hunter leveling into a new bracket via auto-refresh, and a
 * deletion. `excludeKey` covers the last of those, keeping a just-removed Wild Hunter from
 * counting toward its own re-derivation.
 *
 * A roster with no Wild Hunter never touches storage, since that would erase a legitimate
 * manual pick for one who simply is not tracked locally. The same holds after a delete: the
 * real character may still exist in game, so its rank is not cleared to "none".
 */
function syncWhLegionRankForWorld(worldId: number, base?: StoredCharacterRecord, excludeKey?: string): void {
  const store = readCharactersStore();
  const worldRoster = selectCharactersList(store)
    .filter((c) => c.worldID === worldId && (!excludeKey || toCharacterKey(c) !== excludeKey));
  const legionRoster = base && !worldRoster.some((c) => toCharacterKey(c) === toCharacterKey(base))
    ? [...worldRoster, base]
    : worldRoster;
  const derived = whRankFromRoster(legionRoster);
  if (!derived) return;
  const existingLegion = store.scouterLegionByWorld[String(worldId)];
  if (existingLegion?.wildHunterRank === derived) return;
  writeScouterLegionForWorld(worldId, { ...existingLegion, wildHunterRank: derived });
}

// A freshly unlocked Legion Artifact starts at Artifact Level 1, not 0, since namu.wiki's
// level table numbers from 1 like character level. It already has its first 3 crystals
// (Orange Mushroom, Slime, Horny Mushroom) at Crystal Level 1 with these 3 default lines,
// per namu.wiki: "미변경 시 기본 할당 옵션은
// '올스탯 증가', '최대 HP/MP 증가', '공격력/마력 증가'이다" ("if unchanged, the default
// assigned options are All Stat, Max HP/MP, ATT/Magic ATT"), and Crystal Grade 1 costs 0
// AP, so it is automatic rather than a player action. No setup flow asks for a real Artifact
// Level or crystal config, making this the one piece of Legion Artifact data safe to assume
// for every player whatever their progress.
//
// Seeded lazily, once per world, the first time a character is saved on a world with no real
// Legion Artifact data yet. Never overwrites real data.
function ensureLegionArtifactDefaultForWorld(worldId: number): void {
  const store = readCharactersStore();
  if (store.legionArtifactByWorld[String(worldId)]) return;
  writeLegionArtifactForWorld(worldId, buildDefaultLegionArtifact());
}

/**
 * Resolves and persists this world's Legion data (WH rank, Maple Union artifacts) from the
 * Stats questionnaire's answers and, in full_setup, the Legion Artifacts board. The world's
 * data is account-level, so it is saved world-scoped rather than on the character.
 */
function applyScouterLegionForWorld(
  store: CharactersStore,
  character: StoredCharacterRecord,
  whLegionDraft: string | undefined,
  legionArtifactsDraft: LegionArtifactsDraft | undefined,
  board: LegionArtifactBoardDraft | undefined,
): void {
  // The rank comes from the highest Wild Hunter in this world's roster (including the
  // character being set up, in case it is the Wild Hunter) when there is one; otherwise the
  // manual pick, then the stored value.
  const worldRoster = selectCharactersList(store).filter((c) => c.worldID === character.worldID);
  const legionRoster = worldRoster.some((c) => toCharacterKey(c) === toCharacterKey(character))
    ? worldRoster
    : [...worldRoster, character];
  const existingLegion = store.scouterLegionByWorld[String(character.worldID)];
  const wildHunterRank = resolveWhLegionRank(whRankFromRoster(legionRoster), whLegionDraft, existingLegion?.wildHunterRank);
  writeScouterLegionForWorld(character.worldID, {
    ...(wildHunterRank ? { wildHunterRank } : {}),
    ...resolveLegionArtifacts(legionArtifactsDraft, existingLegion),
  });
  // The full 9-crystal board is real Legion Artifact data rather than a scouter input, so it
  // lives in its own per-world store. What is already stored is kept when this session did not
  // touch it, such as a second character on the same world finishing without revisiting the
  // step.
  if (board) {
    const existingArtifact = store.legionArtifactByWorld[String(character.worldID)];
    // board.artifactLevel is a string that can be empty without being undefined, when the
    // level input was cleared mid-edit (see clampArtifactLevelInput). A truthy check rather
    // than !== undefined is required so a blank field reads as untouched and falls back to
    // existingArtifact, instead of Number("") collapsing to 0.
    const artifactLevel = board.artifactLevel ? Number(board.artifactLevel) : existingArtifact?.artifactLevel;
    const crystals = toStoredLegionCrystals(board.crystals, artifactLevel ?? 0) ?? existingArtifact?.crystals;
    writeLegionArtifactForWorld(character.worldID, {
      ...(artifactLevel !== undefined ? { artifactLevel } : {}),
      ...(crystals ? { crystals } : {}),
    });
  }
  ensureLegionArtifactDefaultForWorld(character.worldID);
}

// The Buffs step's Maxed Symbols (scouter/sacredSymbols.ts): which Sacred Symbols are at Lv 11,
// each boosting its own boss. The Equipment step's Symbols substep has the real levels, so
// saving it derives the list, both ways, rather than asking again; the old all-or-nothing
// maxedSacredSymbol answer is dropped once the list exists.
function withDerivedMaxedSymbols(buffs: StoredScouterBuffs | undefined, symbolsData: SavedSymbols | null): StoredScouterBuffs | undefined {
  const maxedSymbols = symbolsData ? maxedSymbolsFromLevels(symbolsData.symbols) : null;
  if (!maxedSymbols) return buffs;
  const next: StoredScouterBuffs = { ...buffs, maxedSymbols };
  delete next.maxedSacredSymbol;
  return next;
}

function buildVMatrixDataForRecord(vMatrix: Record<string, LevelInput>): StoredVMatrixData | null {
  const levels: Record<string, number> = {};
  for (const [name, level] of Object.entries(vMatrix)) {
    const n = Math.round(Number(level));
    if (Number.isFinite(n) && n > 0) levels[name] = n;
  }
  return Object.keys(levels).length > 0 ? { levels } : null;
}

// The setup step's own draft keeps skill levels as strings (blank until touched); the
// calculator/profile side need real numbers, so convert here at the storage boundary.
function toNumericHexaSkillLevels(raw: HexaMatrixDraft): HexaSkillLevels {
  const toNum = (v: unknown) => Number(v) || 0;
  const toNumArr = (v: unknown) => (Array.isArray(v) ? v.map(toNum) : []);
  return {
    origin: Math.max(1, toNum(raw.origin) || 1),
    ascent: toNum(raw.ascent),
    skill3: toNum(raw.skill3),
    mastery: toNumArr(raw.mastery),
    enhancement: toNumArr(raw.enhancement),
    common: toNumArr(raw.common),
  };
}

// 6th-job HEXA Skills data (origin, mastery, enhancement, common, ascent), persisted to
// tools.hexaSkills. HEXA Stat is stripped out and lives in its own key, see below.
function buildHexaSkillsToolData(jobName: string, hexa: HexaMatrixDraft): { className: string; levels: HexaSkillLevels } | null {
  const classData = getClassDataByNexonJobName(jobName);
  const hexaClassId = classData?.id === "sia_astelle" ? "sia" : classData?.id;
  const classDef = hexaClassId ? findClassById(hexaClassId) : null;
  return classDef ? { className: classDef.className, levels: toNumericHexaSkillLevels(hexa) } : null;
}

// HEXA Stat is its own progression system, stored separately from the HEXA Skills calculator
// under tools.hexaStat. Only persisted when at least one node has data.
function buildHexaStatToolData(hexa: HexaMatrixDraft): { nodes: HexaStatNode[] } | null {
  const nodes = hexa.hexaStat;
  return Array.isArray(nodes) && hexaStatHasData(nodes) ? { nodes } : null;
}

// ── Saving a finished flow ───────────────────────────────────────────────────
//
// One pass for every flow. Each step below folds its own draft into the record, and only the
// steps the flow owns are applied, so a draft left over from an abandoned flow (Equipment typed
// during Full Setup before backing out to finish Quick Setup) never leaks in, and everything a
// flow does not own is kept as it was.
//
// A draft never carries an active preset: the preset tabs used while editing are not an
// explicit "this is live in game" choice. A new character saves preset 1; a saved one keeps
// whichever preset the profile's "Set active" button last chose.

type StepSaver = (record: StoredCharacterRecord, drafts: SetupStepDrafts, existing: StoredCharacterRecord | null) => StoredCharacterRecord;

const saveStats: StepSaver = (record, drafts, existing) => {
  const statsDraft = drafts.stats ?? {};
  const { stats, isLiberated, weaponHand, hasRuinForceShield, soul } = convertStatsStepDraftToStored(statsDraft, record.level);
  if (stats.hyperStat) stats.hyperStat.activePreset = existing?.stats.hyperStat?.activePreset ?? 0;
  if (stats.innerAbility) stats.innerAbility.activePreset = existing?.stats.innerAbility?.activePreset ?? 0;
  const merged = { ...record.stats, ...stats };
  // Real Inner Ability lines decide the scouter-facing line; the manual Quick Questions answer
  // only stands in while there are none.
  const innerAbilityLine = innerAbilityHasData(merged.innerAbility)
    ? (deriveInnerAbilityLine(merged.innerAbility) ?? "neither")
    : convertScouterQuestionsDraftToStored(statsDraft)?.innerAbilityLine;
  return {
    ...record,
    stats: merged, isLiberated, weaponHand, hasRuinForceShield, soul,
    scouter: innerAbilityLine ? { ...record.scouter, innerAbilityLine } : record.scouter,
  };
};

const saveEquipment: StepSaver = (record, drafts, existing) => {
  if (!drafts.equipment) return record;
  const equipment = equipmentDraftToStored(drafts.equipment);
  if (existing) equipment.activePreset = existing.equipment.activePreset;
  // Symbol levels live with the Symbol Tracker's data, and crossing Lv 11 there changes the
  // Buffs step's Maxed Symbols.
  const symbols = drafts.equipment.symbolLevels
    ? buildSymbolsToolData((record.tools?.symbols as SavedSymbols | undefined) ?? null, drafts.equipment.symbolLevels)
    : null;
  const buffs = withDerivedMaxedSymbols(record.scouter?.buffs, symbols);
  return {
    ...record,
    equipment,
    tools: symbols ? { ...record.tools, symbols } : record.tools,
    scouter: buffs !== record.scouter?.buffs ? { ...record.scouter, buffs } : record.scouter,
  };
};

const saveHexaMatrix: StepSaver = (record, drafts, existing) => {
  if (!drafts.hexa_matrix) return record;
  const skills = buildHexaSkillsToolData(record.jobName, drafts.hexa_matrix);
  const stat = buildHexaStatToolData(drafts.hexa_matrix);
  const savedNodes = (existing?.tools?.hexaStat as { nodes?: HexaStatNode[] } | undefined)?.nodes;
  return {
    ...record,
    tools: {
      ...record.tools,
      // Spread over what is saved, to keep the HEXA Skills tool's own fields (desired levels).
      ...(skills ? { hexaSkills: { ...(record.tools?.hexaSkills as object | undefined), ...skills } } : null),
      ...(stat ? { hexaStat: { nodes: stat.nodes.map((node, i) => ({ ...node, activePreset: savedNodes?.[i]?.activePreset ?? 0 })) } } : null),
    },
  };
};

// In flow order, except Buffs before Equipment: Equipment's symbol levels have the last word
// on Maxed Symbols. The steps the Scouter steps open on are the saved values, so one of those
// that converts to nothing was cleared on purpose and saves as nothing.
const STEP_SAVERS: [SetupStepId, StepSaver][] = [
  ["gender", (record, drafts) => ({ ...record, gender: drafts.gender ?? null })],
  ["marriage", (record, drafts) => ({ ...record, marriage: marriageDraftToStored(drafts.marriage) })],
  ["stats", saveStats],
  ["oz_rings", (record, drafts) => (drafts.oz_rings
    ? { ...record, scouter: { ...record.scouter, ozRings: convertOzRingsDraftToStored(drafts.oz_rings) ?? undefined } }
    : record)],
  ["buffs", (record, drafts) => (drafts.buffs
    ? { ...record, scouter: { ...record.scouter, buffs: convertBuffsDraftToStored(normalizeBuffsDraft(drafts.buffs)) ?? undefined } }
    : record)],
  ["equipment", saveEquipment],
  ["familiars", (record, drafts, existing) => (drafts.familiars
    ? { ...record, familiars: { ...drafts.familiars, activePreset: existing?.familiars?.activePreset ?? 0 } }
    : record)],
  ["link_skills", (record, drafts) => (drafts.link_skills ? { ...record, linkSkills: linkSkillsDraftToStored(drafts.link_skills) } : record)],
  ["v_matrix", (record, drafts) => {
    const vMatrix = drafts.v_matrix ? buildVMatrixDataForRecord(drafts.v_matrix) : null;
    return vMatrix ? { ...record, vMatrix } : record;
  }],
  ["hexa_matrix", saveHexaMatrix],
];

// Genesis Liberation, the weapon's hands and a Ruin Force Shield are all visible on the gear
// itself, so known gear is definitive either way and beats the manual answers.
function withGearProvenAnswers(record: StoredCharacterRecord): StoredCharacterRecord {
  return {
    ...record,
    isLiberated: deriveIsLiberatedFromWeapon(record.equipment) ?? record.isLiberated,
    weaponHand: deriveWeaponHandFromWeapon(record.equipment) ?? record.weaponHand,
    hasRuinForceShield: deriveHasRuinForceShield(record.equipment) ?? record.hasRuinForceShield,
  };
}

// The Stats questionnaire asks the world's Wild Hunter rank and Legion Artifact lines. Full
// Setup's own Legion Artifacts board, where it assigned one of those lines, proves it over the
// manual answer, field by field.
function saveStatsWorldAnswers(store: CharactersStore, record: StoredCharacterRecord, flowId: SetupFlowId, drafts: SetupStepDrafts): void {
  const questions = drafts.stats?.scouterQuestions;
  const board = flowIncludesStep(flowId, "legion_artifacts") ? drafts.legion_artifacts ?? {} : undefined;
  applyScouterLegionForWorld(store, record, questions?.whLegion, board ? { ...questions, ...deriveLegionArtifactFields(board) } : questions, board);
}

/** The flows that save a character for the first time; the rest edit one that is saved. */
const FIRST_SAVE_FLOWS: ReadonlySet<SetupFlowId> = new Set<SetupFlowId>([getRequiredSetupFlowId(), "full_setup", "maplescouter_setup"]);

/** Saves what a finished setup flow collected onto the character. */
export function commitSetupFlow(character: NormalizedCharacterData, flowId: SetupFlowId, drafts: SetupStepDrafts): void {
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  const firstSaveFlow = FIRST_SAVE_FLOWS.has(flowId);
  if (!existing && !firstSaveFlow) return;

  let record = existing ?? createStoredCharacterRecord({ character });
  for (const [stepId, save] of STEP_SAVERS) {
    if (flowIncludesStep(flowId, stepId)) record = save(record, drafts, existing);
  }
  if (flowIncludesStep(flowId, "stats") || flowIncludesStep(flowId, "equipment")) record = withGearProvenAnswers(record);
  if (firstSaveFlow) record = { ...record, expHistory: appendExpHistoryEntry(record.expHistory, character.level, character.exp) };

  if (flowIncludesStep(flowId, "stats")) saveStatsWorldAnswers(store, record, flowId, drafts);
  upsertCharacter(record);

  if (firstSaveFlow) {
    removeSetupDraftForCharacter(character);
    if (!flowIncludesStep(flowId, "stats")) {
      syncWhLegionRankForWorld(record.worldID, record);
      ensureLegionArtifactDefaultForWorld(record.worldID);
    }
  }
  const linkSkillsDraft = flowIncludesStep(flowId, "link_skills") ? drafts.link_skills : undefined;
  if (firstSaveFlow || linkSkillsDraft) syncOrPropagateLinkSkills(linkSkillsDraft, record);
}

/**
 * Stale (past `expiresAt`) mains and champions to auto-refresh in the background, scoped
 * to the world the directory is showing. `worldId` null is the explicit "All worlds"
 * view, which sweeps every world.
 *
 * Scoped rather than account-wide because the lookup API's per-IP minute cap is small
 * and shared with the visitor's own searches: spending it on worlds that aren't on
 * screen only delays the characters they are actually looking at.
 */
export function collectStaleWorldCharacters(
  worldId: number | null,
  mainKeyByWorld: Record<string, string>,
  championKeysByWorld: Record<string, string[]>,
  byKey: Map<string, StoredCharacterRecord>,
): StoredCharacterRecord[] {
  const now = Date.now();
  const inScope = (world: string) => worldId === null || world === String(worldId);
  const seen = new Set<string>();
  const stale: StoredCharacterRecord[] = [];
  const consider = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    const character = byKey.get(key);
    if (character && now > character.expiresAt) stale.push(character);
  };
  for (const [world, key] of Object.entries(mainKeyByWorld)) {
    if (inScope(world)) consider(key);
  }
  for (const [world, keys] of Object.entries(championKeysByWorld)) {
    if (!inScope(world)) continue;
    for (const key of keys) consider(key);
  }
  return stale;
}


/** The draft the HEXA Matrix step opens on for a saved character: its saved skill levels with
 *  the HEXA Stat nodes alongside, the shape the step itself edits. */
function hexaValueFromStoredCharacter(hexaClassDef: ReturnType<typeof findClassById>, storedCharacter: StoredCharacterRecord | null): HexaMatrixDraft | undefined {
  if (!hexaClassDef || !storedCharacter) return undefined;
  const savedSkills = storedCharacter.tools?.hexaSkills as { levels?: HexaSkillLevels } | undefined;
  const savedStat = storedCharacter.tools?.hexaStat as { nodes?: HexaStatNode[] } | undefined;
  if (!savedSkills?.levels && !savedStat?.nodes) return undefined;
  return { ...savedSkills?.levels, hexaStat: savedStat?.nodes };
}

/** Every step's draft for a character that is already saved, built from what is saved. A flow
 *  always opens on these, so a step the player skips past or never changes saves back exactly
 *  what was there, rather than a blank that would wipe it. */
export function buildSeededStepDrafts(jobName: string, storedCharacter: StoredCharacterRecord | null): SetupStepDrafts {
  const savedMarriage = storedCharacter?.marriage;
  const marriageValue: MarriageDraft | undefined = typeof savedMarriage?.isMarried === "boolean"
    ? { married: savedMarriage.isMarried, partnerName: savedMarriage.isMarried ? savedMarriage.partnerName ?? "" : "" }
    : undefined;
  const equipmentSymbols = storedCharacter?.tools?.symbols as { symbols?: Record<string, SymbolState> } | undefined;
  const classData = getClassDataByNexonJobName(jobName);
  const hexaClassDef = classData?.id ? findClassById(classData.id) : null;
  return {
    gender: storedCharacter?.gender ?? null,
    marriage: marriageValue,
    // Seeded from the character's saved stats rather than blank. The Stats step's finish
    // path merges its draft onto the existing record wholesale (see applyStatsDraftToRoster),
    // so starting blank meant finishing without retyping every field wiped whatever was not
    // retyped.
    stats: storedCharacter
      ? storedStatsToStatsStepDraft({
          ...storedCharacter,
          innerAbilityLine: storedCharacter.scouter?.innerAbilityLine,
        })
      : undefined,
    equipment: storedCharacter
      ? storedEquipmentToDraft(storedCharacter.equipment, equipmentSymbols?.symbols)
      : undefined,
    v_matrix: storedCharacter?.vMatrix?.levels && Object.keys(storedCharacter.vMatrix.levels).length > 0
      ? storedCharacter.vMatrix.levels
      : undefined,
    hexa_matrix: hexaValueFromStoredCharacter(hexaClassDef, storedCharacter),
    familiars: storedCharacter?.familiars,
    // Seeded like every other step above. Without this, reopening Oz Rings on a character
    // that had already answered it started blank even though the stored ring levels were
    // intact.
    oz_rings: storedCharacter ? storedOzRingsToOzRingsDraft(storedCharacter.scouter?.ozRings) : undefined,
  };
}

/** Removes the character, re-deriving the world's Wild Hunter Legion rank without it so
 *  deleting the highest-ranked one falls to the next rather than leaving the rank stuck. */
export function removeCharacterAndDraft(character: StoredCharacterRecord): void {
  const key = toCharacterKey(character);
  syncWhLegionRankForWorld(character.worldID, undefined, key);
  removeSetupDraftForCharacter(character);
  removeCharacter(key);
}

/** Saves a fresh lookup onto its saved character. A Wild Hunter leveling into a new legion
 *  bracket updates the world's derived rank the same way finishing a setup for it would. */
export function saveRefreshedCharacter(fresh: NormalizedCharacterData): void {
  const saved = applyRefreshedCharacter(fresh);
  if (saved) syncWhLegionRankForWorld(saved.worldID, saved);
}

/** After a character arrives by import: raise any link skill floor it changes and make sure
 *  its world has the starting Legion Artifact. */
export function settleImportedCharacter(worldId: number): void {
  raiseLinkSkillFloors(worldId);
  ensureLegionArtifactDefaultForWorld(worldId);
}
