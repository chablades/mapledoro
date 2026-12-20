// Run with: npm test
// Finishing a setup flow saves the steps that flow owns, and nothing else.
import { test } from "node:test";
import assert from "node:assert/strict";

const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => { memory.delete(key); },
    key: (i) => [...memory.keys()][i] ?? null,
    get length() { return memory.size; },
  },
  addEventListener() {},
  removeEventListener() {},
};

const { createStoredCharacterRecord, readCharactersStore, writeCharactersStore, EMPTY_CHARACTERS_STORE } = await import("../../src/features/characters/model/charactersStore.ts");
const { upsertCharacter } = await import("../../src/features/characters/model/rosterActions.ts");
const { commitSetupFlow, buildSeededStepDrafts } = await import("../../src/features/characters/tabs/setupCommit.ts");

const lookup = {
  characterID: 1, characterName: "Tester", worldID: 45, level: 280, exp: 0, jobName: "Hero",
  characterImgURL: "", isSearchTarget: false, startRank: 0, overallRank: 0, overallGap: 0, legionRank: 0,
  legionGap: 0, legionLevel: 0, raidPower: 0, tierID: 0, score: 0, fetchedAt: 0, expiresAt: 0,
};
const saved = () => readCharactersStore().charactersById.tester;

function saveCharacter() {
  memory.clear();
  writeCharactersStore(EMPTY_CHARACTERS_STORE);
  const record = createStoredCharacterRecord({ character: lookup, gender: "male" });
  record.equipment.activePreset = 2;
  record.stats.hyperStat = { activePreset: 1, presets: [{ str: 10 }, {}, {}] };
  record.vMatrix = { levels: { "Rope Lift": 1 } };
  record.tools = { hexaSkills: { className: "Hero", levels: { origin: 5 }, desiredLevels: { origin: 30 } }, liberation: { kept: true } };
  record.scouter = { buffs: { heroEcho: true }, ozRings: { levels: { restraint: 4 } } };
  record.overviewLayout = ["gear"];
  upsertCharacter(record);
  return saved();
}

void test("a single-step flow saves its own step and ignores drafts left over from other flows", () => {
  const character = saveCharacter();
  commitSetupFlow(character, "gender_flow", { gender: "female", v_matrix: { "Rope Lift": "30" }, oz_rings: { levels: {} } });
  assert.equal(saved().gender, "female");
  assert.deepEqual(saved().vMatrix, { levels: { "Rope Lift": 1 } });
  assert.deepEqual(saved().scouter.ozRings, { levels: { restraint: 4 } });
});

void test("redoing Full Setup on the saved values keeps everything it does not ask about", () => {
  const character = saveCharacter();
  commitSetupFlow(character, "full_setup", buildSeededStepDrafts(character.jobName, character));
  const after = saved();
  assert.equal(after.equipment.activePreset, 2, "the equipped preset is the profile's to change");
  assert.equal(after.stats.hyperStat.activePreset, 1);
  assert.deepEqual(after.stats.hyperStat.presets[0], { str: 10 });
  assert.deepEqual(after.tools.liberation, { kept: true });
  assert.deepEqual(after.tools.hexaSkills.desiredLevels, { origin: 30 }, "the HEXA Skills tool's own fields survive");
  assert.deepEqual(after.overviewLayout, ["gear"]);
  assert.equal(after.scouter.buffs.heroEcho, true, "Buffs was never opened, so it is left alone");
  assert.equal(after.meta.addedAt, character.meta.addedAt);
});

void test("a Scouter step that was cleared saves as cleared", () => {
  const character = saveCharacter();
  commitSetupFlow(character, "oz_rings_flow", { oz_rings: { levels: {} } });
  assert.equal(saved().scouter.ozRings, undefined);
});

void test("only a first-save flow creates a character", () => {
  memory.clear();
  writeCharactersStore(EMPTY_CHARACTERS_STORE);
  commitSetupFlow(lookup, "stats_flow", {});
  assert.equal(saved(), undefined);
  commitSetupFlow(lookup, "quick_setup", { gender: "female", marriage: { married: true, partnerName: "Partner" } });
  assert.equal(saved().gender, "female");
  assert.deepEqual(saved().marriage, { isMarried: true, partnerName: "Partner" });
});
