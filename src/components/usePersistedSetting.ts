"use client";

import { useEffect, useSyncExternalStore } from "react";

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
    document.cookie = `${key}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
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
 * A per-browser setting (accent theme, color mode) under one name in two places:
 * localStorage, which the client reads, and a cookie, which the server reads so
 * the first paint already has the right colors. `initial` is the server's value,
 * used until hydration finishes and whenever nothing valid is stored.
 */
export function usePersistedSetting<T extends string>(
  key: string,
  isValid: Validator<T>,
  initial: T,
): [T, (next: T) => void] {
  const value = useSyncExternalStore(
    (onChange) => listen(key, onChange),
    () => read(key, isValid, initial),
    () => initial,
  );

  // Once on mount, rewrite both copies from whichever one survived, so a cleared
  // cookie or cleared localStorage doesn't leave the server painting the wrong theme.
  useEffect(() => {
    write(key, read(key, isValid, initial));
  }, [key, isValid, initial]);

  const setValue = (next: T) => {
    write(key, next);
    window.dispatchEvent(new Event(changeEvent(key)));
  };

  return [value, setValue];
}
