"use client";

import { usePerCharacterToolState } from "../usePerCharacterToolState";
import { utcDateStr } from "../date";
import {
  type LiberationType,
  type LiberationBoss,
  type LiberationQuest,
  GENESIS_BOSSES,
  GENESIS_QUESTS,
  GENESIS_TOTAL,
  DESTINY_BOSSES,
  DESTINY_QUESTS,
  DESTINY_TOTAL,
  DESTINY2_QUESTS,
  DESTINY2_TOTAL,
  getTracesPerClear,
} from "./liberation-data";

// -- Types --------------------------------------------------------------------

export interface BossSelection {
  difficultyIdx: number | null;
  partySize: number;
  clearedThisWeek: boolean;
}

interface QuestProgress {
  questIdx: number;
  currentTraces: number;
}

interface SavedState {
  type: LiberationType;
  /** Quest progress, kept per type so switching tabs never loses any. */
  progress?: Record<LiberationType, QuestProgress>;
  genesisPass: boolean;
  startDate: string;
  bosses: Record<string, BossSelection>;
}

// -- Helpers ------------------------------------------------------------------

function makeBossKey(type: LiberationType, bossName: string): string {
  return `${type}:${bossName}`;
}

function emptyProgress(): Record<LiberationType, QuestProgress> {
  return {
    genesis: { questIdx: 0, currentTraces: 0 },
    destiny: { questIdx: 0, currentTraces: 0 },
    destiny2: { questIdx: 0, currentTraces: 0 },
  };
}

const UNSELECTED: BossSelection = { difficultyIdx: null, partySize: 1, clearedThisWeek: false };

export function getSelection(
  selections: Record<string, BossSelection>,
  type: LiberationType,
  bossName: string,
): BossSelection {
  return selections[makeBossKey(type, bossName)] ?? UNSELECTED;
}



// -- Calculation --------------------------------------------------------------

interface QuestMilestone {
  questIdx: number;
  questLabel: string;
  completionDate: string;
  weeksFromStart: number;
}

export interface CalcResult {
  weeklyTraces: number;
  monthlyTraces: number;
  effectiveWeekly: number;
  totalRemaining: number;
  weeksToComplete: number;
  completionDate: string;
  breakdown: { bossName: string; traces: number; reset: string }[];
  milestones: QuestMilestone[];
}

function accumulateTraces(
  bosses: LiberationBoss[],
  selections: Record<string, BossSelection>,
  type: LiberationType,
  genesisPass: boolean,
) {
  let weeklyTraces = 0;
  let monthlyTraces = 0;
  // Income from bosses not yet cleared this week/month — still earnable right
  // now, before the next reset.
  let immediateWeekly = 0;
  let immediateMonthly = 0;
  const breakdown: CalcResult["breakdown"] = [];

  for (const boss of bosses) {
    const sel = getSelection(selections, type, boss.name);
    if (sel.difficultyIdx === null) continue;
    const diff = boss.difficulties[sel.difficultyIdx];
    if (!diff) continue;
    const traces = getTracesPerClear(diff.traces, sel.partySize, genesisPass, type);
    breakdown.push({ bossName: boss.name, traces, reset: boss.reset });
    if (boss.reset === "monthly") {
      monthlyTraces += traces;
      if (!sel.clearedThisWeek) immediateMonthly += traces;
    } else {
      weeklyTraces += traces;
      if (!sel.clearedThisWeek) immediateWeekly += traces;
    }
  }

  return { weeklyTraces, monthlyTraces, immediateWeekly, immediateMonthly, breakdown };
}

// Cumulative traces-from-start needed to finish each remaining quest.
function buildQuestThresholds(
  quests: LiberationQuest[],
  questIdx: number,
  currentTraces: number,
): { questIdx: number; questLabel: string; tracesFromStart: number }[] {
  const thresholds: { questIdx: number; questLabel: string; tracesFromStart: number }[] = [];
  let acc = 0;
  for (let i = questIdx; i < quests.length; i++) {
    const base = quests[i].required;
    const needed = i === questIdx ? Math.max(0, base - currentTraces) : base;
    acc += needed;
    thresholds.push({ questIdx: i, questLabel: quests[i].label, tracesFromStart: acc });
  }
  return thresholds;
}

function weeksFromStart(start: Date, eventDate: Date): number {
  const diffDays = Math.round((eventDate.getTime() - start.getTime()) / 86400000);
  return Math.ceil(diffDays / 7);
}

interface SimSchedule {
  start: Date;
  nextThu: Date;
  next1st: Date;
  maxDate: Date;
  immediateTraces: number;
  weeklyTraces: number;
  monthlyTraces: number;
}

