"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMounted } from "../../lib/useMounted";
import {
  readCharactersStore,
  selectCharacterByIgn,
  selectCharactersList,
  type StoredCharacterRecord,
} from "../characters/model/charactersStore";
import { readCharacterToolData, writeCharacterToolData } from "./characterToolStorage";
import { readGlobalTool, writeGlobalTool } from "./globalToolsStore";
import { useApplyCharacterQueryParam } from "./useApplyCharacterQueryParam";

/* With no character selected ("None (global)" in the picker), the tool saves to
 * its own slot in the global tools store instead, e.g. `hexaSkillsNoCharacter`.
 * This is for players who can't add their character (unranked, event worlds). */
function noCharacterKey(toolKey: string): string {
  return `${toolKey}NoCharacter`;
}

function readSlot<T>(charName: string | null, toolKey: string): T | null {
  return charName ? readCharacterToolData<T>(charName, toolKey) : readGlobalTool<T>(noCharacterKey(toolKey));
}

function writeSlot(charName: string | null, toolKey: string, data: unknown): void {
  if (charName) writeCharacterToolData(charName, toolKey, data);
  else writeGlobalTool(noCharacterKey(toolKey), data);
}

interface Options<TForm, TSaved> {
  /** Key inside the character's `tools` field (e.g. `"symbols"`, `"liberation"`). */
  toolKey: string;
  /**
   * Builds the in-memory form from the saved blob (the character's, or the
   * no-character slot's). Called with `(null, undefined)` for the initial state
   * and whenever the selected slot has nothing saved, so it must return a usable
   * default in that case.
   *
   * `char` is the incoming character record, for tools that seed defaults from
   * the character itself (job name, level).
   */
  parse: (saved: TSaved | null, char: StoredCharacterRecord | undefined) => TForm;
  /** Reduces the in-memory form to the blob that gets persisted. */
  serialize: (form: TForm) => TSaved;
}

/**
 * Per-character tool state: the character list, the selected character, and the
 * load/save wiring around `characterToolStorage`.
 *
 * Writes happen synchronously inside the state updater so the persisted value
 * stays atomic with the state change. The selected character is mirrored into a
 * ref because those updaters run outside the render that queued them: reading
 * the name from a ref means a write always targets the character that was
 * selected when it ran, regardless of closure timing.
 *
 * `parse` and `serialize` are held in `useCallback` dependency arrays, so define
 * them at module scope rather than inline in the component.
 */
export function usePerCharacterToolState<TForm, TSaved>({
  toolKey,
  parse,
  serialize,
}: Options<TForm, TSaved>) {
  const mounted = useMounted();

  const characters: StoredCharacterRecord[] = useMemo(
    () => (mounted ? selectCharactersList(readCharactersStore()) : []),
    [mounted],
  );

  const [selectedCharName, setSelectedCharName] = useState<string | null>(null);
  const [state, setState] = useState<TForm>(() => parse(null, undefined));
  const selectedCharRef = useRef<string | null>(null);

  const update = useCallback(
    (updater: (prev: TForm) => TForm) => {
      setState((prev) => {
        const next = updater(prev);
        writeSlot(selectedCharRef.current, toolKey, serialize(next));
        return next;
      });
    },
    [toolKey, serialize],
  );

  const handleCharChange = useCallback(
    (charName: string | null) => {
      // No save of the outgoing state: `update` already persists every edit.
      // Saving here would also overwrite the no-character slot with the default
      // form when the world Main is auto-selected before that slot was loaded.
      const incomingChar = charName
        ? selectCharacterByIgn(readCharactersStore(), charName) ?? undefined
        : undefined;
      setState(parse(readSlot<TSaved>(charName, toolKey), incomingChar));

      selectedCharRef.current = charName;
      setSelectedCharName(charName);
    },
    [toolKey, parse],
  );

  useApplyCharacterQueryParam({ mounted, characters, handleCharChange });

  // Load the no-character slot once after mount when the effect above picked no
  // character. Declared after it so it sees that selection. localStorage is
  // empty during SSR, so this can't happen in the state initializer.
  const noCharLoadedRef = useRef(false);
  useEffect(() => {
    if (!mounted || noCharLoadedRef.current) return;
    noCharLoadedRef.current = true;
    if (selectedCharRef.current !== null) return;
    // react-doctor-disable-next-line no-pass-data-to-parent -- same post-hydration reasoning as useApplyCharacterQueryParam: the saved slot is only readable after mount.
    handleCharChange(null);
  }, [mounted, handleCharChange]);

  return { mounted, characters, selectedCharName, handleCharChange, state, update };
}
