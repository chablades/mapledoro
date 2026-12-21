"use client";

import { useSyncExternalStore } from "react";

type Validator<T extends string> = (raw: string | null | undefined) => raw is T;

const changeEvent = (key: string) => `${key}-change`;

function read<T extends string>(key: string, isValid: Validator<T>, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return isValid(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage is blocked: the setting keeps its current value.
  }
}

// `storage` fires in the other tabs, the change event in this one.
function listen(key: string, onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === key) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent(key), onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent(key), onChange);
  };
}

/**
 * A per-browser setting (accent theme, color mode) kept in localStorage. `fallback` is what
 * the server rendered, so it is the value until hydration finishes, and the value whenever
 * nothing valid is stored.
 */
export function usePersistedSetting<T extends string>(
  key: string,
  isValid: Validator<T>,
  fallback: T,
): [T, (next: T) => void] {
  const value = useSyncExternalStore(
    (onChange) => listen(key, onChange),
    () => read(key, isValid, fallback),
    () => fallback,
  );

  const setValue = (next: T) => {
    write(key, next);
    window.dispatchEvent(new Event(changeEvent(key)));
  };

  return [value, setValue];
}
