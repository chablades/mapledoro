import { createLocalStore } from "../../lib/localStore";

const STORAGE_KEY = "mapledoro_tools_v1";

interface GlobalToolsStore {
  version: 1;
  [key: string]: unknown;
}

function parseStore(raw: string): GlobalToolsStore | null {
  const parsed: unknown = JSON.parse(raw);
  return (parsed as GlobalToolsStore | null)?.version === 1 ? (parsed as GlobalToolsStore) : null;
}

// The only copy of the player's Daily Tracker, Event Planner, Boss Crystals and Trace
// Restoration data. Caching and write-failure reporting live in lib/localStore.ts.
const store = createLocalStore<GlobalToolsStore>({
  key: STORAGE_KEY,
  failureSource: "tools",
  parse: parseStore,
  empty: () => ({ version: 1 }),
});

export function readGlobalTool<T>(key: string): T | null {
  const data = store.read()[key];
  return data != null ? (data as T) : null;
}

export function writeGlobalTool(key: string, data: unknown): void {
  store.write({ ...store.read(), [key]: data });
}
