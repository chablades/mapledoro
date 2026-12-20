// Every change to the saved roster: who is in it, in what order, and who holds a world's Main
// and Champion roles. Each one reads the store as it is on disk, changes it and saves it in one
// step (updateCharactersStore), so there is no second copy of the roster to fall out of date.

import { toCharacterKey } from "./characterKeys";
import {
  appendExpHistoryEntry,
  readCharactersStore,
  selectCharactersList,
  updateCharactersStore,
  type CharactersStore,
  type LinkSkillsData,
  type StoredCharacterRecord,
  type StoredLegionArtifact,
  type StoredScouterLegion,
} from "./charactersStore";
import type { NormalizedCharacterData } from "./types";
import { propagateLinkSkillFloors } from "../setup/data/linkSkillsData";

export const MAX_CHAMPIONS = 5;

function withRecord(store: CharactersStore, record: StoredCharacterRecord): CharactersStore {
  const key = toCharacterKey(record);
  const existing = store.charactersById[key];
  return {
    ...store,
    order: existing ? store.order : [...store.order, key],
    charactersById: {
      ...store.charactersById,
      [key]: {
        ...record,
        // Tool pages save their own keys under `tools` without going through a full record,
        // so keep any key this record does not carry.
        tools: existing?.tools || record.tools ? { ...existing?.tools, ...record.tools } : record.tools,
        meta: {
          addedAt: record.meta.addedAt,
          updatedAt: existing && existing.fetchedAt === record.fetchedAt ? record.meta.updatedAt : Date.now(),
        },
      },
    },
  };
}

/** Adds the character, or replaces its saved record. A world's first character becomes its
 *  Main; a world that already has characters never gets one assigned automatically. */
export function upsertCharacter(record: StoredCharacterRecord): void {
  updateCharactersStore((store) => {
    const key = toCharacterKey(record);
    const worldKey = String(record.worldID);
    const worldHasOthers = store.order.some((id) => id !== key && store.charactersById[id]?.worldID === record.worldID);
    const next = withRecord(store, record);
    if (worldHasOthers || next.mainCharacterIdByWorld[worldKey]) return next;
    return { ...next, mainCharacterIdByWorld: { ...next.mainCharacterIdByWorld, [worldKey]: key } };
  });
}

/** Raises any same-world link skill that a roster change left below its level-proven floor. */
export function raiseLinkSkillFloors(worldId: number): void {
  propagateLinkSkillFloors(selectCharactersList(readCharactersStore()), worldId, upsertCharacter);
}

/** Saves a fresh lookup onto its saved character, keeping everything the lookup does not
 *  carry. Returns the saved record, or null when the character is not in the roster. */
export function applyRefreshedCharacter(fresh: NormalizedCharacterData): StoredCharacterRecord | null {
  const key = toCharacterKey(fresh);
  const existing = readCharactersStore().charactersById[key];
  if (!existing) return null;
  const updated: StoredCharacterRecord = {
    ...existing,
    ...fresh,
    ign: fresh.characterName,
    worldId: fresh.worldID,
    expHistory: appendExpHistoryEntry(existing.expHistory, fresh.level, fresh.exp),
    meta: { addedAt: existing.meta.addedAt, updatedAt: Date.now() },
  };
  updateCharactersStore((store) => (store.charactersById[key] ? withRecord(store, updated) : store));
  // A level-up crossing 70, 120 or 210 can raise this character's own floor, and for a
  // magician or thief a same-world sibling's floor too.
  raiseLinkSkillFloors(updated.worldID);
  return readCharactersStore().charactersById[key] ?? null;
}

function withoutCharacters(store: CharactersStore, removedKeys: ReadonlySet<string>): CharactersStore {
  const charactersById: Record<string, StoredCharacterRecord> = {};
  for (const [id, record] of Object.entries(store.charactersById)) {
    if (!removedKeys.has(id)) charactersById[id] = record;
  }
  const mainCharacterIdByWorld: Record<string, string> = {};
  for (const [worldKey, id] of Object.entries(store.mainCharacterIdByWorld)) {
    if (!removedKeys.has(id)) mainCharacterIdByWorld[worldKey] = id;
  }
  const championCharacterIdsByWorld: Record<string, string[]> = {};
  for (const [worldKey, ids] of Object.entries(store.championCharacterIdsByWorld)) {
    const kept = ids.filter((id) => !removedKeys.has(id));
    if (kept.length > 0) championCharacterIdsByWorld[worldKey] = kept;
  }
  return {
    ...store,
    order: store.order.filter((id) => !removedKeys.has(id)),
    charactersById,
    mainCharacterIdByWorld,
    championCharacterIdsByWorld,
  };
}

