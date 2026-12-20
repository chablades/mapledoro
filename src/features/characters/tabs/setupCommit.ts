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
  type StoredFamiliarsData,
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
import type { StoredCharacterRecord, StoredCharacterStats, StoredScouterBuffs } from "../model/charactersStore";
import {
  convertStatsStepDraftToStored, deriveHasRuinForceShield, deriveIsLiberatedFromWeapon, marriageDraftToStored,
  storedStatsToStatsStepDraft, type StatsStepDraft,
} from "../setup/data/statsStepDraft";
import { itemUpgrades, storedEquipmentToDraft, type EquipmentDraft, type EquipmentItem } from "../setup/data/equipmentStepDraft";
import { convertOzRingsDraftToStored, EMPTY_OZ_RINGS_DRAFT, storedOzRingsToOzRingsDraft } from "../setup/data/ozRingData";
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

function readExistingSymbols(character: NormalizedCharacterData): SavedSymbols | null {
  const existing = selectCharacterById(readCharactersStore(), toCharacterKey(character));
  const saved = existing?.tools?.symbols;
  return saved && typeof saved === "object" ? (saved as SavedSymbols) : null;
}

function buildSymbolsToolDataForRecord(character: NormalizedCharacterData, equipment: EquipmentDraft): SavedSymbols | null {
  if (!equipment.symbolLevels) return null;
  return buildSymbolsToolData(readExistingSymbols(character), equipment.symbolLevels);
}

function applyStatsDraftToRoster(
  character: NormalizedCharacterData | null,
  statsDraft: StatsStepDraft,
) {
  if (!character) return;
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  if (!existing) return;
  // Its Quick Questions (the Scouter bookmark's Scouter Questions) ask the world's Wild Hunter
  // rank and Legion Artifact lines too, saved as applyMapleScouterFlow saves them.
  applyScouterLegionForWorld(store, character, existing, statsDraft.scouterQuestions?.whLegion, statsDraft.scouterQuestions);
  const { stats, isLiberated, weaponHand, hasRuinForceShield, soul } =
    convertStatsStepDraftToStored(statsDraft, character.level);
  preserveExistingActivePresets(stats, existing);
  // Same derive-over-manual-answer rule as buildFullSetupRecord/applyMapleScouterFlow:
  // a Genesis/Destiny weapon already on file is definitive, and this step's own Inner
  // Ability card, if edited, fully determines the scouter-facing line. Since this question
  // also shows a real manual ask (see InnerAbilityLineQuestion) whenever the card has no
  // data yet, fall back to that manual answer instead of discarding it.
  const scouterQ = convertScouterQuestionsDraftToStored(statsDraft);
  const innerAbilityLine = innerAbilityHasData(stats.innerAbility)
    ? (deriveInnerAbilityLine(stats.innerAbility) ?? "neither")
    : scouterQ?.innerAbilityLine;
  upsertCharacter({
    ...existing,
    stats: { ...existing.stats, ...stats },
    isLiberated: deriveIsLiberatedFromWeapon(existing.equipment) ?? isLiberated,
    weaponHand: deriveWeaponHandFromWeapon(existing.equipment) ?? weaponHand,
    hasRuinForceShield: deriveHasRuinForceShield(existing.equipment) ?? hasRuinForceShield,
    soul,
    scouter: innerAbilityLine
      ? { ...existing.scouter, innerAbilityLine }
      : existing.scouter,
  });
}

