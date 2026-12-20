"use client";

import { usePerCharacterToolState } from "../usePerCharacterToolState";
import { utcDateStr } from "../date";
import {
  type AstraBoss,
  type AstraMission,
  ASTRA_BOSSES,
  ASTRA_MISSIONS,
  ASTRA_DAILY_QUESTS,
  MAX_TRACES_CAPACITY,
} from "./astra-data";

// -- Types --------------------------------------------------------------------

export interface AstraBossSelection {
  difficultyIdx: number | null;
  partySize: number;
  clearedThisWeek: boolean;
  vouchersKept: number;
}

interface AstraSavedState {
  missionIdx: number;
  currentTraces: number;
  currentFragments: number;
  startDate: string;
  dailyQuestId: string;
  daysPerWeek: number;
  futureQuestDate: string;
  futureQuestId: string;
  bosses: Record<string, AstraBossSelection>;
}

// -- Helpers ------------------------------------------------------------------

const UNSELECTED: AstraBossSelection = { difficultyIdx: null, partySize: 1, clearedThisWeek: false, vouchersKept: 0 };


export function getAstraSelection(
  selections: Record<string, AstraBossSelection>,
  bossName: string,
): AstraBossSelection {
  return selections[bossName] ?? UNSELECTED;
}

// -- Calculation --------------------------------------------------------------

interface AstraBossBreakdown {
  bossName: string;
  tracesPerWeek: number;
  voucherFragmentsPerWeek: number;
}

interface AstraMissionResult {
  mission: AstraMission;
  completionDate: string;
  weeksFromStart: number;
}

export interface AstraCalcResult {
  weeklyTraces: number;
  weeklyVoucherFragments: number;
  dailyFragments: number;
  weeklyDailyFragments: number;
  totalWeeklyFragments: number;
  totalTracesNeeded: number;
  totalFragmentsNeeded: number;
  completionDate: string;
  weeksToComplete: number;
  breakdown: AstraBossBreakdown[];
  missionResults: AstraMissionResult[];
}

function accumulateBossIncome(
  bosses: AstraBoss[],
  selections: Record<string, AstraBossSelection>,
) {
  let weeklyTraces = 0;
  let weeklyVoucherFragments = 0;
  // Income from bosses not yet cleared this week — still earnable right now,
  // before the next reset.
  let immediateTraces = 0;
  let immediateVoucherFragments = 0;
  const breakdown: AstraBossBreakdown[] = [];

  for (const boss of bosses) {
    const sel = getAstraSelection(selections, boss.name);
    if (sel.difficultyIdx === null) {
      breakdown.push({ bossName: boss.name, tracesPerWeek: 0, voucherFragmentsPerWeek: 0 });
      continue;
    }
    const diff = boss.difficulties[sel.difficultyIdx];
    if (!diff) {
      breakdown.push({ bossName: boss.name, tracesPerWeek: 0, voucherFragmentsPerWeek: 0 });
      continue;
    }
    const tracesPerClear = Math.floor(diff.traces / sel.partySize);
    weeklyTraces += tracesPerClear;

    const voucherFrags = diff.hasVoucher ? sel.vouchersKept * diff.voucherValue : 0;
    weeklyVoucherFragments += voucherFrags;

    if (!sel.clearedThisWeek) {
      immediateTraces += tracesPerClear;
      immediateVoucherFragments += voucherFrags;
    }
    breakdown.push({ bossName: boss.name, tracesPerWeek: tracesPerClear, voucherFragmentsPerWeek: voucherFrags });
  }

  return { weeklyTraces, weeklyVoucherFragments, immediateTraces, immediateVoucherFragments, breakdown };
}

function resolveDailyFragRate(
  dailyQuestId: string,
  futureQuestId: string,
): { baseDailyFrags: number; futureDailyFrags: number } {
  const dailyQuest = ASTRA_DAILY_QUESTS.find((q) => q.id === dailyQuestId);
  const baseDailyFrags = dailyQuest?.fragments ?? 0;
  const futureQuest = futureQuestId ? ASTRA_DAILY_QUESTS.find((q) => q.id === futureQuestId) : null;
  return { baseDailyFrags, futureDailyFrags: futureQuest?.fragments ?? baseDailyFrags };
}

