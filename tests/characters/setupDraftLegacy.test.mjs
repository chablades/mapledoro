// Setup drafts saved before step data was typed held every step as a string. Loading one must
// convert it, so a half-finished setup survives the upgrade.
import test from "node:test";
import assert from "node:assert/strict";

const stored = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: (key) => stored.delete(key),
    key: (index) => [...stored.keys()][index] ?? null,
    get length() { return stored.size; },
  },
};

const { readSetupDraftByKey } = await import("../../src/features/characters/model/setupDraftStorage.ts");
const { SETUP_DRAFT_STORAGE_PREFIX } = await import("../../src/features/characters/model/constants.ts");

void test("string step drafts from older saves convert to typed drafts", () => {
  stored.set(`${SETUP_DRAFT_STORAGE_PREFIX}niru`, JSON.stringify({
    version: 1,
    characterKey: "niru",
    query: "Niru",
    confirmedCharacter: { characterName: "Niru" },
    activeFlowId: "full_setup",
    setupStepTestByStep: {
      gender: "female",
      marriage: "yes|Bob",
      maplescouter_import: "{\"raw\":1}",
      stats: "{\"str\":{\"base\":\"5\"}}",
      oz_rings: "",
      buffs: "not json",
      v_matrix: "{\"A\":\"3\"}",
      equipment: { presets: [] },
    },
  }));

  assert.deepEqual(readSetupDraftByKey("niru").setupStepTestByStep, {
    gender: "female",
    marriage: { married: true, partnerName: "Bob" },
    // The pasted export is text in both formats.
    maplescouter_import: "{\"raw\":1}",
    stats: { str: { base: "5" } },
    v_matrix: { A: "3" },
    // Already typed: passes through.
    equipment: { presets: [] },
  });
});
