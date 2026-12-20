/*
  Daily puzzle selection for the BGM Guesser game.

  Puzzles come from two obfuscated payloads written by
  scripts/generate-bgm-guesser-data.mjs: puzzle-history.generated.ts holds every
  day already served and puzzle-data.generated.ts the days after them. The active puzzle advances
  at 00:00:00 UTC; puzzle #1 ran on BGM_GUESSER_EPOCH day.
*/

import { decodePuzzlePayload, makePuzzleClock, puzzleForDay } from "../dailyGame";
import { BGM_GUESSER_ANSWER_DATA, BGM_GUESSER_PUZZLE_DATA } from "./puzzle-data.generated";
import { BGM_GUESSER_PUZZLE_HISTORY } from "./puzzle-history.generated";

interface BgmGuesserPuzzle {
  /** Manifest group, e.g. "Bgm53". Track names aren't unique without it. */
  group: string;
  track: string;
  /** Real track title from maplebgm-db, revealed with the answer. */
  title: string;
  /** The area or boss the track plays for -- the thing being guessed. */
  answer: string;
}

interface BgmGuesserAnswer {
  name: string;
  /** ui-mark icon id (see markIconUrl). */
  mark: string;
  isBoss: boolean;
}

export const MAX_GUESSES = 3;

/** Puzzle numbering and rollover; the argument is the UTC day of puzzle #1. */
export const PUZZLE_CLOCK = makePuzzleClock(Date.UTC(2026, 7, 4));
const XOR_KEY = "mapledoro-bgm-guesser";

type PuzzleRow = [string, string, string, string];

function decode(payload: string): BgmGuesserPuzzle[] {
  return decodePuzzlePayload<PuzzleRow>(payload, XOR_KEY).map(([group, track, title, answer]) => ({ group, track, title, answer }));
}

let cache: { history: BgmGuesserPuzzle[]; current: BgmGuesserPuzzle[] } | null = null;

export const BGM_GUESSER_ANSWERS: BgmGuesserAnswer[] = BGM_GUESSER_ANSWER_DATA.map(
  ([name, mark, isBoss]) => ({ name, mark, isBoss: isBoss === 1 }),
);

const answersByName = new Map(BGM_GUESSER_ANSWERS.map((a) => [a.name, a]));

export function findBgmGuesserAnswer(name: string): BgmGuesserAnswer | undefined {
  return answersByName.get(name);
}

export function getPuzzle(puzzleNumber: number): BgmGuesserPuzzle {
  cache ??= { history: decode(BGM_GUESSER_PUZZLE_HISTORY), current: decode(BGM_GUESSER_PUZZLE_DATA) };
  return puzzleForDay(cache.history, cache.current, puzzleNumber);
}
