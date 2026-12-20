// One setup flow's own state: which step is open, what each step has collected, and whether
// each may be passed. Which flow is open, and for whom, comes from the address (see
// characterRoute.ts); this holds only what happens inside it.

import { useState } from "react";
import { toCharacterKey } from "../model/characterKeys";
import { readCharactersStore, selectCharacterById, type StoredCharacterRecord } from "../model/charactersStore";
import {
  makeDraftCharacterKey,
  readSetupDraftByCharacter,
  writeSetupDraft,
  type SetupDraft,
} from "../model/setupDraftStorage";
import type { NormalizedCharacterData } from "../model/types";
import { mapImportToDrafts, type MapleScouterImportResult } from "../setup/data/maplescouterImportData";
import { getClassSetupOverrides } from "../setup/data/nexonJobMapping";
import {
  clampFlowStepIndex,
  computeEffectiveFlowStart,
  getFirstInvalidStepIndex,
  getFlowStepCount,
  isStepSkippedForClass,
  type SetupFlowId,
} from "../setup/flows";
import type { SetupStepDrafts } from "../setup/types";
import { buildSeededStepDrafts, commitSetupFlow } from "./setupCommit";

export interface SetupWizardTarget {
  character: NormalizedCharacterData;
  /** Whether the character is already in the roster. A saved character's steps open on its
   *  saved data and nothing is kept until Finish; a new one's progress is kept as a draft. */
  isSaved: boolean;
  /** The flow in the address, or null while the character is still choosing one. */
  flowId: SetupFlowId | null;
  /** Open the first step on this substep (a profile bookmark's pencil). */
  substep?: number;
  /** Show that substep as the step's only one. */
  confineToSubstep?: boolean;
}

interface WizardState {
  stepIndex: number;
  direction: "forward" | "backward";
  /** Substep to open the mounted step on. Set when a flow opens on one or the jump menu picks
   *  one, and cleared by every other move so it never overrides normal Prev and Next. */
  targetSubstep: number | null;
  confineToSubstep: boolean;
  /** Changes on every substep jump, so the step remounts even when re-targeting the substep
   *  it opened on but has since left. */
  jumpNonce: number;
  /** Whichever substep the mounted step is showing, kept for a new character's draft. */
  substepIndex: number;
  drafts: SetupStepDrafts;
  /** Last reported Next-button validity, by getStepValidityKey. Not reset on navigation:
   *  a step's draft, and so its validity, outlives leaving that step. */
  validity: Record<string, boolean>;
}

const IDLE: WizardState = {
  stepIndex: 0, direction: "forward", targetSubstep: null, confineToSubstep: false,
  jumpNonce: 0, substepIndex: 0, drafts: {}, validity: {},
};

function targetKey(target: SetupWizardTarget | null): string {
  return target ? `${toCharacterKey(target.character)}:${target.flowId ?? ""}:${target.substep ?? ""}:${target.confineToSubstep ? 1 : 0}` : "";
}

function savedRecord(character: NormalizedCharacterData): StoredCharacterRecord | null {
  return selectCharacterById(readCharactersStore(), toCharacterKey(character));
}

/** Where a flow starts for this character, past the steps its class or level skips. */
export function flowStart(character: NormalizedCharacterData, flowId: SetupFlowId) {
  const { gender, skipMarriage } = getClassSetupOverrides(character.jobName);
  return computeEffectiveFlowStart(flowId, gender, skipMarriage, character.level, character.jobName);
}

/** The step a move to `wanted` actually lands on: clamped to the flow, and carried past any
 *  step this character's class or level skips, in the direction of travel. */
function landingStep(character: NormalizedCharacterData, flowId: SetupFlowId, wanted: number, direction: "forward" | "backward"): number {
  const { gender, skipMarriage } = getClassSetupOverrides(character.jobName);
  const stepCount = getFlowStepCount(flowId);
  let step = Math.max(0, Math.min(stepCount, wanted));
  while (step >= 1 && step <= stepCount && isStepSkippedForClass(flowId, step, gender, skipMarriage, character.level, character.jobName)) {
    step += direction === "forward" ? 1 : -1;
  }
  return Math.max(0, Math.min(stepCount, step));
}

function initialState(target: SetupWizardTarget | null): WizardState {
  if (!target) return IDLE;
  const { character, flowId } = target;
  // A saved character's steps always open on what is saved, so an edit abandoned earlier, or a
  // correction made on the profile since, never leaks into this one.
  const draft = target.isSaved ? null : readSetupDraftByCharacter(character);
  const base: WizardState = {
    ...IDLE,
    drafts: target.isSaved ? buildSeededStepDrafts(character.jobName, savedRecord(character)) : draft?.setupStepTestByStep ?? {},
    validity: draft?.stepValidityById ?? {},
  };
  if (!flowId) return base;

  // A new character reopening the flow it left mid-way lands where it left off.
  if (draft && draft.activeFlowId === flowId && draft.setupStepIndex >= 1) {
    return {
      ...base,
      stepIndex: clampFlowStepIndex(flowId, draft.setupStepIndex),
      direction: draft.setupStepDirection,
      targetSubstep: draft.setupSubstepIndex,
      substepIndex: draft.setupSubstepIndex,
    };
  }
  const { startStep, autoFillGender } = flowStart(character, flowId);
  return {
    ...base,
    stepIndex: startStep,
    targetSubstep: target.substep ?? null,
    confineToSubstep: Boolean(target.confineToSubstep),
    drafts: autoFillGender ? { ...base.drafts, gender: autoFillGender } : base.drafts,
  };
}

