import { useSyncExternalStore } from "react";
import { EMPTY_CHARACTERS_STORE, readCharactersStore, subscribeCharactersStore, type CharactersStore } from "./charactersStore";

/** The saved characters store, re-rendering on every change from this tab or another. The
 *  first client render matches the server (an empty store) and the real one follows. */
export function useCharactersStore(): CharactersStore {
  return useSyncExternalStore(subscribeCharactersStore, readCharactersStore, () => EMPTY_CHARACTERS_STORE);
}
