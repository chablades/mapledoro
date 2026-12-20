/*
  Sole owner of the `mapledoro_games_v1` localStorage key.

  Every game keeps its results in its own section of this one key (`skillGuesser`,
  `bgmGuesser`). Each game module used to read and write the whole key itself,
  which is how two games sharing it ended up destroying each other's history: a
  module that didn't recognize the other's section rebuilt the object from the
  keys it knew about, and the write persisted that. Sections now go through
  readGameSection/writeGameSection, which always carry every other section across
  untouched -- a game module can no longer see, let alone drop, a section it does
  not own.

  Mirrors globalToolsStore's shape and versioning.
*/

import { createLocalStore } from "../../lib/localStore";

const STORAGE_KEY = "mapledoro_games_v1";

/** Whole-key schema version. Sections migrate together with it, see migrateV1. */
const VERSION = 2;

interface GamesStore {
  version: typeof VERSION;
  [section: string]: unknown;
}

function emptyStore(): GamesStore {
  return { version: VERSION };
}

/* v1 -> v2. v1 was `{ version: 1, skillGuesser: { results: Record<string,
   SkillGuesserResult>, hardMode?: boolean } }`: one result per puzzle, scored
   against the class, plus a global hard-mode toggle. v2 splits each puzzle into
   `{ normal?, hard? }`, so an old result folds into `normal` and the toggle goes.

   This lives here rather than in skill-guesser/storage.ts because `version`
   describes the whole key, not one section. Bumping it without reshaping that
   section in the same step would leave Mapledle reading v1-shaped results as v2
   ones, where every puzzle silently reads as never played. Sections other than
   skillGuesser are carried across untouched. */
function migrateV1(parsed: Record<string, unknown>): GamesStore {
  const section = parsed.skillGuesser as { results?: Record<string, unknown> } | undefined;
  const results: Record<string, unknown> = {};
  for (const [puzzle, result] of Object.entries(section?.results ?? {})) {
    results[puzzle] = { normal: result };
  }
  return { ...parsed, version: VERSION, skillGuesser: { results } };
}

function parseStore(raw: string): GamesStore | null {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.version === VERSION) return record as GamesStore;
  return record.version === 1 ? migrateV1(record) : null;
}

// The only copy of the player's game results. Caching and write-failure reporting live in
// lib/localStore.ts.
const store = createLocalStore<GamesStore>({ key: STORAGE_KEY, failureSource: "games", parse: parseStore, empty: emptyStore });

/** Reads one game's section. Never sees the other games' sections. */
export function readGameSection<T>(section: string): T | null {
  const data = store.read()[section];
  return data != null ? (data as T) : null;
}

/** Replaces one game's section, preserving every other section as-is. */
export function writeGameSection(section: string, data: unknown): void {
  store.write({ ...store.read(), [section]: data });
}
