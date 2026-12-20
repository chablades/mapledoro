"use client";

/*
  The Characters page. Which screen shows is decided by the address (characterRoute.ts) and
  the saved roster; moving between screens is a router navigation. This component holds only
  what is not in either: the search in progress, the open setup flow's steps, and which
  profile bookmark to return to.
*/
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCharacterSetupFlowStyles } from "./CharacterSetupFlow.styles";
import PreviewSetupPane from "./components/PreviewSetupPane";
import SearchPaneCard from "./components/SearchPaneCard";
import type { PreviewPaneActions, RosterRole, SearchPaneActions } from "./paneModels";
import { characterRouteHref, CHARACTERS_PATH, type CharacterRoute } from "./characterRoute";
import { useAutoRefresh } from "./useAutoRefresh";
import { useCharacterSearch } from "./useCharacterSearch";
import { buildPreviewPaneModel, buildSearchPaneModel, readDraftSummaries, showsCharacter, useCharacterScreen } from "./characterScreen";
import { flowStart, useSetupWizard } from "./useSetupWizard";
import {
  buildSeededStepDrafts,
  collectStaleWorldCharacters,
  commitSetupFlow,
  removeCharacterAndDraft,
  saveRefreshedCharacter,
  settleImportedCharacter,
} from "./setupCommit";
import { toCharacterKey } from "../model/characterKeys";
import { mergeImportedCharacterRecord, readCharactersStore, selectCharactersList, type StoredCharacterRecord } from "../model/charactersStore";
import type { SetupMode } from "../model/constants";
import { readStoredWorldFilter, resolveWorldFilter, rosterWorldIds } from "../model/directoryWorldFilter";
import { withEquipmentActivePreset, withFamiliarsActivePreset, withHexaStatActivePreset, withStatsActivePreset } from "../model/presetSwitch";
import {
  importWorld,
  removeMainCharacter,
  setMainCharacter,
  swapChampionCharacter,
  toggleChampionCharacter,
  upsertCharacter,
} from "../model/rosterActions";
import {
  makeDraftCharacterKey,
  readSetupDraftByCharacter,
  readSetupDraftByKey,
  removeSetupDraftForCharacter,
  writeSetupDraft,
  type SetupDraft,
} from "../model/setupDraftStorage";
import type { NormalizedCharacterData } from "../model/types";
import { getClassSetupOverrides, validateNexonJobMapping } from "../setup/data/nexonJobMapping";
import { getFlowStepCount, getRequiredSetupFlowId, type SetupFlowId } from "../setup/flows";

/** Stale mains and champions of the world the directory opens on, queued for a background
 *  refresh. Resolved exactly as the directory resolves its own filter, so the two agree. */
function initialRefreshQueue(): StoredCharacterRecord[] {
  const store = readCharactersStore();
  const worldId = resolveWorldFilter(readStoredWorldFilter(), rosterWorldIds(selectCharactersList(store)));
  return collectStaleWorldCharacters(
    worldId,
    store.mainCharacterIdByWorld,
    store.championCharacterIdsByWorld,
    new Map(Object.entries(store.charactersById)),
  );
}

function newSetupDraft(character: NormalizedCharacterData, previous: SetupDraft | null): SetupDraft {
  return {
    version: 1,
    characterKey: makeDraftCharacterKey(character),
    activeFlowId: previous?.activeFlowId ?? getRequiredSetupFlowId(),
    setupStepIndex: previous?.setupStepIndex ?? 0,
    setupStepDirection: previous?.setupStepDirection ?? "forward",
    setupSubstepIndex: previous?.setupSubstepIndex ?? 0,
    // Anything already entered for this character is kept, so nothing typed is lost.
    setupStepTestByStep: previous?.setupStepTestByStep ?? {},
    stepValidityById: previous?.stepValidityById ?? {},
    confirmedCharacter: character,
    savedAt: previous?.savedAt ?? Date.now(),
  };
}

const MODE_ROUTE: Record<Exclude<SetupMode, "search">, CharacterRoute> = {
  intro: {},
  import: { action: "import" },
  worldImport: { action: "import-world" },
};

