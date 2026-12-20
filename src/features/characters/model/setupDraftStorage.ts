/*
  LocalStorage helpers for per-character setup draft persistence.
*/
import type { MarriageDraft, SetupStepDrafts } from "../setup/types";
import { clampFlowStepIndex, getRequiredSetupFlowId, type SetupFlowId } from "../setup/flows";
import type { NormalizedCharacterData } from "./types";
import { normalizeCharacterKey, normalizeCharacterName } from "./characterKeys";
import { SETUP_DRAFT_STORAGE_PREFIX } from "./constants";

/** A setup in progress for a character that is not saved yet: who it is, how far the player
 *  got, and what they have entered. Removed once the character is saved. */
export interface SetupDraft {
  version: 1;
  characterKey: string;
  /** The flow last open, and the position in it. Step 0 means no flow has been started. */
  activeFlowId: SetupFlowId;
  setupStepIndex: number;
  setupStepDirection: "forward" | "backward";
  /** Which substep of the current step (Stats, Equipment, HEXA Matrix) was active, so a
   *  reload lands on the same screen of a multi-screen step. 0 for steps without substeps. */
  setupSubstepIndex: number;
  setupStepTestByStep: SetupStepDrafts;
  /** Last-known Next-button validity per "stepId:substepIndex" (or
   *  "flowId:stepId:substepIndex" for the few steps whose rule differs by flow). Kept with the
   *  step data so resuming on invalid data does not ungate the step-jump menu. */
  stepValidityById: Record<string, boolean>;
  confirmedCharacter: NormalizedCharacterData;
  savedAt: number;
}

export function makeDraftCharacterKey(character: NormalizedCharacterData) {
  return normalizeCharacterName(character.characterName);
}

function parseDraftActiveFlowId(value: unknown): SetupFlowId {
  return typeof value === "string" ? (value as SetupFlowId) : getRequiredSetupFlowId();
}

function legacyMarriageDraft(raw: string): MarriageDraft | undefined {
  if (raw === "no") return { married: false, partnerName: "" };
  if (!raw.startsWith("yes")) return undefined;
  const sep = raw.indexOf("|");
  return { married: true, partnerName: sep >= 0 ? raw.slice(sep + 1) : "" };
}

/** Drafts saved before step data was typed held every step as a string: JSON for most, with
 *  gender and marriage in their own text forms. Converts one such entry. */
function legacyStepDraft(stepId: string, raw: string): unknown {
  if (stepId === "maplescouter_import") return raw;
  if (stepId === "gender") return raw === "male" || raw === "female" ? raw : null;
  if (stepId === "marriage") return legacyMarriageDraft(raw);
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function parseDraftStepTestByStep(value: unknown): SetupStepDrafts {
  if (!value || typeof value !== "object") return {};
  const drafts: Record<string, unknown> = {};
  for (const [stepId, entry] of Object.entries(value)) {
    const draft = typeof entry === "string" ? legacyStepDraft(stepId, entry) : entry;
    if (draft !== undefined) drafts[stepId] = draft;
  }
  return drafts as SetupStepDrafts;
}

function parseDraftStepValidityById(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object") return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean");
  return Object.fromEntries(entries);
}

function parseDraftSetupSubstepIndex(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parseSetupDraft(raw: string): SetupDraft | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SetupDraft>;
    if (parsed.version !== 1) return null;
    if (!parsed.confirmedCharacter) return null;
    if (typeof parsed.characterKey !== "string" || !parsed.characterKey.trim()) return null;
    const activeFlowId = parseDraftActiveFlowId(parsed.activeFlowId);
    return {
      version: 1,
      characterKey: normalizeCharacterKey(parsed.characterKey),
      activeFlowId,
      setupStepIndex: clampFlowStepIndex(activeFlowId, Number(parsed.setupStepIndex ?? 0)),
      setupStepDirection: parsed.setupStepDirection === "backward" ? "backward" : "forward",
      setupSubstepIndex: parseDraftSetupSubstepIndex(parsed.setupSubstepIndex),
      setupStepTestByStep: parseDraftStepTestByStep(parsed.setupStepTestByStep),
      stepValidityById: parseDraftStepValidityById(parsed.stepValidityById),
      confirmedCharacter: parsed.confirmedCharacter,
      savedAt: Number(parsed.savedAt ?? Date.now()),
    };
  } catch {
    return null;
  }
}

function getSetupDraftStorageKey(characterKey: string) {
  return `${SETUP_DRAFT_STORAGE_PREFIX}${characterKey}`;
}

// Drafts untouched for longer than this are dropped on the next prune: stale base
// data + clutter, no value. Caps the kept count so a name-masher can't grow storage
// without bound.
const SETUP_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SETUP_DRAFTS = 5;

function collectSetupDraftEntries(): { key: string; draft: SetupDraft }[] {
  if (typeof window === "undefined") return [];
  const entries: { key: string; draft: SetupDraft }[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key || !key.startsWith(SETUP_DRAFT_STORAGE_PREFIX)) continue;
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;
    const draft = parseSetupDraft(raw);
    if (!draft) continue;
    entries.push({ key, draft });
  }
  return entries;
}

export function readSetupDraftByCharacter(character: NormalizedCharacterData): SetupDraft | null {
  if (typeof window === "undefined") return null;
  const characterKey = makeDraftCharacterKey(character);
  const raw = window.localStorage.getItem(getSetupDraftStorageKey(characterKey));
  if (!raw) return null;
  return parseSetupDraft(raw);
}

// Drops drafts past the TTL and caps the rest to the most-recent MAX, deleting the
// evicted entries from storage. Returns the survivors sorted newest-first.
export function pruneAndReadSetupDrafts(): SetupDraft[] {
  if (typeof window === "undefined") return [];
  const now = Date.now();
  const live: { key: string; draft: SetupDraft }[] = [];
  for (const entry of collectSetupDraftEntries()) {
    // savedAt === 0 is a freshly-created draft not yet stamped by the persistence
    // effect. Keep it rather than mistaking the epoch for a 56-year-old draft.
    if (entry.draft.savedAt > 0 && now - entry.draft.savedAt > SETUP_DRAFT_TTL_MS) {
      window.localStorage.removeItem(entry.key);
      continue;
    }
    live.push(entry);
  }
  live.sort((a, b) => b.draft.savedAt - a.draft.savedAt);
  for (const evicted of live.slice(MAX_SETUP_DRAFTS)) {
    window.localStorage.removeItem(evicted.key);
  }
  return live.slice(0, MAX_SETUP_DRAFTS).map((entry) => entry.draft);
}

export function readSetupDraftByKey(characterKey: string): SetupDraft | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(getSetupDraftStorageKey(normalizeCharacterKey(characterKey)));
  if (!raw) return null;
  return parseSetupDraft(raw);
}

export function writeSetupDraft(draft: SetupDraft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getSetupDraftStorageKey(draft.characterKey), JSON.stringify(draft));
  } catch {
    // Ignore localStorage write failures.
  }
}


export function removeSetupDraftForCharacter(character: NormalizedCharacterData) {
  if (typeof window === "undefined") return;
  try {
    const characterKey = makeDraftCharacterKey(character);
    window.localStorage.removeItem(getSetupDraftStorageKey(characterKey));
  } catch {
    // Ignore localStorage failures.
  }
}

