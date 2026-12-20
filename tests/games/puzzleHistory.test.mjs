// Run with: npm test
// A day that has been served must stay the same puzzle: results are stored per puzzle number.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { puzzleForDay } from "../../src/features/games/dailyGame.ts";
import * as mapledle from "../../src/features/games/skill-guesser/puzzles.ts";
import * as bgm from "../../src/features/games/bgm-guesser/puzzles.ts";

const fingerprint = (game, days) =>
  createHash("sha256").update(JSON.stringify(Array.from({ length: days }, (_, i) => game.getPuzzle(i + 1)))).digest("hex").slice(0, 16);

void test("served days come from history, later days from the current list, which repeats", () => {
  const history = ["a", "b"];
  const current = ["c", "d", "e"];
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((day) => puzzleForDay(history, current, day)), ["a", "b", "c", "d", "e", "c", "d"]);
});

// The days served before history was frozen (2026-12-20). If one of these fails, a generator
// rebuilt days it should only have appended to. The one legitimate reason to update a value is
// a rename declared in that generator.
void test("Mapledle's first 193 days are the puzzles that were served", () => {
  assert.equal(fingerprint(mapledle, 193), "f5c62212f4bb179a");
});

void test("BGM Guesser's first 139 days are the puzzles that were served", () => {
  assert.equal(fingerprint(bgm, 139), "eee09d63e9bda735");
});

void test("every BGM Guesser answer, served or coming, is in the picker", () => {
  for (let day = 1; day <= 600; day++) {
    const { answer } = bgm.getPuzzle(day);
    assert.ok(bgm.findBgmGuesserAnswer(answer), `day ${day}: ${answer}`);
  }
});
