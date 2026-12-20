# Characters

- Characters are uniquely identified by `characterName` (lowercased as store key)
- **`characterID` (number) is NOT unique** — never use as React key or option value
- Read characters fresh each render (not cached in `useState`) so new additions appear immediately

## Roster, navigation and setup flows

- **The store is the only copy of the roster.** Components read it with `useCharactersStore()` (`model/useCharactersStore.ts`), which re-renders on every change, this tab's or another's. Every change goes through `model/rosterActions.ts` or `updateCharactersStore`, which read the store as it is on disk, change it and save in one step. Never hold the roster in state and write it back, and never mutate a store you read.
- **The address decides the screen.** `/characters/directory` reads its query string (`tabs/characterRoute.ts`): none is the directory (or the first-time choice with no characters), `action=` is add, search or import, `character=` is a profile, and `character=` with `flow=` is a setup flow. Moving between screens is a `router.push`; there are no screen flags to keep in step. `tabs/CharacterSetupFlow.tsx` resolves the screen from the address and the store.
- **A character that is not saved yet lives in its setup draft** (`model/setupDraftStorage.ts`) from Confirm until its first Finish. That is the only time a draft exists.
- **A setup flow's steps** are held by `tabs/useSetupWizard.ts`, with one typed draft per step (`SetupStepDrafts` in `setup/types.ts`). A saved character's flow always opens on drafts built from its saved data (`buildSeededStepDrafts`), so finishing without touching a step saves back what was there. `tabs/setupCommit.ts` turns finished drafts into saved data in one pass for every flow: `commitSetupFlow` applies each step the flow owns (`STEP_SAVERS`) and leaves the rest of the record alone. A new step needs one entry there, not a branch per flow.
- **Screens enter with CSS animations** keyed by a React `key`. Nothing waits on a timer before changing screen, so there is no "transitioning" state to guard clicks against.

## Adding a new class

When Nexon ships a new class, characters of that class appear in rankings **immediately on patch day** — if it's not registered here, class detection breaks (no buff guide, no branch filtering, blank class data). Get the exact `jobName` from the live ranking API (`/api/maplestory/ranking/v1/no-auth/na/overall?...&character_name=<ign>`) — it can differ from the display name (e.g. Cannoneer, jobName `"Cannon Master"`). Double-check against a real character, some classes have a distinct legacy jobName too (a pre-revamp string still returned by dormant, never-renamed characters), which is easy to mix up with the live one: Cannoneer's live jobName is `"Cannon Master"`, while `"Cannoneer"` is actually the legacy one. Then:

