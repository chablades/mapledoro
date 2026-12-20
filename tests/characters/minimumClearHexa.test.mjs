// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { minimumClearHexa } from "../../src/features/characters/scouter/bossClearFormula.ts";
import { BOSSCUT_DATA } from "../../src/features/characters/scouter/bosscut-data.generated.ts";

const hardBellona = BOSSCUT_DATA.find((e) => e.name === "bellona" && e.difficulty === "Hard");

// Straight-line curve: damage = stat x 10,000, so a damage figure maps straight to a HEXA figure.
const line = { x: [0, 400000], y: [0, 4e9], m: [1e4, 1e4] };
function inputs(hexa) {
  const damage = hexa * 1e4;
  return {
    calculatedHexaDamage300: damage, calculatedHexaDamage380: damage, calculatedDamage380: damage,
    calculatedHexaDamageKaling: damage, ascentConst: 1, ignoreDefConst300: 0.9, ignoreDefConst380: 0.9,
    spline300: line, spline380: line, genePassConst: 1,
  };
}

void test("100% Solo HEXA is the same line for a barely built character and a strong one", () => {
  assert.ok(hardBellona, "Hard Bellona is in the boss data");
  const strong = minimumClearHexa(hardBellona, inputs(120000));
  const weak = minimumClearHexa(hardBellona, inputs(54));
  assert.ok(strong !== null && strong > 100000, `strong character's line is ${strong}`);
  assert.ok(weak !== null && Math.abs(weak - strong) / strong < 1e-6, `weak character's line ${weak} matches ${strong}`);
});

void test("100% Solo HEXA is hidden when no damage reaches the boss", () => {
  assert.ok(hardBellona, "Hard Bellona is in the boss data");
  assert.equal(minimumClearHexa(hardBellona, inputs(0)), null);
});