function buildSchedule(
  startDate: string,
  weeklyTraces: number,
  monthlyTraces: number,
  immediateTraces: number,
): SimSchedule {
  const start = new Date(startDate + "T00:00:00Z");

  // Next weekly reset (Thursday 00:00 UTC) strictly after start. On a Thursday
  // the reset has already passed, so the next one is a full week out — the
  // current week's earnings count as immediate income instead.
  const nextThu = new Date(start);
  const daysToThu = (4 - start.getUTCDay() + 7) % 7;
  nextThu.setUTCDate(nextThu.getUTCDate() + (daysToThu || 7));

  // Next monthly reset is the 1st of next month; the current month's earnings
  // count as immediate income.
  const next1st = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));

  const maxDate = new Date(start);
  maxDate.setUTCFullYear(maxDate.getUTCFullYear() + 10);

  return {
    start,
    nextThu,
    next1st,
    maxDate,
    immediateTraces,
    weeklyTraces,
    monthlyTraces,
  };
}

// Walks the weekly/monthly reset schedule, emitting a milestone each time
// cumulative gained traces cross a quest threshold. Income still earnable in the
// current week/month is credited up front, so completion can land on the start
// date itself.
function runSimulation(
  schedule: SimSchedule,
  thresholds: { questIdx: number; questLabel: string; tracesFromStart: number }[],
): { milestones: QuestMilestone[]; timedOut: boolean } {
  const { start, nextThu, next1st, maxDate, immediateTraces, weeklyTraces, monthlyTraces } =
    schedule;
  const milestones: QuestMilestone[] = [];
  let gained = 0;
  let mIdx = 0;

  const recordCrossed = (eventDate: Date) => {
    while (mIdx < thresholds.length && gained >= thresholds[mIdx].tracesFromStart) {
      milestones.push({
        questIdx: thresholds[mIdx].questIdx,
        questLabel: thresholds[mIdx].questLabel,
        completionDate: utcDateStr(eventDate),
        weeksFromStart: weeksFromStart(start, eventDate),
      });
      mIdx++;
    }
  };

  gained += immediateTraces;
  recordCrossed(start);

  while (mIdx < thresholds.length) {
    const weeklyFirst = nextThu.getTime() <= next1st.getTime();
    const eventDate = new Date(weeklyFirst ? nextThu : next1st);
    if (eventDate.getTime() > maxDate.getTime()) {
      return { milestones, timedOut: true };
    }
    if (weeklyFirst) {
      gained += weeklyTraces;
      nextThu.setUTCDate(nextThu.getUTCDate() + 7);
    } else {
      gained += monthlyTraces;
      next1st.setUTCMonth(next1st.getUTCMonth() + 1);
    }
    recordCrossed(eventDate);
  }

  return { milestones, timedOut: false };
}

// Weekly boss reset is Thursday 00:00 UTC. Liberation completes when the final
// traces arrive: immediately (current-week income), on a Thursday (weekly), or
// on the 1st of a month (monthly).
function simulateCompletion(
  startDate: string,
  weeklyTraces: number,
  monthlyTraces: number,
  immediateTraces: number,
  quests: LiberationQuest[],
  questIdx: number,
  currentTraces: number,
): { completionDate: string; weeksToComplete: number; milestones: QuestMilestone[] } {
  const thresholds = buildQuestThresholds(quests, questIdx, currentTraces);
  const totalRemaining = thresholds[thresholds.length - 1]?.tracesFromStart ?? 0;

  if (totalRemaining <= 0) {
    const milestones = thresholds.map((t) => ({
      questIdx: t.questIdx,
      questLabel: t.questLabel,
      completionDate: startDate,
      weeksFromStart: 0,
    }));
    return { completionDate: startDate, weeksToComplete: 0, milestones };
  }
  if (weeklyTraces <= 0 && monthlyTraces <= 0) {
    return { completionDate: "Never", weeksToComplete: Infinity, milestones: [] };
  }

  const schedule = buildSchedule(startDate, weeklyTraces, monthlyTraces, immediateTraces);
  const { milestones, timedOut } = runSimulation(schedule, thresholds);

  if (timedOut) {
    return { completionDate: "Never", weeksToComplete: Infinity, milestones };
  }

  const final = milestones[milestones.length - 1];
  return {
    completionDate: final.completionDate,
    weeksToComplete: final.weeksFromStart,
    milestones,
  };
}

