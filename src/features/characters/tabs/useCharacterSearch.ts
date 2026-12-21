// The Add Character search: what is typed, the lookup in flight, and the character it found.

import { useState } from "react";
import { findRosterCharacterByName } from "../model/characterKeys";
import type { StoredCharacterRecord } from "../model/charactersStore";
import { CHARACTER_NAME_INPUT_FILTER_REGEX, MAX_QUERY_LENGTH } from "../model/constants";
import { readSetupDraftByKey } from "../model/setupDraftStorage";
import type { NormalizedCharacterData } from "../model/types";
import { useCharacterLookup } from "./useCharacterLookup";

export function useCharacterSearch() {
  const [query, setQuery] = useState("");
  const [foundCharacter, setFoundCharacter] = useState<NormalizedCharacterData | null>(null);
  // True when foundCharacter is a setup draft's saved snapshot, shown because looking the
  // character up again failed, rather than a live result.
  const [isStaleFallback, setIsStaleFallback] = useState(false);
  const [previewImageLoaded, setPreviewImageLoaded] = useState(false);

  const showFound = (character: NormalizedCharacterData | null) => {
    setFoundCharacter(character);
    setPreviewImageLoaded(false);
  };
  const lookup = useCharacterLookup({ query, onFoundCharacterChange: showFound });

  /** Looks the name up, falling back to `snapshot` (a draft's saved copy) if that fails. */
  const lookUpOr = (name: string, snapshot: () => NormalizedCharacterData | null) => {
    setIsStaleFallback(false);
    void lookup.runLookup(name).then((found) => {
      const fallback = found ? null : snapshot();
      if (!fallback) return;
      setIsStaleFallback(true);
      showFound(fallback);
    });
  };

  const showError = (message: string) => {
    lookup.setStatusTone("error");
    lookup.setStatusMessage(message);
  };

  return {
    query,
    foundCharacter,
    isStaleFallback,
    previewImageLoaded,
    setPreviewImageLoaded,
    queryInvalid: lookup.queryInvalid,
    isSearching: lookup.isSearching,
    statusMessage: lookup.statusMessage,
    statusTone: lookup.statusTone,
    degradedCode: lookup.degradedCode,
    showError,
    setQuery: (rawValue: string) => setQuery(rawValue.replace(CHARACTER_NAME_INPUT_FILTER_REGEX, "").slice(0, MAX_QUERY_LENGTH)),
    /** Every arrival at the search screen starts clean, whatever the last search left behind. */
    reset: () => {
      setQuery("");
      showFound(null);
      setIsStaleFallback(false);
      lookup.resetSearchStateMessage();
    },
    submit: (roster: StoredCharacterRecord[]) => {
      const name = lookup.trimmedQuery;
      const duplicate = findRosterCharacterByName(roster, name);
      if (duplicate) {
        showError(`${duplicate.characterName} is already added.`);
        showFound(null);
        return;
      }
      // Not found right now, but a setup was started for it earlier: offer that.
      lookUpOr(name, () => readSetupDraftByKey(name)?.confirmedCharacter ?? null);
    },
    /** A draft's snapshot is past its reset window, so look it up again through the normal
     *  search and preview rather than resuming on stale data. If that fails, offer the snapshot. */
    refreshSnapshot: (snapshot: NormalizedCharacterData) => {
      setQuery(snapshot.characterName);
      lookUpOr(snapshot.characterName, () => snapshot);
    },
  };
}