interface SimParams {
  startDate: string;
  startTraces: number;
  startFragments: number;
  missionIdx: number;
  weeklyTraces: number;
  weeklyVoucherFragments: number;
  immediateTraces: number;
  immediateVoucherFragments: number;
  dailyQuestId: string;
  daysPerWeek: number;
  futureQuestDate: string;
  futureQuestId: string;
}

type SimResult = { completionDate: string; weeksToComplete: number; missionResults: AstraMissionResult[] };

const NEVER: SimResult = { completionDate: "Never", weeksToComplete: Infinity, missionResults: [] };

function checkEarlyCompletion(
  remaining: AstraMission[],
  startTraces: number,
  startFragments: number,
  startDate: string,
  weeklyTraces: number,
): SimResult | null {
  let totalTracesNeeded = 0;
  let totalFragsNeeded = 0;
  for (const m of remaining) {
    totalTracesNeeded += m.tracesRequired;
    totalFragsNeeded += m.fragmentsRequired;
  }

  if (totalTracesNeeded <= startTraces && totalFragsNeeded <= startFragments) {
    return {
      completionDate: startDate,
      weeksToComplete: 0,
      missionResults: remaining.map((m) => ({ mission: m, completionDate: startDate, weeksFromStart: 0 })),
    };
  }

  if (weeklyTraces <= 0 && totalTracesNeeded > startTraces) return NEVER;

  return null;
}

function simulateAstra(p: SimParams): SimResult {
  const remaining = ASTRA_MISSIONS.slice(p.missionIdx);

  // Boss income from bosses not yet cleared this week is earnable immediately,
  // so fold it into the starting balances before any reset.
  const startTraces = Math.min(p.startTraces + p.immediateTraces, MAX_TRACES_CAPACITY);
  const startFragments = p.startFragments + p.immediateVoucherFragments;

  const earlyResult = checkEarlyCompletion(remaining, startTraces, startFragments, p.startDate, p.weeklyTraces);
  if (earlyResult) return earlyResult;

  const { baseDailyFrags, futureDailyFrags } = resolveDailyFragRate(p.dailyQuestId, p.futureQuestId);
  const upgradeDate = p.futureQuestDate ? new Date(p.futureQuestDate + "T00:00:00Z") : null;

  const start = new Date(p.startDate + "T00:00:00Z");
  const daysToThu = (4 - start.getUTCDay() + 7) % 7 || 7;
  const thuDate = new Date(start);
  thuDate.setUTCDate(thuDate.getUTCDate() + daysToThu);

  const maxDate = new Date(start);
  maxDate.setUTCFullYear(maxDate.getUTCFullYear() + 10);

  let traces = startTraces;
  let fragments = startFragments;
  let mIdx = 0;
  let weekCount = 0;
  let prevDate = new Date(start);
  const missionResults: AstraMissionResult[] = [];

  while (mIdx < remaining.length) {
    if (thuDate.getTime() > maxDate.getTime()) return { ...NEVER, missionResults };

    traces = Math.min(traces + p.weeklyTraces, MAX_TRACES_CAPACITY);

    const daysSince = Math.round((thuDate.getTime() - prevDate.getTime()) / 86400000);
    const dailyRate = (upgradeDate && thuDate >= upgradeDate) ? futureDailyFrags : baseDailyFrags;
    fragments += p.weeklyVoucherFragments + Math.round(dailyRate * p.daysPerWeek * daysSince / 7);

    weekCount++;
    prevDate = new Date(thuDate);

    while (mIdx < remaining.length && traces >= remaining[mIdx].tracesRequired && fragments >= remaining[mIdx].fragmentsRequired) {
      traces -= remaining[mIdx].tracesRequired;
      fragments -= remaining[mIdx].fragmentsRequired;
      missionResults.push({ mission: remaining[mIdx], completionDate: utcDateStr(thuDate), weeksFromStart: weekCount });
      mIdx++;
    }

    thuDate.setUTCDate(thuDate.getUTCDate() + 7);
  }

  const final = missionResults[missionResults.length - 1];
  return {
    completionDate: final.completionDate,
    weeksToComplete: final.weeksFromStart,
    missionResults,
  };
}