// Shared by full and quick setup (finalizeQuickOrFullSetupRecord) and maplescouter_setup
// (commitSetupFlow) after their own save. `link_skills` present in this run's step data
// means someone looked at the pre-filled value and deliberately kept or changed it. In game
// a link skill's mastery reads as one identical number across every character sharing it, so
// that saved value becomes every same-world sibling's synced truth (syncLinkSkillToSiblings,
// clamped at the level-proven floor). Absent, as in Quick Setup or a redo that skipped the
// step, nobody made a deliberate choice, so a stale sibling is only raised and never pulled
// down to a number nobody chose (raiseLinkSkillFloors, raise-only).
function syncOrPropagateLinkSkills(linkSkillsStepValue: SetupStepDrafts["link_skills"], saved: StoredCharacterRecord): void {
  if (linkSkillsStepValue) {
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
 * Re-derives the world's WH Legion rank from its roster and persists it if it changed.
 * `applyScouterLegionForWorld` runs only when a Full or MapleScouter setup finishes, missing
 * three roster changes that should also keep this in sync: a character added via quick setup,
 * which has no Stats questionnaire; an existing Wild Hunter leveling into a new bracket via
 * auto-refresh; and a deletion. `excludeKey` covers the last of those, keeping a just-removed
 * Wild Hunter from counting toward its own re-derivation, without which deleting the
 * highest-ranked one would leave the rank stuck instead of recomputing to the next highest.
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

/** Guard wrapper for the auto-refresh callsite, kept separate so the null-check narrows
 *  normally. The record is assigned only from inside a setState closure at the callsite,
 *  which defeats TypeScript's control-flow narrowing there. */
function syncWhLegionRankAfterRefresh(record: StoredCharacterRecord | null): void {
  if (record) syncWhLegionRankForWorld(record.worldID, record);
}

/** Builds the finished quick/full setup record and upserts it, resyncing the world's
 *  WH Legion rank for quick setup (full setup already does this internally via
 *  buildFullSetupRecord → applyScouterLegionForWorld). Split out of commitSetupFlow
 *  purely to stay under the cognitive-complexity cap. */
function finalizeQuickOrFullSetupRecord(
  isFullSetupFlow: boolean,
  confirmedCharacter: NormalizedCharacterData,
  setupStepTestByStep: SetupStepDrafts,
): void {
  let storedRecord: StoredCharacterRecord;
  if (isFullSetupFlow) {
    storedRecord = buildFullSetupRecord(confirmedCharacter, setupStepTestByStep);
  } else {
    const gender = setupStepTestByStep.gender ?? null;
    const marriage = marriageDraftToStored(setupStepTestByStep.marriage);
    // Quick Setup only collects gender and marriage, so merge those two fields onto
    // whatever's already on record for this character instead of building a bare record
    // and replacing it wholesale, which would silently wipe stats/equipment/hexa/v-matrix/
    // familiars/tools that a prior Full Setup (or standalone tool flow) already saved.
    const existing = selectCharacterById(readCharactersStore(), toCharacterKey(confirmedCharacter));
    storedRecord = existing
      ? { ...existing, gender, marriage, expHistory: appendExpHistoryEntry(existing.expHistory, confirmedCharacter.level, confirmedCharacter.exp) }
      : createStoredCharacterRecord({ character: confirmedCharacter, gender, marriage });
  }
  upsertCharacter(storedRecord);
  if (!isFullSetupFlow) {
    syncWhLegionRankForWorld(confirmedCharacter.worldID, storedRecord);
    // full_setup already seeds this via buildFullSetupRecord → applyScouterLegionForWorld;
    // Quick Setup never touches Legion data at all otherwise, but the data is account-level
    // (per-world) and safe to assume regardless of entry path. See the helper's own comment.
    ensureLegionArtifactDefaultForWorld(confirmedCharacter.worldID);
  }
  // See syncOrPropagateLinkSkills's own comment for the sync-vs-raise-only split.
  syncOrPropagateLinkSkills(setupStepTestByStep.link_skills, storedRecord);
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
// Seeded lazily, once per world, the first time any setup flow finishes for a character on a
// world with no real Legion Artifact data yet. Not just full_setup, since the data is
// per-world and independent of which flow touched it. Never overwrites real data.
export function ensureLegionArtifactDefaultForWorld(worldId: number): void {
  const store = readCharactersStore();
  if (store.legionArtifactByWorld[String(worldId)]) return;
  writeLegionArtifactForWorld(worldId, buildDefaultLegionArtifact());
}

/**
 * Resolves and persists this world's Legion data (WH rank, Maple Union artifacts) from a
 * Stats-draft WH-rank pick and an optional Legion Artifacts draft. Shared between
 * maplescouter_setup, which collects artifacts inline in the Stats questionnaire, and
 * full_setup, which gives them their own step. Both show the WH Legion rank question in
 * Stats, so this write cannot live in one flow alone.
 */
function applyScouterLegionForWorld(
  store: CharactersStore,
  character: NormalizedCharacterData,
  base: StoredCharacterRecord,
  whLegionDraft: string | undefined,
  legionArtifactsDraft: LegionArtifactsDraft | undefined,
  board?: LegionArtifactBoardDraft,
): void {
  // Wild Hunter Legion rank is account-level (per-world): derive it from the highest
  // Wild Hunter in this world's roster (incl. the character being set up, in case it
  // IS the WH) when present; otherwise the user's manual pick, then the existing
  // stored value. Persisted world-scoped, not per-character.
  const worldRoster = selectCharactersList(store).filter((c) => c.worldID === character.worldID);
  const legionRoster = worldRoster.some((c) => toCharacterKey(c) === toCharacterKey(base))
    ? worldRoster
    : [...worldRoster, base];
  const existingLegion = store.scouterLegionByWorld[String(character.worldID)];
  const wildHunterRank = resolveWhLegionRank(whRankFromRoster(legionRoster), whLegionDraft, existingLegion?.wildHunterRank);
  // Maple Union artifacts are also per-world and not derivable, so they live on the same
  // per-world blob next to the WH rank. For full_setup the caller has already derived them
  // from `board` before this function runs.
  const artifacts = resolveLegionArtifacts(legionArtifactsDraft, existingLegion);
  writeScouterLegionForWorld(character.worldID, {
    ...(wildHunterRank ? { wildHunterRank } : {}),
    ...artifacts,
  });

  // The full 9-crystal board, full_setup only, is real Legion Artifact data rather than a
  // scouter input, so it lives in its own per-world store. Preserve what is already stored
  // when this session did not touch it, such as a second character on the same world
  // finishing full_setup without revisiting Legion Artifacts.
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

/**
 * Builds and merges the MapleScouter flow's data into the roster in one save, returning true
 * if it created a new record. Starts from the existing record if there is one, otherwise a
 * fresh base, since MapleScouter is a first-time entry mode that collects no gender or
 * marriage, then applies stats and oz rings before the single write.
 */
function applyMapleScouterFlow(
  character: NormalizedCharacterData | null,
  stepData: SetupStepDrafts,
): boolean {
  if (!character) return false;
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  const created = !existing;
  // MapleScouter setup has no gender or marriage step (see the doc comment above), so do not
  // read them from stepData here. That draft state is shared and can still hold a value left
  // over from an abandoned Quick or Full Setup attempt on this character.
  const base = existing ?? createStoredCharacterRecord({ character });

  const statsDraft = stepData.stats ?? {};
  applyScouterLegionForWorld(store, character, base, statsDraft.scouterQuestions?.whLegion, statsDraft.scouterQuestions);

  const { stats, isLiberated, weaponHand, hasRuinForceShield, soul } =
    convertStatsStepDraftToStored(statsDraft, character.level);
  preserveExistingActivePresets(stats, existing);
  const ozRings = convertOzRingsDraftToStored(stepData.oz_rings ?? EMPTY_OZ_RINGS_DRAFT);
  const buffs = convertBuffsDraftToStored(normalizeBuffsDraft(stepData.buffs));
  const scouterQ = convertScouterQuestionsDraftToStored(statsDraft);
  // maplescouter_setup has no Inner Ability substep, so this is the only place that can
  // derive it, from whatever the character's Stats bookmark or full_setup already recorded.
  // Same rule as buildFullSetupRecord and applyStatsDraftToRoster. Overrides the direct-ask
  // answer only when the active preset's lines are known.
  const innerAbilityLine = innerAbilityHasData(base.stats.innerAbility)
    ? (deriveInnerAbilityLine(base.stats.innerAbility) ?? "neither")
    : scouterQ?.innerAbilityLine;
  const scouterPatch = ozRings || buffs || innerAbilityLine
    ? {
        ...base.scouter,
        ...(ozRings ? { ozRings } : {}),
        ...(buffs ? { buffs } : {}),
        ...(innerAbilityLine !== undefined ? { innerAbilityLine } : {}),
      }
    : base.scouter;
  // The scouter flow reuses the full-setup HEXA Matrix step (skill-levels substep only),
  // persisting to the same tool homes as full setup. HEXA Stat isn't collected here, but
  // we still build it so any value the step autofilled from existing data is preserved.
  const hexaSkillsToolData = buildHexaSkillsToolData(character.jobName, stepData.hexa_matrix);
  const hexaStatToolData = buildHexaStatToolData(stepData.hexa_matrix);
  preserveExistingHexaStatActivePresets(hexaStatToolData, existing);
  const tools = {
    ...base.tools,
    ...(hexaSkillsToolData ? { hexaSkills: hexaSkillsToolData } : null),
    ...(hexaStatToolData ? { hexaStat: hexaStatToolData } : null),
  };
  // Falls back to base.linkSkills (already existing?.linkSkills or undefined for a fresh
  // record) when this run's Link Skills step produced no draft data, same rule as the
  // other fields here.
  const linkSkills = stepData.link_skills ? linkSkillsDraftToStored(stepData.link_skills) : base.linkSkills;
  upsertCharacter({
    ...base,
    stats: { ...base.stats, ...stats },
    // Same rule as the other finalize paths, where a Genesis or Destiny weapon on file is
    // definitive. This flow has no Equipment step, so that is the only source.
    isLiberated: deriveIsLiberatedFromWeapon(base.equipment) ?? isLiberated,
    weaponHand: deriveWeaponHandFromWeapon(base.equipment) ?? weaponHand,
    hasRuinForceShield: deriveHasRuinForceShield(base.equipment) ?? hasRuinForceShield,
    soul,
    scouter: scouterPatch,
    tools,
    linkSkills,
    expHistory: appendExpHistoryEntry(base.expHistory, character.level, character.exp),
  });
  if (created) removeSetupDraftForCharacter(character);
  return created;
}

// The Buffs step's Maxed Symbols (scouter/sacredSymbols.ts): which Sacred Symbols are at Lv 11,
// each boosting its own boss. full_setup already has the real levels from the Equipment step's
// Symbols substep, so it derives the list here, both ways, rather than asking again; the old
// all-or-nothing maxedSacredSymbol answer is dropped once the list exists.
function withDerivedMaxedSymbols(buffs: StoredScouterBuffs | undefined, symbolsData: SavedSymbols | null): StoredScouterBuffs | undefined {
  const maxedSymbols = symbolsData ? maxedSymbolsFromLevels(symbolsData.symbols) : null;
  if (!maxedSymbols) return buffs;
  const next: StoredScouterBuffs = { ...buffs, maxedSymbols };
  delete next.maxedSacredSymbol;
  return next;
}

// Hyper Stat and Inner Ability activePreset always convert to 0 from the draft (see
// draftHyperStatToStored and convertInnerAbilityDraftToStored), because the preset tab
// switcher used while editing lines is not an explicit "make this active in game" choice and
// cannot be trusted even for a new character. For an already set-up character the profile's
// "Set preset X as active" button is the only authoritative way to change it, so re-running
// this step, such as from a bookmark's confined edit pencil, must not reset it to preset 1
// just because Finish was pressed. Restores whichever preset was active before this edit.
function preserveExistingActivePresets(
  stats: Partial<StoredCharacterStats>,
  existing: StoredCharacterRecord | null,
): void {
  if (!existing) return;
  if (stats.hyperStat) stats.hyperStat.activePreset = existing.stats.hyperStat?.activePreset ?? 0;
  if (stats.innerAbility) stats.innerAbility.activePreset = existing.stats.innerAbility?.activePreset ?? 0;
}

// Same rule as preserveExistingActivePresets above, where the profile's Set-active correction
// is the only authoritative source, applied to Equipment, Familiars and HEXA Stat presets.
// parseEquipmentDraft, buildFamiliarsDataForRecord and buildHexaStatToolData all hardcode a
// fresh activePreset, 0 or 0 per node, since a setup draft never carries one, so every write
// of these fields must restore it afterward or discard a profile correction.
function preserveExistingEquipmentActivePreset(
  equipment: StoredCharacterEquipment | null,
  existing: StoredCharacterRecord | null,
): void {
  if (equipment && existing?.equipment) equipment.activePreset = existing.equipment.activePreset;
}

function preserveExistingFamiliarsActivePreset(
  familiars: StoredFamiliarsData | null,
  existing: StoredCharacterRecord | null,
): void {
  if (familiars && existing?.familiars) familiars.activePreset = existing.familiars.activePreset;
}

function preserveExistingHexaStatActivePresets(
  hexaStatToolData: { nodes: HexaStatNode[] } | null,
  existing: StoredCharacterRecord | null,
): void {
  const existingNodes = (existing?.tools?.hexaStat as { nodes?: HexaStatNode[] } | undefined)?.nodes;
  if (!hexaStatToolData || !existingNodes) return;
  hexaStatToolData.nodes = hexaStatToolData.nodes.map((n, i) => ({ ...n, activePreset: existingNodes[i]?.activePreset ?? n.activePreset }));
}

function buildFullSetupRecord(
  character: NormalizedCharacterData,
  stepData: SetupStepDrafts,
): StoredCharacterRecord {
  const base = createStoredCharacterRecord({
    character,
    gender: stepData.gender ?? null,
    marriage: marriageDraftToStored(stepData.marriage),
  });
  const statsDraft = stepData.stats ?? {};
  const legionBoard = stepData.legion_artifacts ?? {};
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  applyScouterLegionForWorld(
    store,
    character,
    base,
    statsDraft.scouterQuestions?.whLegion,
    // Per-field merge rather than a whole-object fallback. deriveLegionArtifactFields can
    // return just one of the two fields, for example when only Bonus EXP was assigned to a
    // crystal this session, and a `??` on the whole object would let that partial result win
    // over a real manual answer for the other field, reintroducing the silent-discard bug
    // this fallback exists to fix. Spreading the manual answer first, then overlaying only
    // the fields the board proved, keeps each field's fallback chain independent:
    // board-derived if that stat was ever assigned, then this session's manual answer, then
    // whatever was already stored.
    { ...statsDraft.scouterQuestions, ...deriveLegionArtifactFields(legionBoard) },
    legionBoard,
  );

  const { stats, isLiberated, weaponHand, hasRuinForceShield, soul } =
    convertStatsStepDraftToStored(statsDraft, character.level);
  preserveExistingActivePresets(stats, existing);
  const hexaSkillsToolData = buildHexaSkillsToolData(character.jobName, stepData.hexa_matrix);
  const hexaStatToolData = buildHexaStatToolData(stepData.hexa_matrix);
  preserveExistingHexaStatActivePresets(hexaStatToolData, existing);
  const vMatrixData = buildVMatrixDataForRecord(stepData.v_matrix);
  // Falls back to existing.linkSkills, not base.linkSkills which is always undefined on a
  // fresh record, when this run's Link Skills step produced no draft data. Same rule as
  // equipment, familiars and vMatrix below, so a full-setup redo that skipped the step does
  // not wipe a previously saved value.
  const linkSkillsData = stepData.link_skills ? linkSkillsDraftToStored(stepData.link_skills) : null;
  const familiarsData = buildFamiliarsDataForRecord(stepData.familiars);
  preserveExistingFamiliarsActivePreset(familiarsData, existing);
  const equipmentData = stepData.equipment ? equipmentDraftToStored(stepData.equipment) : null;
  preserveExistingEquipmentActivePreset(equipmentData, existing);
  const symbolsData = stepData.equipment ? buildSymbolsToolDataForRecord(character, stepData.equipment) : null;
  // Spread existing.tools first, not just base.tools which is a fresh record's empty tools,
  // so tool data this flow never touches (liberation, astra, symbols, exp-calculator,
  // mystic-frontier) survives a full-setup redo instead of being dropped. hexaSkills,
  // hexaStat and symbols then overlay only when this run produced them.
  const tools = {
    ...existing?.tools,
    ...base.tools,
    ...(hexaSkillsToolData ? { hexaSkills: hexaSkillsToolData } : null),
    ...(hexaStatToolData ? { hexaStat: hexaStatToolData } : null),
    ...(symbolsData ? { symbols: symbolsData } : null),
  };

  const ozRings = convertOzRingsDraftToStored(stepData.oz_rings ?? EMPTY_OZ_RINGS_DRAFT);
  const buffsConverted = convertBuffsDraftToStored(normalizeBuffsDraft(stepData.buffs));
  // Based on the existing stored buffs rather than buffsConverted alone. Buffs backfills on
  // mount (see BuffsSetupStep's own effect), so a step that was visited and finished already
  // has the full state in buffsConverted. But if Buffs was never visited this session,
  // leaving buffsConverted null, writing the derived symbol list onto that alone would replace
  // the whole `buffs` object with it and drop everything else already saved.
  const buffs = symbolsData && maxedSymbolsFromLevels(symbolsData.symbols)
    ? withDerivedMaxedSymbols({ ...existing?.scouter?.buffs, ...buffsConverted }, symbolsData)
    : buffsConverted;
  // Same derive-over-manual-answer rule as applyStatsDraftToRoster and applyMapleScouterFlow.
  // Real Inner Ability card data wins when it exists, otherwise fall back to this session's
  // manual Quick Questions answer (see InnerAbilityLineQuestion) rather than discarding it.
  const innerAbilityLine = innerAbilityHasData(stats.innerAbility)
    ? (deriveInnerAbilityLine(stats.innerAbility) ?? "neither")
    : convertScouterQuestionsDraftToStored(statsDraft)?.innerAbilityLine;
  const scouterPatch = {
    ...(ozRings ? { ozRings } : {}),
    ...(buffs ? { buffs } : {}),
    ...(innerAbilityLine ? { innerAbilityLine } : {}),
  };

  // equipment, familiars and vMatrix fall back to `existing` rather than `base`, which is
  // always a fresh blank record here, when this run's steps produced no draft data. That
  // covers a full-setup redo that skipped them and a step skipped by level or legacy gating.
  // Falling back to the blank base would wipe them. Same merge-against-existing rule the
  // scouter and expHistory fields below follow.
  const knownEquipment = equipmentData ?? existing?.equipment ?? base.equipment;
  return {
    ...base,
    stats: { ...base.stats, ...stats },
    equipment: knownEquipment,
    // A known Genesis or Destiny weapon, whether from this run's Equipment step or a prior
    // one, is definitive proof either way and takes priority over the manual checkbox answer.
    // Same rule as applyStatsDraftToRoster and applyEquipmentDraftToRoster.
    isLiberated: deriveIsLiberatedFromWeapon(knownEquipment) ?? isLiberated,
    weaponHand: deriveWeaponHandFromWeapon(knownEquipment) ?? weaponHand,
    hasRuinForceShield: deriveHasRuinForceShield(knownEquipment) ?? hasRuinForceShield,
    soul, tools,
    familiars: familiarsData ?? existing?.familiars ?? base.familiars,
    vMatrix: vMatrixData ?? existing?.vMatrix ?? base.vMatrix,
    linkSkills: linkSkillsData ?? existing?.linkSkills ?? base.linkSkills,
    expHistory: existing ? appendExpHistoryEntry(existing.expHistory, character.level, character.exp) : base.expHistory,
    // Merged against the existing record's scouter rather than `base`, which is always a
    // fresh blank object here (see the equipment comment above for why that matters).
    // scouterPatch holds only whichever of ozRings, buffs and innerAbilityLine were
    // recomputed this run, so replacing scouter outright would drop the others whenever a
    // full-setup redo skipped Oz Rings or Buffs.
    scouter: { ...existing?.scouter, ...scouterPatch },
  };
}

function applyEquipmentDraftToRoster(
  character: NormalizedCharacterData | null,
  equipmentDraft: EquipmentDraft,
) {
  if (!character) return;
  const equipment = equipmentDraftToStored(equipmentDraft);
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  if (!existing) return;
  preserveExistingEquipmentActivePreset(equipment, existing);
  const symbolsData = buildSymbolsToolDataForRecord(character, equipmentDraft);
  // Same resync buildFullSetupRecord does on a full Setup finish (see withDerivedMaxedSymbols).
  // Without it, editing Symbols from the Equipment bookmark's pencil, outside Setup entirely,
  // could cross Lv 11 and leave Maxed Symbols stale until the next full Setup run touched it.
  const scouterBuffs = withDerivedMaxedSymbols(existing.scouter?.buffs, symbolsData);
  upsertCharacter({
    ...existing,
    equipment,
    // Genesis Liberation's Final Damage bonus lives on the weapon item itself, so a newly
    // picked weapon proves losing it as definitively as gaining it. Re-derive from whichever
    // preset is active rather than only ever setting true.
    isLiberated: deriveIsLiberatedFromWeapon(equipment) ?? existing.isLiberated,
    weaponHand: deriveWeaponHandFromWeapon(equipment) ?? existing.weaponHand,
    hasRuinForceShield: deriveHasRuinForceShield(equipment) ?? existing.hasRuinForceShield,
    tools: symbolsData ? { ...existing.tools, symbols: symbolsData } : existing.tools,
    scouter: scouterBuffs !== existing.scouter?.buffs
      ? { ...existing.scouter, buffs: scouterBuffs }
      : existing.scouter,
  });
}

function applyStandaloneToolDrafts(
  character: NormalizedCharacterData | null,
  stepData: SetupStepDrafts,
  flowId: SetupFlowId,
) {
  if (!character) return;
  // Gate each field on whether the flow being finished includes that step. Otherwise leftover
  // draft data from a different, abandoned flow leaks in, such as Equipment typed during Full
  // Setup before backing out to finish Quick Setup.
  if (stepData.equipment && flowIncludesStep(flowId, "equipment")) {
    applyEquipmentDraftToRoster(character, stepData.equipment);
  }
  if (stepData.hexa_matrix && flowIncludesStep(flowId, "hexa_matrix")) {
    applyHexaDraftToRoster(character, stepData.hexa_matrix);
  }
  if (stepData.v_matrix && flowIncludesStep(flowId, "v_matrix")) {
    applyVMatrixDraftToRoster(character, stepData.v_matrix);
  }
  if (stepData.familiars && flowIncludesStep(flowId, "familiars")) {
    applyFamiliarsDraftToRoster(character, stepData.familiars);
  }
  // Unlike the fields above, an empty draft is a legitimate final value here, since clearing
  // gender or marriage back to "not set" is a real choice from the Biography blocks. So these
  // two are gated only on the flow owning the field, not on the draft string being truthy.
  // quick_setup and full_setup already persist both via finalizeQuickOrFullSetupRecord, so
  // this fires only for the standalone single-step flows the Biography blocks use.
  if (flowId === "gender_flow") {
    applyGenderDraftToRoster(character, stepData.gender);
  }
  if (flowId === "marriage_flow") {
    applyMarriageDraftToRoster(character, stepData.marriage);
  }
}

function applyGenderDraftToRoster(
  character: NormalizedCharacterData,
  genderDraft: SetupStepDrafts["gender"],
) {
  const gender = genderDraft ?? null;
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  upsertCharacter(existing ? { ...existing, gender } : createStoredCharacterRecord({ character, gender }));
}

function applyMarriageDraftToRoster(
  character: NormalizedCharacterData,
  marriageDraft: MarriageDraft | undefined,
) {
  const marriage = marriageDraftToStored(marriageDraft);
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  upsertCharacter(existing ? { ...existing, marriage } : createStoredCharacterRecord({ character, marriage }));
}

// The setup step's draft never carries an activePreset, since its preset tab is local React
// state and is not serialized. Always save preset 1, the same policy as the other three
// preset-based systems, rather than trusting whichever tab was last open.
function buildFamiliarsDataForRecord(familiars: SetupStepDrafts["familiars"]): StoredFamiliarsData | null {
  return familiars ? { ...familiars, activePreset: 0 } : null;
}

/** The Scouter bookmark's single-step edits (oz_rings_flow, buffs_flow, link_skills_flow), saved
 *  the same way applyMapleScouterFlow saves those steps. Returns the saved record, or null when
 *  the flow isn't one of them. */
function applyScouterSingleStepDraft(
  character: NormalizedCharacterData | null,
  stepData: SetupStepDrafts,
  flowId: SetupFlowId,
): StoredCharacterRecord | null {
  if (!character) return null;
  const existing = selectCharacterById(readCharactersStore(), toCharacterKey(character));
  if (!existing) return null;
  // The step opens on the saved values, so a draft that converts to nothing was cleared on
  // purpose and saves as nothing.
  let next: StoredCharacterRecord;
  if (flowId === "oz_rings_flow") {
    next = { ...existing, scouter: { ...existing.scouter, ozRings: convertOzRingsDraftToStored(stepData.oz_rings ?? EMPTY_OZ_RINGS_DRAFT) ?? undefined } };
  } else if (flowId === "buffs_flow") {
    next = { ...existing, scouter: { ...existing.scouter, buffs: convertBuffsDraftToStored(normalizeBuffsDraft(stepData.buffs)) ?? undefined } };
  } else if (flowId === "link_skills_flow" && stepData.link_skills) {
    next = { ...existing, linkSkills: linkSkillsDraftToStored(stepData.link_skills) };
  } else {
    return null;
  }
  upsertCharacter(next);
  return next;
}

function applyFamiliarsDraftToRoster(
  character: NormalizedCharacterData | null,
  familiarsDraft: SetupStepDrafts["familiars"],
) {
  if (!character) return;
  const data = buildFamiliarsDataForRecord(familiarsDraft);
  if (!data) return;
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  if (!existing) return;
  preserveExistingFamiliarsActivePreset(data, existing);
  upsertCharacter({ ...existing, familiars: data });
}

function applyHexaDraftToRoster(
  character: NormalizedCharacterData | null,
  hexaDraft: HexaMatrixDraft,
) {
  if (!character) return;
  const hexaSkillsData = buildHexaSkillsToolData(character.jobName, hexaDraft);
  const hexaStatData = buildHexaStatToolData(hexaDraft);
  if (!hexaSkillsData && !hexaStatData) return;
  const store = readCharactersStore();
  const existing = selectCharacterById(store, toCharacterKey(character));
  if (!existing) return;
  preserveExistingHexaStatActivePresets(hexaStatData, existing);
  // Preserve any calculator-only fields (e.g. desiredLevels) already in tools.hexaSkills.
  const existingHexaSkills = existing.tools?.hexaSkills as Record<string, unknown> | undefined;
  upsertCharacter({
    ...existing,
    tools: {
      ...existing.tools,
      ...(hexaSkillsData ? { hexaSkills: { ...existingHexaSkills, ...hexaSkillsData } } : null),
      ...(hexaStatData ? { hexaStat: hexaStatData } : null),
    },
  });
}

function buildVMatrixDataForRecord(vMatrix: Record<string, LevelInput> | undefined): StoredVMatrixData | null {
  if (!vMatrix) return null;
  const levels: Record<string, number> = {};
  for (const [name, level] of Object.entries(vMatrix)) {
    const n = Math.round(Number(level));
    if (Number.isFinite(n) && n > 0) levels[name] = n;
  }
  return Object.keys(levels).length > 0 ? { levels } : null;
}

function applyVMatrixDraftToRoster(
  character: NormalizedCharacterData | null,
  vMatrix: Record<string, LevelInput>,
) {
  if (!character) return;
  const vMatrixData = buildVMatrixDataForRecord(vMatrix);
  if (!vMatrixData) return;
  const existing = selectCharacterById(readCharactersStore(), toCharacterKey(character));
  if (!existing) return;
  upsertCharacter({ ...existing, vMatrix: vMatrixData });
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
function buildHexaSkillsToolData(jobName: string, hexa: HexaMatrixDraft | undefined): { className: string; levels: HexaSkillLevels } | null {
  const classData = getClassDataByNexonJobName(jobName);
  const hexaClassId = classData?.id === "sia_astelle" ? "sia" : classData?.id;
  const classDef = hexaClassId ? findClassById(hexaClassId) : null;
  return hexa && classDef ? { className: classDef.className, levels: toNumericHexaSkillLevels(hexa) } : null;
}

// HEXA Stat is its own progression system, stored separately from the HEXA Skills calculator
// under tools.hexaStat. Only persisted when at least one node has data.
function buildHexaStatToolData(hexa: HexaMatrixDraft | undefined): { nodes: HexaStatNode[] } | null {
  {
    const nodes = hexa?.hexaStat;
    if (Array.isArray(nodes) && hexaStatHasData(nodes)) {
      // Always saved as preset 0 per node. The preset toggle used while editing is not an
      // explicit "this is what is live in game" choice, so trusting it would save whichever
      // one happened to be open. Correcting a node's real active preset happens on the
      // profile page instead, via setHexaStatActivePreset below.
      return { nodes: nodes.map((n) => ({ ...n, activePreset: 0 })) };
    }
  }
  return null;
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

/** Saves what a finished setup flow collected onto the character. */
export function commitSetupFlow(character: NormalizedCharacterData, flowId: SetupFlowId, drafts: SetupStepDrafts): void {
  const isFullSetupFlow = flowId === "full_setup";
  if (flowId === getRequiredSetupFlowId() || isFullSetupFlow) {
    finalizeQuickOrFullSetupRecord(isFullSetupFlow, character, drafts);
    removeSetupDraftForCharacter(character);
  }

  // scouter_stats_flow is MapleScouter Setup's Stats step alone (the Scouter bookmark's pencil).
  if (flowId === "stats_flow" || flowId === "scouter_stats_flow") {
    applyStatsDraftToRoster(character, drafts.stats ?? {});
  }

  const isMapleScouterFlow = flowId === "maplescouter_setup";
  if (isMapleScouterFlow && applyMapleScouterFlow(character, drafts)) {
    // full_setup and quick_setup sync link skills inside finalizeQuickOrFullSetupRecord, where
    // the record is built. A character created by maplescouter_setup needs its own call.
    const created = selectCharacterById(readCharactersStore(), toCharacterKey(character));
    if (created) syncOrPropagateLinkSkills(drafts.link_skills, created);
  }

  // full_setup and maplescouter_setup save every step they own in one record above.
  if (!isFullSetupFlow && !isMapleScouterFlow) applyStandaloneToolDrafts(character, drafts, flowId);

  // Link Skills sync to same-world siblings after their own save, as in maplescouter_setup.
  const scouterStepRecord = applyScouterSingleStepDraft(character, drafts, flowId);
  if (scouterStepRecord && flowId === "link_skills_flow") syncOrPropagateLinkSkills(drafts.link_skills, scouterStepRecord);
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
  syncWhLegionRankAfterRefresh(applyRefreshedCharacter(fresh));
}

/** After a character arrives by import: raise any link skill floor it changes and make sure
 *  its world has the starting Legion Artifact. */
export function settleImportedCharacter(worldId: number): void {
  raiseLinkSkillFloors(worldId);
  ensureLegionArtifactDefaultForWorld(worldId);
}