/** Removes the character along with its Main and Champion roles. */
export function removeCharacter(characterKey: string): void {
  updateCharactersStore((store) => (store.charactersById[characterKey] ? withoutCharacters(store, new Set([characterKey])) : store));
}

export function setMainCharacter(character: StoredCharacterRecord): void {
  const key = toCharacterKey(character);
  updateCharactersStore((store) => ({
    ...store,
    mainCharacterIdByWorld: { ...store.mainCharacterIdByWorld, [String(character.worldID)]: key },
  }));
}

export function removeMainCharacter(character: StoredCharacterRecord): void {
  const worldKey = String(character.worldID);
  updateCharactersStore((store) => {
    if (store.mainCharacterIdByWorld[worldKey] !== toCharacterKey(character)) return store;
    const mainCharacterIdByWorld = { ...store.mainCharacterIdByWorld };
    delete mainCharacterIdByWorld[worldKey];
    return { ...store, mainCharacterIdByWorld };
  });
}

function withChampions(store: CharactersStore, worldId: number, keys: string[]): CharactersStore {
  return { ...store, championCharacterIdsByWorld: { ...store.championCharacterIdsByWorld, [String(worldId)]: keys } };
}

/** Adds or removes the character as a Champion. Adding is ignored once the world is full. */
export function toggleChampionCharacter(character: StoredCharacterRecord): void {
  const key = toCharacterKey(character);
  updateCharactersStore((store) => {
    const current = store.championCharacterIdsByWorld[String(character.worldID)] ?? [];
    if (current.includes(key)) return withChampions(store, character.worldID, current.filter((id) => id !== key));
    if (current.length >= MAX_CHAMPIONS) return store;
    return withChampions(store, character.worldID, [...current, key]);
  });
}

/** Makes the character a Champion in place of `swapOutKey`, in one save, so the world is never
 *  over the cap or a Champion short in between. */
export function swapChampionCharacter(character: StoredCharacterRecord, swapOutKey: string): void {
  updateCharactersStore((store) => {
    const current = (store.championCharacterIdsByWorld[String(character.worldID)] ?? []).filter((id) => id !== swapOutKey);
    return withChampions(store, character.worldID, [...current, toCharacterKey(character)]);
  });
}

interface WorldImport {
  /** The final answer per character: new adds, plus conflicts already merged. */
  characters: StoredCharacterRecord[];
  roleKeys: { mainCharacterKey: string | null; championCharacterKeys: string[] };
  worldId: number;
  legionData: { legionArtifact?: StoredLegionArtifact; scouterLegion?: StoredScouterLegion; linkSkillTotals?: LinkSkillsData } | null;
  /** Existing residents unchecked on the conflict screen to make room under the world cap. */
  removedKeys: string[];
}

/** Applies a whole-world import in one save: removals, adds, roles and the world's Legion data
 *  land together, so there is never a state over the cap or missing a character in between. */
export function importWorld({ characters, roleKeys, worldId, legionData, removedKeys }: WorldImport): void {
  const worldKey = String(worldId);
  updateCharactersStore((store) => {
    const removed = new Set(removedKeys);
    let next = withoutCharacters(store, removed);
    for (const character of characters) next = withRecord(next, character);

    // Role keys can point at an untouched resident, so valid keys are the whole world as it
    // stands after the import, not only what this import added.
    const validKeys = new Set(next.order.filter((id) => next.charactersById[id]?.worldID === worldId));
    if (roleKeys.mainCharacterKey !== null && validKeys.has(roleKeys.mainCharacterKey)) {
      next = { ...next, mainCharacterIdByWorld: { ...next.mainCharacterIdByWorld, [worldKey]: roleKeys.mainCharacterKey } };
    }
    const importedChampions = roleKeys.championCharacterKeys.filter((key) => validKeys.has(key));
    if (importedChampions.length > 0) next = withChampions(next, worldId, importedChampions.slice(0, MAX_CHAMPIONS));

    return {
      ...next,
      ...(legionData?.legionArtifact && { legionArtifactByWorld: { ...next.legionArtifactByWorld, [worldKey]: legionData.legionArtifact } }),
      ...(legionData?.scouterLegion && { scouterLegionByWorld: { ...next.scouterLegionByWorld, [worldKey]: legionData.scouterLegion } }),
      ...(legionData?.linkSkillTotals && { linkSkillTotalsByWorld: { ...next.linkSkillTotalsByWorld, [worldKey]: legionData.linkSkillTotals } }),
    };
  });
  // Once, after every character is in, so a floor raised by the last one still reaches the first.
  raiseLinkSkillFloors(worldId);
}