function toDraft(target: SetupWizardTarget, state: WizardState, savedAt: number): SetupDraft {
  const flowId = target.flowId ?? "quick_setup";
  return {
    version: 1,
    characterKey: makeDraftCharacterKey(target.character),
    activeFlowId: flowId,
    setupStepIndex: target.flowId ? clampFlowStepIndex(flowId, state.stepIndex) : 0,
    setupStepDirection: state.direction,
    setupSubstepIndex: state.substepIndex,
    setupStepTestByStep: state.drafts,
    stepValidityById: state.validity,
    confirmedCharacter: target.character,
    savedAt,
  };
}

interface SetupWizardCallbacks {
  /** Leaving the flow without finishing: Back on its first step, or the jump menu's exit. */
  onExit: () => void;
  onFinished: () => void;
}

export function useSetupWizard(target: SetupWizardTarget | null, { onExit, onFinished }: SetupWizardCallbacks) {
  const key = targetKey(target);
  const [seenKey, setSeenKey] = useState(key);
  const [state, setState] = useState(() => initialState(target));
  // A different character or flow starts over from its own initial state. Resetting during
  // render, rather than in an effect, means no frame ever shows the previous flow's step.
  if (key !== seenKey) {
    setSeenKey(key);
    setState(initialState(target));
  }

  // Every change to a new character's flow is written to its draft in the same step, so a
  // reload or a closed tab loses nothing.
  function update(change: (prev: WizardState) => WizardState) {
    setState((prev) => {
      const next = change(prev);
      if (next !== prev && target && !target.isSaved && target.flowId) writeSetupDraft(toDraft(target, next, Date.now()));
      return next;
    });
  }

  const character = target?.character ?? null;
  const flowId = target?.flowId ?? null;

  function firstInvalidStep(): number | null {
    if (!character || !flowId) return null;
    const { gender, skipMarriage } = getClassSetupOverrides(character.jobName);
    return getFirstInvalidStepIndex(flowId, state.validity, gender, skipMarriage, state.drafts.stats, character.level, character.jobName);
  }

  // Same rule as the Next button's disabled state: moving forward past the earliest invalid
  // step is blocked. Backward moves, and moving onto the broken step itself, always work.
  function isForwardBlocked(next: number): boolean {
    if (next <= state.stepIndex) return false;
    const firstInvalid = firstInvalidStep();
    return firstInvalid !== null && next > firstInvalid;
  }

  /** Prev, Next and step-level jumps. Step 0 is leaving the flow. */
  function goToStep(nextStep: number, forceDirection?: "forward" | "backward") {
    if (!character || !flowId) return;
    const direction = forceDirection ?? (nextStep > state.stepIndex ? "forward" : "backward");
    const next = landingStep(character, flowId, nextStep, direction);
    if (next === state.stepIndex || isForwardBlocked(next)) return;
    if (next === 0) {
      // Back at the flow picker: a new character's draft remembers that, so reopening the
      // flow starts it again rather than resuming.
      if (target && !target.isSaved) writeSetupDraft(toDraft({ ...target, flowId: null }, state, Date.now()));
      onExit();
      return;
    }
    update((prev) => ({ ...prev, stepIndex: next, direction, targetSubstep: null, confineToSubstep: false, substepIndex: 0 }));
  }

  /** The jump menu's substep entries. The step is trusted to be a visible one, since the menu
   *  only offers substeps for steps it is showing. */
  function jumpToSubstep(nextStep: number, substepIndex: number) {
    if (!flowId) return;
    const next = Math.max(0, Math.min(getFlowStepCount(flowId), nextStep));
    const firstInvalid = firstInvalidStep();
    if (firstInvalid !== null && next > firstInvalid) return;
    update((prev) => ({
      ...prev, stepIndex: next, direction: "forward", targetSubstep: substepIndex, confineToSubstep: false,
      substepIndex, jumpNonce: prev.jumpNonce + 1,
    }));
  }

  function finish() {
    if (!character || !flowId) return;
    commitSetupFlow(character, flowId, state.drafts);
    onFinished();
  }

  return {
    ...state,
    goToStep,
    jumpToSubstep,
    finish,
    updateDrafts: (patch: SetupStepDrafts) => update((prev) => ({ ...prev, drafts: { ...prev.drafts, ...patch } })),
    reportValidity: (validityKey: string, valid: boolean) =>
      update((prev) => (prev.validity[validityKey] === valid ? prev : { ...prev, validity: { ...prev.validity, [validityKey]: valid } })),
    reportSubstep: (substepIndex: number) =>
      update((prev) => (prev.substepIndex === substepIndex ? prev : { ...prev, substepIndex })),
    // Seeds the other steps' drafts from a parsed MapleScouter export, for the player to review
    // before Finish. The saved record lets the stats draft start from the character's saved
    // stats, so an import overwrites only what the export covers (see mapImportToDrafts).
    applyMapleScouterImport: (result: MapleScouterImportResult) => {
      const { stepDrafts } = mapImportToDrafts(result, character ? savedRecord(character) : null);
      if (Object.keys(stepDrafts).length > 0) update((prev) => ({ ...prev, drafts: { ...prev.drafts, ...stepDrafts } }));
    },
  };
}