1. **`setup/data/classSkillData.ts`** — add a `CLASS_SKILL_DATA` entry (`id`, `nexonJobName`, `requiredStats`, optional `fixedGender`/`displayName`/`warnings`/`buffSkills`). This is the keystone: `nexonJobMapping.ts` (`resolveClassId`, display name, gender/marriage overrides) and `classBranch.ts` lookups are all **derived** from it, so this one entry wires up most of the app.
2. **`setup/data/classBranch.ts`** — map `id` → equip branch(es) + per-type weapon/secondary id-prefix tables (verify branch in-game, not from sites — they're sometimes wrong).
3. **`setup/data/buffsData.ts`** — if the class has a unique Echo of Hero / Exclusive Spell icon, add its `jobName` to `HERO_ECHO_SKILL_MAP` (and `heroEchoName` if the in-game name differs).
4. **`tools/hexa-skills/hexa-classes.ts`** — add hexa skill/node data (mastery node count, etc.), the class to `CLASS_ID_TO_NAME`, and its 3rd Common Node to `COMMON3_BY_BRANCH` (the `hexa-skill` 4000xxxx id that's new in that patch; confirm in-game, since the manifest doesn't say which class owns it).
5. **Regenerated data** — run the manifest generators (`scripts/CLAUDE.md`); `gen-equipment.mjs` picks up the class's weapon and secondary. Skill Guesser is Juno's game: tell him rather than editing its data.
6. **Character slot cap** — Nexon generally adds +1 to the max characters per world with each new class. Bump both `MAX_CHARACTERS_PER_WORLD` (`model/constants.ts`) and `IP_REQUESTS_PER_DAY_LIMIT`'s fallback (`src/app/api/characters/lookup/route.ts`) together, confirming the new number in-game first.
7. **Mastery%/Final Damage baseline** (`scripts/gen-stat-baselines.mjs`, feeding `setup/data/masteryData.ts`/`finalDamageData.ts`) — a new class needs its Weapon Mastery% and Final Damage% baseline established: find its always-on skills in `manifests/v<version>/skill-formulas.json` (the reliable signal is whether the skill's own tooltip contains a "Passive Effect(s)" marker — not the manifest's `alwaysOn`/`flaggedForReview` flags alone, both have known false-negative gaps), pin each skill's id + expected value into `FINAL_DAMAGE_RECIPES`/`MASTERY_SKILL_RECIPES`, add the class's inherent base Mastery% to `MASTERY_BASE_PERCENT`, then run the script and confirm the output against a real character's unbuffed level-30 in-game reading before trusting it — the generator only checks its own arithmetic, not whether a skill was really always-on.
   - **Mastery's inherent base defaults to 20%** per strategywiki's own Formulas page ("beginners equivalent will have a mastery of 20%") — a reasonable starting assumption for a new class, but real classes vary (Bishop/Arch Mage/Blaze Wizard/Battle Mage/Lynn/Kanna/Sia Astelle: 25%; most archers/gunners/pirates: 15%) and Grandis Library's own numbers have had real transcription errors before. Verify in-game rather than assuming 20% is right.
   - **Mastery is capped at 99% game-wide** (`MASTERY_CAP` in the generator) — if base + skill% would exceed that, the real in-game reading is 99, not the raw sum (this is how Hayato's 20+80=100 became a documented 99, not a class-specific quirk).
   - **Combat Orders only raises 4th-job passives** (`job4: false` on 1st-3rd job recipe entries). A reading with Combat Orders on should match the generator's tier 1, not tier 0.
   - **Damage Range** comes from the same generator: add the class to `WEAPON_MULTIPLIER` (the in-game Character Info's "Current Applied Weapon Constant") and, for a magician, to `MAGIC_ATT_CLASSES`.
8. **`share/qrCodec.ts`** — append the jobName to the end of `CLASSES`. Append only: each class's index is baked into every shared card, so inserting or reordering makes old cards decode as the wrong class.
9. **`setup/data/linkSkillsData.ts`** — add the class's link skill to `LINK_SKILLS` (a new skill also needs its id in `LinkSkillId`, `model/charactersStore.ts`) and map the jobName in `CLASS_TO_SKILL`.
10. **`src/lib/classPortraits.ts`** — the class art, from Nexon's own CDN (`g.nexonstatic.com`, the 395x400 image on the class's page).
11. **Scouter** — `scouter/scouterClassNames.ts` maps the class to MapleScouter's Korean name (it must match their `myClass` exactly), and the local engine needs a `measured-classes.json` entry plus a `scouter-class-data.ts` row in the Stat Optimizer (`tools/stat-optimizer`). Both are measured from MapleScouter's results in a browser tab: see `scripts/CLAUDE.md`'s "Scouter engine: after a patch". Lethe is the worked example. Until then, the class shows no Scouter results; nothing breaks.

Not ours: the character guide entry (`src/app/guides/character-guides/classData.ts`) is Cha's. Erda Link only covers the SHINE classes.

## Class revamps

A substantial kit rework on an *existing* class isn't covered by the new-class checklist above, but can just as easily go stale:
- **Manifest version first** — confirm `scripts/manifest-version.mjs` names the current version (the `gen-*` generators read their manifest from it). A stale version reads the old manifest with no error or warning — it just silently evaluates against pre-revamp data, so a "looks clean" regen proves nothing until this is confirmed.
- **Mastery%/Final Damage baseline** (`scripts/gen-stat-baselines.mjs`) — a revamp can rename/renumber the skill ids pinned in `FINAL_DAMAGE_RECIPES`/`MASTERY_SKILL_RECIPES`; the generator throws a build-time error naming the class/skill/id if a pinned formula no longer evaluates to its last-known value, which is the concrete signal to re-derive that class's ids against a real post-revamp character. Don't assume the old numbers still hold. If the manifest tags more than one skill "Mastery" for the class, only the single highest-tier one is real — stacking Mastery-type skills don't add in MapleStory, the higher tier supersedes the lower rather than stacking with it (same reason every recipe in this file is one skill per class, never a sum).
- **V Matrix** (`scripts/gen-vmatrix.mjs`, hardcoded per-class node exclusions in `EXCLUDED_NODE_IDS`) — a revamp can swap *which* manifest-listed job nodes are the real ones (same candidate id set, different 4 actually in-game) rather than renumbering them outright. The 4-job/6-boost guard only catches a count mismatch, not a same-count swap — re-derive the real job node ids from a post-revamp character rather than trusting a passing guard alone.
- **`tools/hexa-skills/hexa-classes.ts`** — a HEXA mastery/enhancement node's id can stay the same across a revamp while the skill(s) it represents change entirely (an enhancement node enhances whichever job skill currently occupies that slot; a mastery composite node shows whichever skills the manifest currently pairs at that id). Check display names against the current manifest even when the ids look untouched — a matching id doesn't mean matching content.
- **V Matrix node icons** — a node's haku-hosted icon can go stale even after its id/name/data are all correctly updated in code: the node id is a fixed slot, and a revamp can change what art belongs there, but the WZ dump feeding haku needs a fresh capture for that same id to pick it up. Icons are a pure source-asset lookup (`resourceImageUrl("v-matrix", id, ...)`, no per-id override anywhere in code) — a wrong icon post-revamp needs a re-dump + haku replacement (same fix as any other wrong-icon case), not an app-side change.
- **`buffsData.ts`** (`HERO_ECHO_SKILL_MAP`) — if the class's Echo of Hero/Exclusive Spell skill changes.

## Level / legacy gating

Several features are unavailable below a level threshold, or for legacy (pre-revamp, no 5th job)
classes. `flows.ts`'s `isStepSkippedForLevel` is the source of truth for which *setup steps* get
skipped — but **profile bookmarks render independently of the step registry and must re-check
eligibility themselves**, since nothing wires a bookmark's render path to the step registry's
skip logic. Check this table before adding or reworking a bookmark:

| Feature | Unlocks at | Legacy classes | Setup source | Bookmark check |
|---|---|---|---|---|
| Hyper Stat | Lv 140 | n/a | `isHyperStatEligible` (`statsStepDraft.ts`) | Stats bookmark's sub-view switcher |
| Arcane Symbols/Force | Lv 200 | excluded | `isArcaneEligible` (`statsStepDraft.ts`) | `SymbolLevelsDisplay`/`SymbolAreaGroup` (per-area `locked`, blanket legacy message) |
| V Matrix | Lv 200 | excluded | `isStepSkippedForLevel` (`flows.ts`) | `VMatrixBookmark`'s `resolveVMatrixNotice` |
| Genesis Liberation | Lv 255 | n/a | `GENESIS_LIBERATION_LEVEL` (`statsStepDraft.ts`) | — |
| Sacred Symbols/Power | Lv 260 | excluded | `isSacredEligible` (`statsStepDraft.ts`) | `SymbolLevelsDisplay`/`SymbolAreaGroup` |
| HEXA Matrix | Lv 260 | excluded | `isStepSkippedForLevel` (`flows.ts`) | `HexaMatrixBookmark`'s `resolveHexaNotice` |

Symbol **levels** (Full Setup's Symbols page, Maxed Symbols in Buffs and the Scouter Simulator) are
the exception to the level column: they're never hidden by level, only by legacy class. An area
above the saved level shows with a warning (`setup/data/symbolUnlock.ts`), because the saved
level comes from Nexon's daily update and can be a day behind a character who just leveled in. The
profile locks an area only while it's both above the level and empty. The Arcane/Sacred
**Power** fields in Stats still follow the table.

Legacy-class exclusion for V Matrix/HEXA is `isLegacyClass(jobName)` (reads `ClassSkillData.isLegacy`
in `classSkillData.ts`) — the same field `flows.ts` gates on. Use this directly for any legacy-class
check rather than re-deriving it from other `ClassSkillData` fields.