function calculateAstra(
  missionIdx: number,
  currentTraces: number,
  currentFragments: number,
  startDate: string,
  selections: Record<string, AstraBossSelection>,
  dailyQuestId: string,
  daysPerWeek: number,
  futureQuestDate: string,
  futureQuestId: string,
): AstraCalcResult {
  const { weeklyTraces, weeklyVoucherFragments, immediateTraces, immediateVoucherFragments, breakdown } =
    accumulateBossIncome(ASTRA_BOSSES, selections);

  const dailyQuest = ASTRA_DAILY_QUESTS.find((q) => q.id === dailyQuestId);
  const dailyFragments = dailyQuest?.fragments ?? 0;
  const weeklyDailyFragments = dailyFragments * daysPerWeek;
  const totalWeeklyFragments = weeklyVoucherFragments + weeklyDailyFragments;

  const remaining = ASTRA_MISSIONS.slice(missionIdx);
  let totalTracesNeeded = 0;
  let totalFragmentsNeeded = 0;
  for (const m of remaining) {
    totalTracesNeeded += m.tracesRequired;
    totalFragmentsNeeded += m.fragmentsRequired;
  }
  totalTracesNeeded = Math.max(0, totalTracesNeeded - currentTraces);
  totalFragmentsNeeded = Math.max(0, totalFragmentsNeeded - currentFragments);

  const { completionDate, weeksToComplete, missionResults } = simulateAstra({
    startDate, startTraces: currentTraces, startFragments: currentFragments, missionIdx,
    weeklyTraces, weeklyVoucherFragments, immediateTraces, immediateVoucherFragments,
    dailyQuestId, daysPerWeek, futureQuestDate, futureQuestId,
  });

  return {
    weeklyTraces, weeklyVoucherFragments, dailyFragments, weeklyDailyFragments, totalWeeklyFragments,
    totalTracesNeeded, totalFragmentsNeeded, completionDate, weeksToComplete,
    breakdown, missionResults,
  };
}

// -- Hook ---------------------------------------------------------------------

function defaultAstraState(): AstraSavedState {
  return {
    missionIdx: 0,
    currentTraces: 0,
    currentFragments: 0,
    startDate: utcDateStr(),
    dailyQuestId: "tallahart",
    daysPerWeek: 7,
    futureQuestDate: "",
    futureQuestId: "",
    bosses: {},
  };
}

const parseAstra = (saved: AstraSavedState | null): AstraSavedState => saved ?? defaultAstraState();
const serializeAstra = (state: AstraSavedState): AstraSavedState => state;

export function useAstraState() {
  const { mounted, characters, selectedCharName, handleCharChange, state, update } = usePerCharacterToolState({
    toolKey: "astra",
    parse: parseAstra,
    serialize: serializeAstra,
  });
  const { missionIdx, currentTraces, currentFragments, startDate, dailyQuestId, daysPerWeek, futureQuestDate, futureQuestId } = state;
  const selections = state.bosses;

  /** Sets any of the plain fields. Traces are capped at what the game lets you hold. */
  const patch = (change: Partial<Omit<AstraSavedState, "bosses">>) => update((prev) => {
    const next = { ...prev, ...change };
    return { ...next, currentTraces: Math.min(next.currentTraces, MAX_TRACES_CAPACITY) };
  });

  const patchSelection = (bossName: string, change: Partial<AstraBossSelection>) => update((prev) => ({
    ...prev,
    bosses: { ...prev.bosses, [bossName]: { ...getAstraSelection(prev.bosses, bossName), ...change } },
  }));

  const resetBosses = () => update((prev) => ({
    ...prev,
    bosses: { ...prev.bosses, ...Object.fromEntries(ASTRA_BOSSES.map((boss) => [boss.name, UNSELECTED])) },
  }));

  const result = calculateAstra(
    missionIdx, currentTraces, currentFragments, startDate,
    selections, dailyQuestId, daysPerWeek, futureQuestDate, futureQuestId,
  );

  let tracesCompleted = 0;
  let fragmentsCompleted = 0;
  for (let i = 0; i < missionIdx; i++) {
    tracesCompleted += ASTRA_MISSIONS[i].tracesRequired;
    fragmentsCompleted += ASTRA_MISSIONS[i].fragmentsRequired;
  }
  tracesCompleted += currentTraces;
  fragmentsCompleted += currentFragments;

  return {
    mounted,
    characters,
    selectedCharName,
    handleCharChange,
    missionIdx,
    currentTraces,
    currentFragments,
    startDate,
    dailyQuestId,
    daysPerWeek,
    futureQuestDate,
    futureQuestId,
    selections,
    patch,
    patchSelection,
    resetBosses,
    result,
    tracesCompleted,
    fragmentsCompleted,
  };
}
