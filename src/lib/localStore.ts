/*
  One localStorage key holding one JSON value, with the plumbing every store here needs.

  Reads are cached against the exact raw string they were parsed from. A store is read many
  times per interaction and parsing dominates (about 3.8ms for a 60 character roster against
  0.02ms to compare the string), and keying on the string rather than invalidating by hand
  means a write that bypasses this module (Settings' reset, devtools, another tab) heals on
  the next read: the cache can never serve data that is no longer on disk.

  Every reader gets the same object back until the stored string changes, which is what lets
  `read` double as a useSyncExternalStore snapshot. So never mutate what `read` returns: build
  the next value and pass it to `write`.

  Nothing is cached without a window, so this module-level state cannot leak between requests
  on the server.
*/

import {
  clearStorageWriteFailure,
  reportStorageWriteFailure,
  type StorageWriteFailureSource,
} from "./storageWriteFailure";

interface LocalStoreOptions<T> {
  key: string;
  /** Which store to name in the "couldn't save" banner when a write fails. */
  failureSource: StorageWriteFailureSource;
  /** The stored string as a value, or null when it is not one this version can use. */
  parse: (raw: string) => T | null;
  /** What to read as when nothing usable is stored. */
  empty: () => T;
}

export interface LocalStore<T> {
  read: () => T;
  write: (next: T) => void;
  /** Calls `listener` whenever the value changes, from this tab or another one. */
  subscribe: (listener: () => void) => () => void;
}

function safeParse<T>(raw: string, parse: (raw: string) => T | null): T | null {
  try {
    return parse(raw);
  } catch {
    return null;
  }
}

export function createLocalStore<T>({ key, failureSource, parse, empty }: LocalStoreOptions<T>): LocalStore<T> {
  let cachedRaw: string | null | undefined;
  let cached: T | null = null;
  const listeners = new Set<() => void>();

  return {
    read() {
      if (typeof window === "undefined") return empty();
      let raw: string | null = null;
      try {
        raw = window.localStorage.getItem(key);
      } catch {
        // Storage is blocked: read as empty, the same as having nothing saved.
      }
      if (cached !== null && raw === cachedRaw) return cached;
      cachedRaw = raw;
      cached = (raw ? safeParse(raw, parse) : null) ?? empty();
      return cached;
    },

    write(next) {
      if (typeof window === "undefined") return;
      try {
        const raw = JSON.stringify(next);
        window.localStorage.setItem(key, raw);
        // The serialization is already paid for, so seed the cache with it: the read that
        // follows a write is then a hit rather than a re-parse.
        cachedRaw = raw;
        cached = next;
        clearStorageWriteFailure(failureSource);
      } catch {
        // This is the only copy of the player's data, so a swallowed failure loses whatever
        // change triggered the write and leaves the app showing state that never reached
        // disk. Surface it, and drop the cache so reads reflect what actually persisted.
        // The realistic causes are a full quota and storage being blocked entirely.
        cachedRaw = undefined;
        cached = null;
        reportStorageWriteFailure(failureSource);
      }
      for (const listener of listeners) listener();
    },

    subscribe(listener) {
      const onStorage = (event: StorageEvent) => {
        // A null key is a whole-storage clear, such as Settings' reset in another tab.
        if (event.key === null || event.key === key) listener();
      };
      listeners.add(listener);
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}
