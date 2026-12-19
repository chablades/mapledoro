// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createStoredCharacterRecord } from "../../src/features/characters/model/charactersStore.ts";
import { decodeCharacterQr, encodeCharacterQr } from "../../src/features/characters/share/qrCodec.ts";

// The decoder fetches item names from public/data; read them from disk instead.
const load = async (path) => JSON.parse(await readFile(new URL(`../../public${path}`, import.meta.url), "utf8"));

const LEVELS = { origin: 30, ascent: 12, mastery: [1, 2, 3, 4], enhancement: [5, 6, 7, 8], common: [9, 10, 11] };

function character(levels) {
  const record = createStoredCharacterRecord({
    character: {
      characterID: 1, characterName: "QrTest", worldID: 1, level: 280, exp: 0, jobName: "Hero",
      characterImgURL: "", isSearchTarget: false, startRank: 0, overallRank: 0, overallGap: 0, legionRank: 0,
      legionGap: 0, legionLevel: 0, raidPower: 0, tierID: 0, score: 0, fetchedAt: 0, expiresAt: 0,
    },
  });
  record.tools = { hexaSkills: { className: "Hero", levels } };
  return record;
}

void test("a card's QR carries the 3rd skill node", async () => {
  const { data } = encodeCharacterQr(character({ ...LEVELS, skill3: 7 }), {});
  const decoded = await decodeCharacterQr(data, load);
  assert.deepEqual(decoded?.record.tools.hexaSkills.levels, { ...LEVELS, skill3: 7 });
});

// Made by the version 1 codec (before the 3rd skill node) from character(LEVELS). A card
// shared before v273 must keep decoding, with no 3rd node level.
const V1_CARD = "E80E5PUQJ-60*R6000000000000Y710000000000001*8V30000000282G*H+ZR6YD3+MT90000000000000000";

void test("a version 1 card still decodes, without a 3rd skill node", async () => {
  const decoded = await decodeCharacterQr(V1_CARD, load);
  assert.deepEqual(decoded?.record.tools.hexaSkills.levels, LEVELS);
});