function calculate(
  type: LiberationType,
  bosses: LiberationBoss[],
  quests: LiberationQuest[],
  selections: Record<string, BossSelection>,
  questIdx: number,
  currentTraces: number,
  genesisPass: boolean,
  startDate: string,
): CalcResult {
  const { weeklyTraces, monthlyTraces, immediateWeekly, immediateMonthly, breakdown } =
    accumulateTraces(bosses, selections, type, genesisPass);

  let totalRemaining = 0;
  for (let i = questIdx; i < quests.length; i++) {
    totalRemaining += quests[i].required;
  }
  totalRemaining = Math.max(0, totalRemaining - currentTraces);

  const effectiveWeekly = weeklyTraces + monthlyTraces / 4.33;
  const { completionDate, weeksToComplete, milestones } = simulateCompletion(
    startDate,
    weeklyTraces,
    monthlyTraces,
    immediateWeekly + immediateMonthly,
    quests,
    questIdx,
    currentTraces,
  );

  return {
    weeklyTraces,
    monthlyTraces,
    effectiveWeekly,
    totalRemaining,
    weeksToComplete,
    completionDate,
    breakdown,
    milestones,
  };
}

// -- Hook ---------------------------------------------------------------------

function defaultState(): SavedState {
  return { type: "genesis", progress: emptyProgress(), genesisPass: false, startDate: utcDateStr(), bosses: {} };
}

/** Fills in quest progress for any type an older save did not carry. */
function parseLiberation(saved: SavedState | null): SavedState {
  return saved ? { ...saved, progress: { ...emptyProgress(), ...saved.progress } } : defaultState();
}
const serializeLiberation = (state: SavedState): SavedState => state;

function typeData(type: LiberationType): { bosses: LiberationBoss[]; quests: LiberationQuest[]; totalNeeded: number } {
  if (type === "genesis") return { bosses: GENESIS_BOSSES, quests: GENESIS_QUESTS, totalNeeded: GENESIS_TOTAL };
  if (type === "destiny2") return { bosses: DESTINY_BOSSES, quests: DESTINY2_QUESTS, totalNeeded: DESTINY2_TOTAL };
  return { bosses: DESTINY_BOSSES, quests: DESTINY_QUESTS, totalNeeded: DESTINY_TOTAL };
}

export function useLiberationState() {
  const { mounted, characters, selectedCharName, handleCharChange, state, update } = usePerCharacterToolState({
    toolKey: "liberation",
    parse: parseLiberation,
    serialize: serializeLiberation,
  });
  const { type, genesisPass, startDate } = state;
  const selections = state.bosses;
  const progress = state.progress ?? emptyProgress();
  const { questIdx, currentTraces } = progress[type];
  const { bosses, quests, totalNeeded } = typeData(type);

  /** Sets the active type, Genesis Pass or start date. Each type keeps its own quest progress,
   *  so switching type only changes which one is showing. */
  const patch = (change: Partial<Pick<SavedState, "type" | "genesisPass" | "startDate">>) =>
    update((prev) => ({ ...prev, ...change }));

  /** Sets the showing type's quest or traces. */
  const patchProgress = (change: Partial<QuestProgress>) => update((prev) => {
    const all = prev.progress ?? emptyProgress();
    return { ...prev, progress: { ...all, [prev.type]: { ...all[prev.type], ...change } } };
  });

  const patchSelection = (bossName: string, change: Partial<BossSelection>) => update((prev) => ({
    ...prev,
    bosses: { ...prev.bosses, [makeBossKey(prev.type, bossName)]: { ...getSelection(prev.bosses, prev.type, bossName), ...change } },
  }));

  const resetBosses = () => update((prev) => ({
    ...prev,
    bosses: {
      ...prev.bosses,
      ...Object.fromEntries(typeData(prev.type).bosses.map((boss) => [makeBossKey(prev.type, boss.name), UNSELECTED])),
    },
  }));

  // Calculate
  const result = calculate(
    type,
    bosses,
    quests,
    selections,
    questIdx,
    currentTraces,
    genesisPass,
    startDate,
  );

  let tracesCompleted = 0;
  for (let i = 0; i < questIdx; i++) tracesCompleted += quests[i].required;
  tracesCompleted += currentTraces;
  const progressPct = Math.min(100, (tracesCompleted / totalNeeded) * 100);

  return {
    mounted,
    characters,
    selectedCharName,
    handleCharChange,
    type,
    questIdx,
    currentTraces,
    genesisPass,
    startDate,
    selections,
    patch,
    patchProgress,
    patchSelection,
    resetBosses,
    bosses,
    quests,
    totalNeeded,
    result,
    tracesCompleted,
    progressPct,
  };
}
