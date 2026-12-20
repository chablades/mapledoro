// Works out which Characters screen the address and the roster add up to, and builds what the
// two panes show for it. Everything here is derived: nothing in this file holds state.

import { useSearchParams } from "next/navigation";
import { useMounted } from "../../../lib/useMounted";
import { normalizeCharacterName, toCharacterKey } from "../model/characterKeys";
import {
  createStoredCharacterRecord,
  selectCharactersList,
  type CharactersStore,
  type StoredCharacterRecord,
} from "../model/charactersStore";
import { MAX_CHARACTERS_PER_WORLD, type SetupMode } from "../model/constants";
import { rosterWorldIds } from "../model/directoryWorldFilter";
import { MAX_CHAMPIONS } from "../model/rosterActions";
import {
  pruneAndReadSetupDrafts,
  readSetupDraftByKey,
  removeSetupDraftForCharacter,
  type SetupDraft,
} from "../model/setupDraftStorage";
import type { NormalizedCharacterData } from "../model/types";
import { useCharactersStore } from "../model/useCharactersStore";
import { getFlowStepCount, getRequiredSetupFlowId, getSetupFlowLabel, type SetupFlowId } from "../setup/flows";
import { parseCharacterRoute, type CharacterRoute } from "./characterRoute";
import type { PreviewPaneModel, SearchPaneModel, SetupDraftSummary } from "./paneModels";
import type { useCharacterSearch } from "./useCharacterSearch";
import { flowStart, type SetupWizardTarget, type useSetupWizard } from "./useSetupWizard";

export type ScreenId = "intro" | "search" | "import" | "worldImport" | "directory" | "onboarding" | "wizard" | "profile";

const PREVIEW_SCREEN: Partial<Record<ScreenId, PreviewPaneModel["setup"]["screen"]>> = {
  directory: "directory",
  onboarding: "quick-setup-intro",
  wizard: "setup-flow",
  profile: "profile-overview",
};

const SETUP_MODE_BY_SCREEN: Partial<Record<ScreenId, SetupMode>> = {
  intro: "intro",
  import: "import",
  worldImport: "worldImport",
};

/** The screens that show a character: its summary card on the left, its content on the right. */
const CHARACTER_SCREENS: readonly ScreenId[] = ["directory", "onboarding", "wizard", "profile"];

interface CharacterInAddress {
  characterKey: string | null;
  stored: StoredCharacterRecord | null;
  /** A character that is not saved yet lives in its setup draft until its first Finish. */
  draft: SetupDraft | null;
  setupCharacter: NormalizedCharacterData | null;
}

function resolveCharacter(name: string | undefined, store: CharactersStore, canReadDrafts: boolean): CharacterInAddress {
  if (!name) return { characterKey: null, stored: null, draft: null, setupCharacter: null };
  const characterKey = normalizeCharacterName(name);
  const stored = store.charactersById[characterKey] ?? null;
  if (stored) return { characterKey, stored, draft: null, setupCharacter: stored };
  const draft = canReadDrafts ? readSetupDraftByKey(characterKey) : null;
  return { characterKey, stored, draft, setupCharacter: draft?.confirmedCharacter ?? null };
}

/** The flow in the address, unless every one of its steps is skipped for this class and level,
 *  in which case it has nothing to show. */
function resolveOpenFlow(character: NormalizedCharacterData | null, flow: SetupFlowId | undefined): SetupFlowId | null {
  if (!character || !flow) return null;
  return flowStart(character, flow).startStep <= getFlowStepCount(flow) ? flow : null;
}

function resolveScreen(route: CharacterRoute, hasCharacters: boolean, character: CharacterInAddress, openFlow: SetupFlowId | null): ScreenId {
  // A character in the address: its open flow, its profile once saved, or the flow picker.
  if (character.setupCharacter) {
    if (openFlow) return "wizard";
    return character.stored ? "profile" : "onboarding";
  }
  if (route.action === "import") return "import";
  if (route.action === "import-world" && hasCharacters) return "worldImport";
  if (route.action === "search" || (route.action === "add" && hasCharacters)) return "search";
  return hasCharacters ? "directory" : "intro";
}