const IMPORT_ROLE_ACTION: Partial<Record<RosterRole, (character: StoredCharacterRecord) => void>> = {
  main: setMainCharacter,
  champion: toggleChampionCharacter,
};

export default function CharacterSetupFlow() {
  const router = useRouter();
  const view = useCharacterScreen();
  const { mounted, store, roster, hasCharacters, characterKey, stored, draft, setupCharacter, screen, wizardTarget } = view;

  const search = useCharacterSearch();
  const { foundCharacter } = search;
  const [confirmedImageLoaded, setConfirmedImageLoaded] = useState(false);
  const [draftsVersion, setDraftsVersion] = useState(0);
  // Whether the open flow was entered from this page, in which case leaving it is a step back
  // in history rather than a new entry.
  const [flowEnteredHere, setFlowEnteredHere] = useState(false);
  // Which profile bookmark to return to after a flow started from it. The profile unmounts
  // while a flow is open, so its own active bookmark cannot survive the round trip.
  const [rememberedBookmark, setRememberedBookmark] = useState<{ characterKey: string; bookmarkId: string; subView?: string } | null>(null);
  const [autoRefreshQueue, setAutoRefreshQueue] = useState(initialRefreshQueue);

  const { refreshingKeys, refreshSingle } = useAutoRefresh({ queue: autoRefreshQueue, onRefreshed: saveRefreshedCharacter });

  // Dev-only: surfaces malformed CLASS_SKILL_DATA entries as console warnings.
  useEffect(() => {
    validateNexonJobMapping();
  }, []);

  const go = (next: CharacterRoute) => router.push(characterRouteHref(next));
  const goToSearch = () => {
    search.reset();
    go({ action: hasCharacters ? "add" : "search" });
  };

  const leaveFlow = () => {
    if (!setupCharacter) return;
    if (flowEnteredHere) {
      setFlowEnteredHere(false);
      router.back();
    } else {
      router.replace(characterRouteHref({ character: setupCharacter.characterName }));
    }
  };

  const wizard = useSetupWizard(wizardTarget, { onExit: leaveFlow, onFinished: leaveFlow });

  const stepIndex = screen === "wizard" ? wizard.stepIndex : 0;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [screen, stepIndex]);

  // ── Actions ─────────────────────────────────────────────────────────────────

  const startFlow = (flowId: SetupFlowId, targetSubstep?: number, confineToSubstep?: boolean) => {
    if (!setupCharacter) return;
    const { startStep, autoFillGender } = flowStart(setupCharacter, flowId);
    if (startStep > getFlowStepCount(flowId)) {
      // Nothing to ask (Zero's Quick Setup, for one), so the flow is finished as it starts.
      const drafts = stored ? buildSeededStepDrafts(stored.jobName, stored) : draft?.setupStepTestByStep ?? {};
      commitSetupFlow(setupCharacter, flowId, autoFillGender ? { ...drafts, gender: autoFillGender } : drafts);
      return;
    }
    setFlowEnteredHere(true);
    go({ character: setupCharacter.characterName, flow: flowId, substep: targetSubstep, only: confineToSubstep });
  };

  const resumeFromDraft = (resumed: SetupDraft) => {
    search.reset();
    setFlowEnteredHere(false);
    go({
      character: resumed.confirmedCharacter.characterName,
      flow: resumed.setupStepIndex >= 1 ? resumed.activeFlowId : undefined,
    });
  };

  const confirmFoundCharacter = () => {
    if (!foundCharacter) return;
    if (store.charactersById[toCharacterKey(foundCharacter)]) {
      search.showError(`${foundCharacter.characterName} is already added.`);
      return;
    }
    // A fresh confirm always lands on the flow picker, never mid-flow: resuming is the Resume
    // button's job. Step data entered earlier is still kept.
    writeSetupDraft({ ...newSetupDraft(foundCharacter, readSetupDraftByCharacter(foundCharacter)), setupStepIndex: 0, setupSubstepIndex: 0 });
    search.reset();
    go({ character: foundCharacter.characterName });
  };

  const openProfile = (character: StoredCharacterRecord) => {
    setRememberedBookmark(null);
    go({ character: character.characterName });
  };

  // An imported record already past its refresh time is looked up right away. A card read
  // from its QR always is: the QR carries no avatar or ranking data.
  const afterImport = (record: StoredCharacterRecord) => {
    settleImportedCharacter(record.worldID);
    openProfile(record);
    if (Date.now() > record.expiresAt) void refreshSingle(record);
  };

  const toMode = (mode: SetupMode) => {
    if (mode === "search") goToSearch();
    else go(MODE_ROUTE[mode]);
  };

  /** An action on the open profile's character, which does nothing when there is none. */
  const forStored = (act: (character: StoredCharacterRecord) => void) => () => {
    if (stored) act(stored);
  };
  const updateStored = (change: (existing: StoredCharacterRecord) => StoredCharacterRecord | null) => {
    if (!stored) return;
    const updated = change(stored);
    if (updated) upsertCharacter(updated);
  };

  // ── Models ──────────────────────────────────────────────────────────────────

  const drafts = mounted && screen === "search" && draftsVersion >= 0 ? readDraftSummaries(store) : [];
  const restorableBookmark = rememberedBookmark && rememberedBookmark.characterKey === characterKey ? rememberedBookmark : null;
  const searchPaneModel = buildSearchPaneModel({
    view, search, drafts, confirmedImageLoaded, refreshingKeys,
    onRefresh: stored ? () => { void refreshSingle(stored); } : null,
  });
  const previewPaneModel = buildPreviewPaneModel({ view, search, drafts, wizard, refreshingKeys, bookmark: restorableBookmark });

  const searchPaneActions: SearchPaneActions = {
    runTransitionToMode: toMode,
    runBackToIntroTransition: () => go({}),
    backFromSetupFlow: goToSearch,
    backToCharactersDirectory: () => go({}),
    backFromAddCharacter: () => go({}),
    resumeDraft: (key) => {
      const resumed = readSetupDraftByKey(key);
      if (!resumed) return;
      if (Date.now() <= resumed.confirmedCharacter.expiresAt) resumeFromDraft(resumed);
      else search.refreshSnapshot(resumed.confirmedCharacter);
    },
    clearDraft: (key) => {
      const cleared = readSetupDraftByKey(key);
      if (cleared) removeSetupDraftForCharacter(cleared.confirmedCharacter);
      setDraftsVersion((version) => version + 1);
    },
    setCurrentAsMain: forStored(setMainCharacter),
    removeCurrentAsMain: forStored(removeMainCharacter),
    toggleCurrentChampion: forStored(toggleChampionCharacter),
    removeCurrentCharacter: forStored((character) => {
      removeCharacterAndDraft(character);
      router.replace(CHARACTERS_PATH);
    }),
    searchSubmit: (event) => {
      event.preventDefault();
      search.submit(roster);
    },
    queryChange: search.setQuery,
    confirmedImageLoaded: () => setConfirmedImageLoaded(true),
    toggleCharacterDirectory: () => go({}),
    // `role` comes from the import screen's role picker. "champion" is only passed when a
    // slot is free; a full world goes through importCharacterAsChampionSwap instead.
    importCharacter: (record, role) => {
      upsertCharacter(record);
      IMPORT_ROLE_ACTION[role]?.(record);
      afterImport(record);
    },
    importCharacterAsChampionSwap: (record, swapOutKey) => {
      upsertCharacter(record);
      swapChampionCharacter(record, swapOutKey);
      afterImport(record);
    },
    // An imported name that already exists: the conflict dialog's per-section choices are
    // applied first. Roles are untouched.
    importCharacterMerged: (existing, imported, choices) => {
      const merged = mergeImportedCharacterRecord(existing, imported, choices);
      upsertCharacter(merged);
      afterImport(merged);
    },
    importWorldBulk: (characters, roleKeys, worldId, legionData, removedKeys = []) => {
      importWorld({ characters, roleKeys, worldId, legionData, removedKeys });
      settleImportedCharacter(worldId);
      go({});
    },
  };

  const previewPaneActions: PreviewPaneActions = {
    setPreviewImageLoaded: search.setPreviewImageLoaded,
    // Re-points the background refresh at a newly-selected world. Replacing the queue drops
    // whatever the previous world had left, so the per-IP lookup budget follows the screen.
    queueWorldRefresh: (worldId) => {
      const current = readCharactersStore();
      setAutoRefreshQueue(collectStaleWorldCharacters(
        worldId,
        current.mainCharacterIdByWorld,
        current.championCharacterIdsByWorld,
        new Map(Object.entries(current.charactersById)),
      ));
    },
    confirmFoundCharacter,
    // Resumes on the freshly searched character, keeping the draft's flow, position and data.
    resumeFoundCharacterDraft: () => {
      if (!foundCharacter) return;
      const earlier = readSetupDraftByCharacter(foundCharacter);
      if (!earlier) return;
      const resumed = newSetupDraft(foundCharacter, earlier);
      writeSetupDraft(resumed);
      resumeFromDraft(resumed);
    },
    startFreshSetup: () => {
      if (!foundCharacter) return;
      removeSetupDraftForCharacter(foundCharacter);
      confirmFoundCharacter();
    },
    setSetupStepWithDirection: wizard.goToStep,
    jumpToSubstep: wizard.jumpToSubstep,
    onValidityChange: wizard.reportValidity,
    reportCurrentSubstep: wizard.reportSubstep,
    updateStepDraft: wizard.updateDrafts,
    applyMapleScouterImport: wizard.applyMapleScouterImport,
    finishSetupFlow: wizard.finish,
    openCharacterSearch: goToSearch,
    openCharacterProfile: openProfile,
    startOptionalFlow: startFlow,
    // Saves the character with nothing but its class's fixed gender, if it has one.
    skipSetupEntirely: () => {
      if (!setupCharacter) return;
      const { gender } = getClassSetupOverrides(setupCharacter.jobName);
      commitSetupFlow(setupCharacter, getRequiredSetupFlowId(), { gender: gender && gender !== "none" ? gender : null });
    },
    rememberActiveBookmark: (bookmarkId, subView) => {
      if (characterKey) setRememberedBookmark({ characterKey, bookmarkId, subView });
    },
    clearRestoredBookmark: () => setRememberedBookmark(null),
    // Profile corrections for which preset is equipped in game. Setup never asks and saves
    // preset 1, so these are the only way that value becomes accurate.
    setStatsActivePreset: (field, presetIndex) => updateStored((existing) => withStatsActivePreset(existing, field, presetIndex)),
    setEquipmentActivePreset: (presetIndex) => updateStored((existing) => withEquipmentActivePreset(existing, presetIndex)),
    setHexaStatActivePreset: (nodeIndex, presetIndex) => updateStored((existing) => withHexaStatActivePreset(existing, nodeIndex, presetIndex)),
    setFamiliarsActivePreset: (presetIndex) => updateStored((existing) => withFamiliarsActivePreset(existing, presetIndex)),
    // null clears back to the tier default rather than saving an empty list.
    setOverviewLayout: (layout) => updateStored((existing) => ({ ...existing, overviewLayout: layout ?? undefined })),
    runTransitionToMode: toMode,
  };

  const hasCharacterCard = showsCharacter(screen);
  const contentClassName = [
    "characters-content",
    previewPaneModel.preview.foundCharacter ? "has-preview" : "",
    hasCharacterCard ? "setup-active" : "",
    screen === "directory" ? "directory-view" : "",
  ].filter(Boolean).join(" ");

  return (
    <>
      <style>{getCharacterSetupFlowStyles()}</style>

      <main className="characters-main" style={{ flex: 1, position: "relative" }}>
        {/* Nothing is known about the roster until storage is read, so nothing is laid out
            before then. Rendering a guess first would animate from it to the real screen. */}
        {mounted && (
          <div className={`fade-in ${contentClassName}`}>
            {screen !== "directory" && (
              <div className="search-pane">
                <SearchPaneCard key={hasCharacterCard ? "character" : screen} model={searchPaneModel} actions={searchPaneActions} />
              </div>
            )}

            <PreviewSetupPane model={previewPaneModel} actions={previewPaneActions} />
          </div>
        )}
      </main>
    </>
  );
}
