/*
  Daily puzzle selection for the Skill Guesser game.

  Puzzles come from two obfuscated payloads written by
  scripts/generate-skill-guesser-data.mjs: puzzle-history.generated.ts holds every
  day already served and puzzle-data.generated.ts the days after them. The active puzzle advances
  at 00:00:00 UTC; puzzle #1 ran on SKILL_GUESSER_EPOCH day.
*/

import { decodePuzzlePayload, makePuzzleClock, puzzleForDay } from "../dailyGame";
import { SKILL_GUESSER_PUZZLE_DATA } from "./puzzle-data.generated";
import { SKILL_GUESSER_PUZZLE_HISTORY } from "./puzzle-history.generated";

export type PuzzleResource = "skill" | "hexa-skill" | "erda-skill";

export interface SkillGuesserPuzzle {
  resource: PuzzleResource;
  skillId: string;
  skillName: string;
  className: string;
}

export const MAX_GUESSES = 5;

/** Puzzle numbering and rollover; the argument is the UTC day of puzzle #1. */
export const PUZZLE_CLOCK = makePuzzleClock(Date.UTC(2026, 5, 11));
const XOR_KEY = "mapledoro-skill-guesser";

// Payload resourceType codes, matching the generator script.
const RESOURCES: PuzzleResource[] = ["skill", "hexa-skill", "erda-skill"];

type PuzzleRow = [number, string, string, string];

function decode(payload: string): SkillGuesserPuzzle[] {
  return decodePuzzlePayload<PuzzleRow>(payload, XOR_KEY).map(([type, skillId, skillName, className]) => ({
    resource: RESOURCES[type] ?? "skill",
    skillId,
    skillName,
    className,
  }));
}

let cache: { history: SkillGuesserPuzzle[]; current: SkillGuesserPuzzle[] } | null = null;

function puzzles() {
  cache ??= { history: decode(SKILL_GUESSER_PUZZLE_HISTORY), current: decode(SKILL_GUESSER_PUZZLE_DATA) };
  return cache;
}

export function getPuzzle(puzzleNumber: number): SkillGuesserPuzzle {
  const { history, current } = puzzles();
  return puzzleForDay(history, current, puzzleNumber);
}

/**
 * Sorted, de-duplicated skill names across every puzzle, served or coming. This is the
 * only list of skill names in the client, so hard mode's skill picker draws
 * from it (mirroring how the class picker draws from SKILL_GUESSER_CLASSES).
 */
let skillNameCache: string[] | null = null;
export function allSkillNames(): string[] {
  if (!skillNameCache) {
    skillNameCache = [...new Set([...puzzles().history, ...puzzles().current].map((p) => p.skillName))].sort((a, b) =>
      a.localeCompare(b),
    );
  }
  return skillNameCache;
}