/** Reads the address and the roster and works out which screen they add up to. */
export function useCharacterScreen() {
  // Nothing is known about the roster or drafts until storage can be read.
  const mounted = useMounted();
  const route = parseCharacterRoute(useSearchParams());
  const store = useCharactersStore();
  const roster = selectCharactersList(store);
  const hasCharacters = roster.length > 0;

  const character = resolveCharacter(route.character, store, mounted);
  const openFlow = resolveOpenFlow(character.setupCharacter, route.flow);
  const screen = resolveScreen(route, hasCharacters, character, openFlow);
  const inSetup = screen === "wizard" || screen === "onboarding";
  const wizardTarget: SetupWizardTarget | null = character.setupCharacter && inSetup
    ? { character: character.setupCharacter, isSaved: Boolean(character.stored), flowId: openFlow, substep: route.substep, confineToSubstep: route.only }
    : null;

  return { mounted, store, roster, hasCharacters, ...character, openFlow, screen, inSetup, wizardTarget };
}

export type CharacterScreen = ReturnType<typeof useCharacterScreen>;

/** Setups in progress for characters that are not saved yet, for the search screen's resume
 *  list. A draft whose character has since been saved has nothing left to resume. */
export function readDraftSummaries(store: CharactersStore): SetupDraftSummary[] {
  const now = Date.now();
  const summaries: SetupDraftSummary[] = [];
  for (const draft of pruneAndReadSetupDrafts()) {
    if (store.charactersById[draft.characterKey]) {
      removeSetupDraftForCharacter(draft.confirmedCharacter);
      continue;
    }
    summaries.push({
      characterKey: draft.characterKey,
      characterName: draft.confirmedCharacter.characterName,
      jobName: draft.confirmedCharacter.jobName,
      imgUrl: draft.confirmedCharacter.characterImgURL,
      flowId: draft.activeFlowId,
      flowLabel: getSetupFlowLabel(draft.activeFlowId),
      started: draft.setupStepIndex >= 1 || Object.keys(draft.setupStepTestByStep).length > 0,
      stepIndex: draft.setupStepIndex,
      stepCount: getFlowStepCount(draft.activeFlowId),
      savedAt: draft.savedAt,
      expired: now > draft.confirmedCharacter.expiresAt,
    });
  }
  return summaries;
}

/** The saved character's roles, for its summary card. */
function profileRoles(stored: StoredCharacterRecord | null, store: CharactersStore) {
  const key = stored ? toCharacterKey(stored) : null;
  const worldKey = stored ? String(stored.worldID) : null;
  const championKeys = worldKey ? store.championCharacterIdsByWorld[worldKey] ?? [] : [];
  const isChampion = Boolean(key && championKeys.includes(key));
  return {
    isCurrentMainCharacter: Boolean(worldKey && store.mainCharacterIdByWorld[worldKey] === key),
    isCurrentChampionCharacter: isChampion,
    canSetCurrentChampion: isChampion || championKeys.length < MAX_CHAMPIONS,
  };
}

/** A lookup result has no stats or equipment yet; the setup screens want a full record. */
function asRecord(view: CharacterScreen): StoredCharacterRecord | null {
  if (!view.setupCharacter) return null;
  return view.stored ?? createStoredCharacterRecord({ character: view.setupCharacter });
}

export function showsCharacter(screen: ScreenId): boolean {
  return CHARACTER_SCREENS.includes(screen);
}

interface SearchPaneInputs {
  view: CharacterScreen;
  search: ReturnType<typeof useCharacterSearch>;
  drafts: SetupDraftSummary[];
  confirmedImageLoaded: boolean;
  refreshingKeys: ReadonlySet<string>;
  onRefresh: (() => void) | null;
}

export function buildSearchPaneModel({ view, search, drafts, confirmedImageLoaded, refreshingKeys, onRefresh }: SearchPaneInputs): SearchPaneModel {
  const { screen, stored, store, hasCharacters, inSetup } = view;
  const onAddScreen = screen === "search" || screen === "import" || inSetup;
  return {
    search: {
      setupMode: SETUP_MODE_BY_SCREEN[screen] ?? "search",
      hasCompletedRequiredFlow: hasCharacters,
      drafts,
      query: search.query,
      queryInvalid: search.queryInvalid,
      isSearching: search.isSearching,
      statusMessage: search.statusMessage,
      statusTone: search.statusTone,
      degradedCode: search.degradedCode,
    },
    profile: {
      confirmedCharacter: asRecord(view),
      confirmedImageLoaded,
      canViewCharacterDirectory: Boolean(stored),
      // Adding to a roster that already has characters, as opposed to a first-time visitor.
      isAddingCharacter: hasCharacters && !stored && onAddScreen,
      setupStepActive: inSetup,
      isSetupContext: showsCharacter(screen),
      ...profileRoles(stored, store),
      currentCharacterGender: stored?.gender ?? null,
      currentCharacterMarried: stored?.marriage?.isMarried ?? null,
      currentCharacterPartnerName: stored?.marriage?.partnerName ?? null,
      isRefreshing: Boolean(stored && refreshingKeys.has(toCharacterKey(stored))),
      onRefresh,
    },
  };
}

interface PreviewPaneInputs {
  view: CharacterScreen;
  search: ReturnType<typeof useCharacterSearch>;
  drafts: SetupDraftSummary[];
  wizard: ReturnType<typeof useSetupWizard>;
  refreshingKeys: ReadonlySet<string>;
  /** The profile bookmark to reopen, when a flow started from it has just closed. */
  bookmark: { bookmarkId: string; subView?: string } | null;
}

export function buildPreviewPaneModel({ view, search, drafts, wizard, refreshingKeys, bookmark }: PreviewPaneInputs): PreviewPaneModel {
  const { screen, stored, store, roster, hasCharacters, openFlow } = view;
  const foundCharacter = screen === "search" ? search.foundCharacter : null;
  const foundKey = foundCharacter ? toCharacterKey(foundCharacter) : null;
  return {
    profile: { confirmedCharacter: asRecord(view) },
    preview: {
      foundCharacter,
      previewImageLoaded: search.previewImageLoaded,
      // A started draft offers Resume or Start fresh in place of a plain confirm.
      foundCharacterHasResumableDraft: drafts.some((summary) => summary.characterKey === foundKey && summary.started),
      isStaleFallbackPreview: search.isStaleFallback,
    },
    setup: {
      screen: PREVIEW_SCREEN[screen] ?? null,
      activeFlowId: openFlow ?? getRequiredSetupFlowId(),
      characterIsSaved: Boolean(stored),
      hasCompletedRequiredSetupEver: hasCharacters,
      lastActiveBookmarkId: bookmark?.bookmarkId ?? null,
      lastActiveBookmarkSubView: bookmark?.subView ?? null,
      setupStepIndex: screen === "wizard" ? wizard.stepIndex : 0,
      setupStepDirection: wizard.direction,
      setupTargetSubstep: wizard.targetSubstep,
      setupConfineToSubstep: wizard.confineToSubstep,
      substepJumpNonce: wizard.jumpNonce,
      stepValidityById: wizard.validity,
      stepDrafts: wizard.drafts,
    },
    directory: {
      allCharacters: roster,
      mainCharacterKeyByWorld: store.mainCharacterIdByWorld,
      championCharacterKeysByWorld: store.championCharacterIdsByWorld,
      worldIds: rosterWorldIds(roster),
      maxCharacters: MAX_CHARACTERS_PER_WORLD,
      maxChampions: MAX_CHAMPIONS,
      refreshingKeys,
    },
  };
}
