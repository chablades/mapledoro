"use client";

import { useState, type CSSProperties, type KeyboardEvent } from "react";
import ModalShell from "../../../components/ModalShell";
import { dialogBtnColors, dialogPrimaryBtnColors, type AppTheme } from "../../../components/themes";
import { statusText } from "../../../components/statusColors";
import HoverTooltip from "../../../components/HoverTooltip";
import { ItemIcon } from "../../../components/ResourceImage";
import { PillGroup } from "../../tools/shared-ui";
import { sanitizeDigitsInput, sanitizeDecimalInput, numericKeyDown, decimalKeyDown, clampNumber } from "../../../lib/inputUtils";
import { SkillIcon } from "../../tools/hexa-skills/hexa-ui";
import { findClassById, type HexaClassDef } from "../../tools/hexa-skills/hexa-classes";
import type { LinkSkillId, StoredCharacterRecord } from "../model/charactersStore";
import { CLASS_SKILL_DATA, type ClassSetupOptionsDef } from "../setup/data/classSkillData";
import { LINK_SKILLS } from "../setup/data/linkSkillsData";
import { LinkSkillRow } from "../setup/components/LinkSkillsSetupStep";
import { LINK_SKILL_TO_SCOUTER_KEY } from "./scouterLinkSkills";
import {
  BOOL_BUFFS, BUFF_GROUP_A, BUFF_GROUP_B, buffShownForClass,
  GUILD_BUFFS, GUILD_BUFF_MAX, RENOWN_STATS, RENOWN_SKILL_ID,
  toggleBoolBuff, sanitizeGuildLevel, sanitizeRenownLevel,
  getStatPotionTiers, mainStatsForClass, primaryStatForClass,
  type BuffsDraft, type BoolBuffId, type BoolBuffEntry, type GuildBuffId, type RenownStatId,
} from "../setup/data/buffsData";
import { BuffIconImage, BoolBuffTile, MaxedSymbolTiles, RenownCol } from "../setup/components/BuffsSetupStep";
import { boolTileStyle, pickOneGroupStyle, pickOneLabelStyle, buffIconOverride, buffSecondIconOverride, boolBuffLabel, statPotionTooltip } from "../setup/components/buffTileHelpers";
import { LeveledIconTile } from "../setup/components/LeveledIconTile";
import SectionLabel from "../setup/components/SectionLabel";
import { statInputStyle, inputSuffixStyle, ChecklistCheckbox, ChecklistGroup } from "../setup/components/QuestionControls";
import { IA_LINE_OPTIONS, LEGION_ARTIFACT_FINAL_ATK_LIMIT, WH_RANK_OPTIONS } from "../setup/data/scouterQuestionsData";
import {
  OZ_RING_MAX_LEVEL, OZ_RING_ICON_IDS,
  sanitizeOzRingLevel, getOzWeaponJumpVariant, type OzRingsDraft, type OzRingId,
} from "../setup/data/ozRingData";
import {
  SIMULATOR_HEXA_CORE_MAX, simulatorStatLabels,
  type ScouterSimulatorOverrides, type SimulatorHexaCoreField, type SimulatorInputOverrides,
} from "./scouterApi";
import type { ScouterErrorReason } from "./scouterResult";
import type { ScouterSimulatorApplyResult } from "./useScouterSimulator";
import { useScouterSimulatorDraft, type InfoDraft, type ScouterSimulatorDraft, type SimulatorTab } from "./useScouterSimulatorDraft";
import { hexaCoreFields } from "./hexaSimulatorFields";

// Same copy this codebase already uses for the real result's failure states (ScouterFigure.tsx/
// CharacterProfileOverviewScreen.tsx), kept as a small local copy rather than a shared export,
// matching how those two files each keep their own.
const SIMULATOR_ERROR_TEXT: Record<ScouterErrorReason, string> = {
  bad_response: "Couldn't calculate the Scouter figures for these stats. Try again in a moment.",
  network: "Couldn't load the Scouter data. Check your connection and try again.",
};

const TAB_OPTIONS: { value: SimulatorTab; label: string }[] = [
  { value: "buffs", label: "Buffs" },
  { value: "hexa", label: "HEXA" },
  { value: "ozRings", label: "Oz Rings" },
  { value: "linkSkills", label: "Links" },
  { value: "extras", label: "Extras" },
  { value: "input", label: "Input" },
];

// HEXA core level range: 0-30 for every core except Origin (skillCore1), which floors at 1
// once HEXA-eligible. Matches useHexaSkillsState.ts's own normalizeLevels
// (`origin: Math.max(1, clampLevel(...))` vs every other core's plain 0-30 clampLevel).
const HEXA_CORE_MIN: Partial<Record<SimulatorHexaCoreField, number>> = { skillCore1: 1 };

// Only the link skills MapleScouter's own payload accepts, the same filter the real Link
// Skills setup step uses. See its own comment: LINK_SKILLS grew well beyond this for the
// Legion panel's read-only display, but those extra entries have nowhere to go once saved.
const SIMULATOR_LINK_SKILLS = LINK_SKILLS.filter((s) => s.id in LINK_SKILL_TO_SCOUTER_KEY);

// GMS max character level. Update alongside any future level cap increase. The
// root CLAUDE.md's version-bump checklist doesn't cover this, since it isn't manifest-derived.
const MAX_CHARACTER_LEVEL = 300;

// Arcane Force's cap is a real game/formula constant (bossClearFormula.ts's own
// Math.min(characterArcaneForce, 1750)). Sacred Power has no fixed in-game ceiling (Grandis
// keeps adding symbols), so this reuses Arcane Force's number as a generous practical cap
// with real headroom over the current achievable max.
const ARCANE_AND_SACRED_FORCE_MAX = 1750;

function sectionLabelStyle(theme: AppTheme): CSSProperties {
  return { margin: "0 0 0.5rem", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: theme.muted };
}

// The same divider sectionLabelStyle in StatsSetupStep.tsx uses under Combat Stats and
// Symbols. Only the Input tab mirrors that step closely enough to want it.
function dividedSectionLabelStyle(theme: AppTheme): CSSProperties {
  return { ...sectionLabelStyle(theme), paddingBottom: "0.25rem", borderBottom: `1px solid ${theme.border}` };
}

// Overrides tool-field-label's default sizing for the Level/Arcane Force/Sacred Power row.
// Those 3 fields share a fixed 3-column grid down to mobile widths, where the class's
// default size wraps "Arcane Force" and "Sacred Power" onto 2 lines.
const levelRowLabelStyle: CSSProperties = { margin: "0 0 4px", fontSize: "0.75rem", fontWeight: 800, textTransform: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

// Renders both the full and abbreviated label text and lets a container query (scoped to
// .scouter-sim-level-grid, see the <style> block below) pick which one shows. It reacts to
// the grid column's rendered width rather than a viewport breakpoint, so it abbreviates only
// once the column is too narrow for the full text, not on screen size alone.
function LevelRowLabel({ full, short }: { full: string; short: string }) {
  return (
    <p style={levelRowLabelStyle}>
      <span className="scouter-sim-label-full">{full}</span>
      <span className="scouter-sim-label-short">{short}</span>
    </p>
  );
}

// Same tinted-box shape as StatsSetupStep.tsx's own warningBoxStyle/successBoxStyle, using
// info's blue (#3b82f6) since this is a plain clarification, not a warning or a success state.
const inputNoticeBoxStyle: CSSProperties = {
  background: "rgba(59, 130, 246, 0.08)",
  border: "1px solid rgba(59, 130, 246, 0.35)",
  borderRadius: "10px",
  padding: "0.65rem 0.85rem",
  display: "flex",
  alignItems: "center",
  gap: "0.45rem",
};

// Caps at 8 tiles per row (8 * 52px tiles + 7 * 8px gaps = 472px), matching
// BuffsSetupStep.tsx's own maxWidth: 520 container, which wraps at the same row width. This
// popup is wider at 700px, so without a matching cap here rows would fit more than 8 tiles
// and read as differently shaped from the real setup step.
function tileRowStyle(): CSSProperties {
  return { display: "flex", gap: 8, flexWrap: "wrap", maxWidth: 480 };
}

// ── Buffs tab ────────────────────────────────────────────────────────────────

// Same ordering and filtering as BuffsSetupStep.tsx's own ungroupedBools, with Advanced Stat
// Potion inserted after Sparkling Red Star rather than appended. Maxed Symbols is always shown,
// since the real step's gate on it is about which setup flow is running, which doesn't apply to
// this popup. extremeGreenPotion is always excluded, being a Hurricane-class-only tile and out of
// scope for this condensed tab.
const UNGROUPED_BUFFS = BOOL_BUFFS.filter((b) => !b.group && b.id !== "extremeGreenPotion");
const STAT_POTION_INSERT_IDX = UNGROUPED_BUFFS.findIndex((b) => b.id === "sparklingRedStar") + 1;

function BuffsTab({ theme, draft, onChange, primaryStat, jobName, level }: {
  theme: AppTheme; draft: BuffsDraft; onChange: (next: BuffsDraft) => void; primaryStat: ReturnType<typeof primaryStatForClass>; jobName: string;
  /** The simulation's level, for Maxed Symbols' warning on symbols above it. */
  level: number;
}) {
  const statPotionTier = Number.parseInt(draft.statPotionTier, 10) || 0;
  const statTier10 = getStatPotionTiers(primaryStat)[9];
  const classData = CLASS_SKILL_DATA.find((c) => c.nexonJobName === jobName);
  const requiredStats = classData?.requiredStats ?? [];
  const usesMagicAtt = requiredStats.includes("magicAtt");
  const classMainStats = mainStatsForClass(requiredStats);

  const toggleBool = (id: BoolBuffId) => onChange(toggleBoolBuff(draft, id));
  const setGuild = (id: GuildBuffId, val: string) => onChange({ ...draft, guild: { ...draft.guild, [id]: sanitizeGuildLevel(val) } });
  const setRenown = (id: RenownStatId, val: string) => onChange({ ...draft, renown: { ...draft.renown, [id]: sanitizeRenownLevel(val) } });
  const toggleStatPotion = () => onChange({ ...draft, statPotionTier: statPotionTier > 0 ? "0" : "10" });

  const renderBuffTile = (b: BoolBuffEntry) => (
    <BoolBuffTile
      key={b.id}
      entry={b}
      active={draft.bools[b.id] ?? false}
      onToggle={() => toggleBool(b.id)}
      theme={theme}
      iconOverride={buffIconOverride(b.id, primaryStat, jobName)}
      secondIconOverride={buffSecondIconOverride(b.id, jobName)}
      label={boolBuffLabel(b.id, primaryStat, theme, jobName)}
    />
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
      <div>
        <p style={sectionLabelStyle(theme)}>Guild Buffs</p>
        <div style={tileRowStyle()}>
          {GUILD_BUFFS.map((b) => (
            <LeveledIconTile
              key={b.id}
              icon={<BuffIconImage icon={{ kind: "skill", id: b.skillId }} name={b.name} theme={theme} size={32} />}
              name={b.name}
              level={draft.guild[b.id] ?? ""}
              max={GUILD_BUFF_MAX}
              onLevel={(v) => setGuild(b.id, v)}
              theme={theme}
            />
          ))}
        </div>
      </div>

      <div>
        <p style={sectionLabelStyle(theme)}>Buffs</p>
        <div style={tileRowStyle()}>
          {UNGROUPED_BUFFS.slice(0, STAT_POTION_INSERT_IDX).map(renderBuffTile)}
          <HoverTooltip theme={theme} label={statPotionTooltip(theme, classMainStats.length > 0 ? classMainStats : [primaryStat])}>
            <button type="button" onClick={toggleStatPotion} aria-label="Advanced Stat Potion (Tier X)" aria-pressed={statPotionTier > 0} style={boolTileStyle(statPotionTier > 0, theme)}>
              <div style={{ opacity: statPotionTier > 0 ? 1 : 0.32, filter: statPotionTier > 0 ? "none" : "grayscale(1)", lineHeight: 0 }}>
                <BuffIconImage icon={{ kind: "item", id: statTier10.itemId }} name={statTier10.name} theme={theme} size={32} />
              </div>
            </button>
          </HoverTooltip>
          {UNGROUPED_BUFFS.slice(STAT_POTION_INSERT_IDX).map(renderBuffTile)}
        </div>
      </div>

      {([["A", BUFF_GROUP_A], ["B", BUFF_GROUP_B]] as const).map(([groupId, groupSet]) => (
        // width: fit-content, because pickOneGroupStyle's flex-wrap box otherwise stretches
        // to fill this column's full width regardless of how few tiles it holds, leaving the
        // dashed border trailing past the last tile. A plain flex div with no explicit width
        // is block-level and fills its parent. The real setup step's narrower 520px column
        // mostly hides this; this popup's wider body makes it obvious.
        <div key={groupId} style={{ ...pickOneGroupStyle(theme), width: "fit-content" }}>
          <span style={pickOneLabelStyle(theme)}>pick one</span>
          {/* react-doctor-disable-next-line js-combine-iterations -- BOOL_BUFFS is a small fixed roster, extra pass is negligible per the rule's own FP criteria */}
          {BOOL_BUFFS.filter((b) => groupSet.has(b.id) && buffShownForClass(b, usesMagicAtt)).map(renderBuffTile)}
        </div>
      ))}

      {/* Never for a legacy class, who can't have Sacred Symbols. */}
      {!classData?.isLegacy && (
        <div>
          <p style={sectionLabelStyle(theme)}>Maxed Symbols</p>
          <MaxedSymbolTiles theme={theme} characterLevel={level} selected={draft.symbols} onToggle={(area) => onChange({ ...draft, symbols: { ...draft.symbols, [area]: !draft.symbols[area] } })} />
        </div>
      )}
      <div>
        <p style={sectionLabelStyle(theme)}>Champion&apos;s Renown</p>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ opacity: 1, lineHeight: 0, flexShrink: 0 }}>
            <BuffIconImage icon={{ kind: "skill", id: RENOWN_SKILL_ID }} name="Champion's Renown" theme={theme} size={32} />
          </div>
          <div style={tileRowStyle()}>
            {RENOWN_STATS.map((r) => (
              <RenownCol
                key={r.id}
                shortLabel={r.shortLabel}
                fullLabel={r.label}
                value={draft.renown[r.id] ?? ""}
                onChange={(v) => setRenown(r.id, sanitizeRenownLevel(v))}
                theme={theme}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const hexaSectionBtnStyle: CSSProperties = {
  background: "none", border: "none", font: "inherit",
  fontSize: "0.75rem", fontWeight: 800,
  padding: 0,
  cursor: "pointer",
};

/** Small text-only "Reset" link, same look as HexaSection's own Max All/Clear. Used next to
 *  the Level/Arc. Force/Sac. Power row and next to the tab switcher, where it resets whichever
 *  tab is active, so every group of simulated fields has one way back to real values. */
function ResetLink({ theme, onReset, label = "Reset" }: { theme: AppTheme; onReset: () => void; label?: string }) {
  return (
    <button type="button" onClick={onReset} style={{ ...hexaSectionBtnStyle, color: theme.muted }}>
      {label}
    </button>
  );
}

// ── HEXA tab ─────────────────────────────────────────────────────────────────

function HexaSection({ theme, label, fields, hexaCores, onChange }: {
  theme: AppTheme; label: string; fields: { field: SimulatorHexaCoreField; label: string; name: string; iconId: string; iconUrl?: string }[];
  hexaCores: Record<SimulatorHexaCoreField, number>; onChange: (field: SimulatorHexaCoreField, value: number) => void;
}) {
  return (
    <div>
      <SectionLabel
        theme={theme}
        label={label}
        btnStyle={hexaSectionBtnStyle}
        onMaxAll={() => fields.forEach(({ field }) => onChange(field, SIMULATOR_HEXA_CORE_MAX))}
        onClear={() => fields.forEach(({ field }) => onChange(field, HEXA_CORE_MIN[field] ?? 0))}
      />
      {/* No maxWidth cap here (unlike tileRowStyle, built for Buffs' wider flat tray) -- each
          section only ever holds up to 4 tiles and already sits inside its own 2x2 grid
          column, so it should fill that column's real width instead of wrapping early. */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {fields.map(({ field, name, iconId, iconUrl }) => (
          <LeveledIconTile
            key={field}
            icon={<SkillIcon iconId={iconId} iconUrl={iconUrl} name={name} theme={theme} size={32} />}
            name={name}
            level={String(hexaCores[field])}
            min={HEXA_CORE_MIN[field] ?? 0}
            max={SIMULATOR_HEXA_CORE_MAX}
            onLevel={(v) => onChange(field, Math.max(HEXA_CORE_MIN[field] ?? 0, Math.min(SIMULATOR_HEXA_CORE_MAX, Number.parseInt(v, 10) || 0)))}
            theme={theme}
          />
        ))}
      </div>
    </div>
  );
}

// HEXA has no level requirement on MapleScouter's API side, and a level-250 character still
// gets real HEXA numbers back. But simulating HEXA below the level it unlocks at is a "what if
// I were also higher level" combination rather than a straightforward one, so it requires the
// Level row bumped to 260+ first instead of showing right away.
function HexaLockedMessage({ theme }: { theme: AppTheme }) {
  return (
    <p style={{ margin: 0, fontSize: "0.85rem", color: theme.muted, fontWeight: 700, textAlign: "center", padding: "1.5rem 0" }}>
      HEXA Matrix unlocks at level 260. Set the Level row above to 260 or higher to simulate it.
    </p>
  );
}

function HexaTab({ theme, classDef, hexaCores, onChange }: {
  theme: AppTheme; classDef: HexaClassDef | null; hexaCores: Record<SimulatorHexaCoreField, number>; onChange: (field: SimulatorHexaCoreField, value: number) => void;
}) {
  const all = hexaCoreFields(classDef);
  /* oxlint-disable-next-line lucid/no-repeated-search */ /* react-doctor-disable-next-line js-set-map-lookups -- all is a fixed 13-entry HEXA core list, fields is 1-4 entries; a Set would cost more to build than the plain .includes scan. */
  const byField = (fields: SimulatorHexaCoreField[]) => all.filter((f) => fields.includes(f.field));
  // Same single vertical stack HexaMatrixSetupStep.tsx uses: each section takes the tab's
  // full width and its own tile row wraps naturally, instead of splitting into a 2x2 grid
  // whose fixed columns can't hold a 4-wide row on narrow viewports.
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
      <HexaSection theme={theme} label="Skill Nodes" fields={byField(["skillCore1", "skillCore2", "skillCore3"])} hexaCores={hexaCores} onChange={onChange} />
      <HexaSection theme={theme} label="Mastery" fields={byField(["masteryCore1", "masteryCore2", "masteryCore3", "masteryCore4"])} hexaCores={hexaCores} onChange={onChange} />
      <HexaSection theme={theme} label="Enhancement" fields={byField(["reinCore1", "reinCore2", "reinCore3", "reinCore4"])} hexaCores={hexaCores} onChange={onChange} />
      <HexaSection theme={theme} label="Common" fields={byField(["generalCore2", "generalCore3"])} hexaCores={hexaCores} onChange={onChange} />
    </div>
  );
}

// ── Link Skills tab ──────────────────────────────────────────────────────────

// Same maxLevel-3-vs-higher split the real Links setup step uses: single-level skills fill a
// 2-column grid, the two higher-max skills (Empirical Knowledge, Thief's Cunning) span both
// columns via LinkSkillRow's own fullWidth prop.
const SIMULATOR_SINGLE_LINK_SKILLS = SIMULATOR_LINK_SKILLS.filter((s) => s.maxLevel === 3);
const SIMULATOR_MULTI_LINK_SKILLS = SIMULATOR_LINK_SKILLS.filter((s) => s.maxLevel > 3);

function LinkSkillsTab({ theme, linkSkills, onChange }: {
  theme: AppTheme; linkSkills: Record<LinkSkillId, number>; onChange: (id: LinkSkillId, value: number) => void;
}) {
  const handleUpdate = (id: LinkSkillId, val: string) => onChange(id, Number.parseInt(val, 10) || 0);
  return (
    <div className="scouter-sim-link-skills-root">
      <SectionLabel
        theme={theme}
        label="Link Skills"
        btnStyle={hexaSectionBtnStyle}
        onMaxAll={() => SIMULATOR_LINK_SKILLS.forEach((s) => onChange(s.id, s.maxLevel))}
        onClear={() => SIMULATOR_LINK_SKILLS.forEach((s) => onChange(s.id, 0))}
      />
      <div className="scouter-sim-link-skills-grid" style={{ display: "grid", gap: "0.5rem" }}>
        {SIMULATOR_SINGLE_LINK_SKILLS.map((skill) => (
          <LinkSkillRow key={skill.id} skill={skill} value={String(linkSkills[skill.id])} onUpdate={handleUpdate} theme={theme} />
        ))}
        {SIMULATOR_MULTI_LINK_SKILLS.map((skill) => (
          <LinkSkillRow key={skill.id} skill={skill} value={String(linkSkills[skill.id])} onUpdate={handleUpdate} theme={theme} fullWidth />
        ))}
      </div>
    </div>
  );
}

// ── Oz Rings tab ─────────────────────────────────────────────────────────────

function ozRingRows(weaponJumpLabel: string, weaponJumpIconId: string): { id: OzRingId; label: string; iconId: string }[] {
  return [
    { id: "restraint", label: "Ring of Restraint", iconId: OZ_RING_ICON_IDS.restraint },
    { id: "weaponJump", label: weaponJumpLabel, iconId: weaponJumpIconId },
    { id: "continuous", label: "Continuous Ring", iconId: OZ_RING_ICON_IDS.continuous },
  ];
}

function OzRingsTab({ theme, draft, onChange, weaponJumpLabel, weaponJumpIconId }: {
  theme: AppTheme; draft: OzRingsDraft; onChange: (next: OzRingsDraft) => void; weaponJumpLabel: string; weaponJumpIconId: string;
}) {
  const setLevel = (id: OzRingId, val: string) => onChange({ ...draft, levels: { ...draft.levels, [id]: sanitizeOzRingLevel(id, val) } });
  return (
    <div>
      <p style={sectionLabelStyle(theme)}>Ring Levels</p>
      <div style={tileRowStyle()}>
        {ozRingRows(weaponJumpLabel, weaponJumpIconId).map(({ id, label, iconId }) => (
          <LeveledIconTile
            key={id}
            icon={<ItemIcon id={iconId} size={32} alt={label} />}
            name={label}
            level={draft.levels[id] ?? ""}
            max={OZ_RING_MAX_LEVEL[id]}
            onLevel={(v) => setLevel(id, v)}
            theme={theme}
          />
        ))}
      </div>
    </div>
  );
}

// ── Input tab ────────────────────────────────────────────────────────────────

// The same 3-box row shape TripleStatRow in StatsSetupStep.tsx uses for a stat's Base, percent
// and percent-not-applied trio, matching the in-game Character Info Basic Stats section.
const tripleInputGridStyle: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.35rem" };

/** Real per-field caps and whether MapleScouter's own simulator accepts a decimal for it,
 *  matching maplescouter.com's own Input panel. Every field here is a delta added on top of
 *  the character's current stats, so all of them accept a negative value (clamped to -max),
 *  the same as maplescouter.com. See the `signed` spread below. */
const INPUT_FIELD_CAPS: Record<keyof SimulatorInputOverrides, { max: number; decimal: boolean }> = {
  mainStat: { max: 3000, decimal: false },
  mainStatPer: { max: 400, decimal: false },
  mainStatAbs: { max: 40000, decimal: false },
  mainStat9Level: { max: 40, decimal: false },
  subStat: { max: 3000, decimal: false },
  subStatPer: { max: 400, decimal: false },
  subStatAbs: { max: 40000, decimal: false },
  subStat9Level: { max: 40, decimal: false },
  ssubStat: { max: 3000, decimal: false },
  ssubStatPer: { max: 400, decimal: false },
  ssubStatAbs: { max: 40000, decimal: false },
  ssubStat9Level: { max: 40, decimal: false },
  allStatPer: { max: 400, decimal: false },
  criRate: { max: 100, decimal: false },
  buffDuration: { max: 150, decimal: false },
  coolTimeReduce: { max: 7, decimal: false },
  atk: { max: 1500, decimal: false },
  atkPer: { max: 120, decimal: false },
  bossDmg: { max: 400, decimal: true },
  criDmg: { max: 70, decimal: true },
  ignoreGuard: { max: 99, decimal: true },
  resetCoolDown: { max: 27.5, decimal: true },
};

const INPUT_FIELD_LIMITS = Object.fromEntries(
  Object.entries(INPUT_FIELD_CAPS).map(([key, cap]) => [key, { ...cap, signed: true }]),
) as Record<keyof SimulatorInputOverrides, InputLimit>;

const FINAL_DMG_LIMIT: InputLimit = { max: 75, decimal: true, signed: true };

/** A field's numeric bounds for LimitedNumberInput. An omitted max means no cap, and min
 *  defaults to 0 (Level can't go below 1). `signed` fields, meaning the whole Input tab,
 *  whose values are deltas added on top of current stats, accept a leading "-" and clamp to
 *  [-max, max]. That matches maplescouter.com, where -10 Final Damage is simulatable. */
interface InputLimit { max?: number; min?: number; decimal: boolean; signed?: boolean }

/** Lower bound: an explicit `min`, else -max for a signed field, else 0. */
function limitMin(limit: InputLimit): number {
  if (limit.min !== undefined) return limit.min;
  return limit.signed === true && limit.max !== undefined ? -limit.max : 0;
}

/** Sanitizes and clamps a raw text-input value to the field's cap, same logic as
 *  StatsSetupStep.tsx's own clampIgnoreDefense/clampIgnoreElementalResist. It reformats down
 *  to the max only once the typed number exceeds it, never mid-decimal-typing, so "27." stays
 *  "27." rather than being stripped to "27". That keeps the displayed box from being typed
 *  past its cap, which ToolNumberInput's commit-time clamp allows. A signed field keeps a
 *  leading "-", since its values are deltas that can go negative. */
function sanitizeLimitedInput(raw: string, limit: InputLimit): string {
  const sign = limit.signed === true && raw.trimStart().startsWith("-") ? "-" : "";
  const body = sign ? raw.replace("-", "") : raw;
  const cleaned = limit.decimal ? sanitizeDecimalInput(body) : sanitizeDigitsInput(body);
  if (cleaned === "" || cleaned.endsWith(".")) return sign + cleaned;
  const n = Number(sign + cleaned);
  if (limit.max !== undefined && n > limit.max) return String(limit.max);
  if (n < limitMin(limit)) return String(limitMin(limit));
  return sign + cleaned;
}

/** Draft-while-focused text input, shared by the Input tab's own fields and the Level/Arcane
 *  Force/Sacred Power row. It keeps raw keystrokes visible, so a trailing "." isn't stomped
 *  mid-type, while committing a clamped number on every change. Same division of labor as
 *  ToolNumberInput's own draft/commit split. Sets the focus outline color inline, following
 *  StatsSetupStep.tsx's pattern, rather than relying on :focus-visible, which lights up only
 *  for keyboard focus in most browsers and leaves a mouse click into the box unhighlighted. */
function LimitedNumberInput({ theme, value, limit, onChange, style, ariaLabel }: {
  theme: AppTheme; value: number; limit: InputLimit; onChange: (v: number) => void;
  style: CSSProperties; ariaLabel: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  // An emptied field commits as 0, this popup's "no override" value, rather than keeping the
  // last real number. Clearing the box and clicking away should leave it empty, not snap back
  // to whatever was typed before. "-", "." and "-." are half-typed states carrying no number
  // yet, so they count as "no override" too.
  const commit = (raw: string) => {
    const sanitized = sanitizeLimitedInput(raw, limit);
    if (sanitized === "" || sanitized === "." || sanitized === "-" || sanitized === "-.") {
      onChange(0);
      return;
    }
    onChange(clampNumber(Number(sanitized), limit.max ?? Infinity, limitMin(limit)));
  };
  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Allow a leading "-" on signed fields; the shared handlers block it outright.
    if (limit.signed === true && e.key === "-" && e.currentTarget.selectionStart === 0
      && !e.currentTarget.value.startsWith("-")) return;
    (limit.decimal ? decimalKeyDown : numericKeyDown)(e);
  };
  return (
    <input
      type="text" inputMode={limit.decimal ? "decimal" : "numeric"} aria-label={ariaLabel}
      value={draft ?? (value === 0 ? "" : String(value))} placeholder="0" style={style}
      onKeyDown={keyDown}
      onFocus={(e) => { e.currentTarget.style.outlineColor = theme.accent; e.currentTarget.select(); }}
      onChange={(e) => {
        const sanitized = sanitizeLimitedInput(e.target.value, limit);
        setDraft(sanitized);
        commit(sanitized);
      }}
      onBlur={(e) => {
        e.currentTarget.style.outlineColor = "transparent";
        setDraft(null);
        commit(e.target.value);
      }}
    />
  );
}

function TripleInputBox({ label, sublabel, value, limit, onChange, inputStyle, theme }: {
  theme: AppTheme; inputStyle: CSSProperties; label: string; sublabel: string; value: number;
  limit: InputLimit; onChange: (v: number) => void;
}) {
  return (
    <div>
      <LimitedNumberInput theme={theme} value={value} limit={limit} onChange={onChange} ariaLabel={label} style={{ ...inputStyle, width: "100%" }} />
      <p style={{ margin: 0, marginTop: "0.15rem", fontSize: "0.75rem", color: theme.muted, fontWeight: 700, textAlign: "center" }}>{sublabel}</p>
    </div>
  );
}

type StatFamilyInputKey = keyof SimulatorInputOverrides;

function TripleInputRow({ theme, inputStyle, label, baseKey, percentKey, absKey, per9Key, base, percent, abs, per9Levels, onChange }: {
  theme: AppTheme; inputStyle: CSSProperties; label: string;
  baseKey: StatFamilyInputKey; percentKey: StatFamilyInputKey;
  absKey: StatFamilyInputKey; per9Key: StatFamilyInputKey;
  base: number; percent: number; abs: number; per9Levels: number;
  onChange: (field: "base" | "percent" | "abs" | "per9Levels", v: number) => void;
}) {
  return (
    <div>
      <p style={{ margin: 0, marginBottom: "0.25rem", fontSize: "0.82rem", fontWeight: 800, color: theme.text }}>{label}</p>
      <div style={{ ...tripleInputGridStyle, gridTemplateColumns: "repeat(4, 1fr)" }}>
        <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${label} base value`} sublabel="Base Value" value={base} limit={INPUT_FIELD_LIMITS[baseKey]} onChange={(v) => onChange("base", v)} />
        <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${label} percent value`} sublabel="% Value" value={percent} limit={INPUT_FIELD_LIMITS[percentKey]} onChange={(v) => onChange("percent", v)} />
        <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${label} percent not applied`} sublabel="% Not Applied" value={abs} limit={INPUT_FIELD_LIMITS[absKey]} onChange={(v) => onChange("abs", v)} />
        <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${label} per 9 levels`} sublabel="Per 9 Levels" value={per9Levels} limit={INPUT_FIELD_LIMITS[per9Key]} onChange={(v) => onChange("per9Levels", v)} />
      </div>
    </div>
  );
}

// Same compact row shape StatsSetupStep.tsx's own CombatStatCell uses: ellipsis-truncated
// label on the left, fixed-width input on the right, optional % suffix badge. Not Field's
// label-above-input stacking, which reads much taller than the real setup step.
function InputGroupField({ theme, inputStyle, label, value, limit, onChange, suffix = "%" }: {
  theme: AppTheme; inputStyle: CSSProperties; label: string; value: number;
  limit: InputLimit; onChange: (v: number) => void; suffix?: string | null;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.4rem", minWidth: 0 }}>
      <span style={{ fontSize: "0.78rem", color: theme.muted, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{label}</span>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <LimitedNumberInput
          theme={theme} value={value} limit={limit} onChange={onChange} ariaLabel={label}
          style={suffix ? { ...inputStyle, width: "4.6rem", paddingRight: "1.15rem" } : { ...inputStyle, width: "4.6rem" }}
        />
        {suffix && <span style={inputSuffixStyle(theme)}>{suffix}</span>}
      </div>
    </div>
  );
}

const COMBAT_LEFT_FIELDS: { key: StatFamilyInputKey; label: string; suffix?: string | null }[] = [
  { key: "ignoreGuard", label: "Ignore DEF" },
  { key: "coolTimeReduce", label: "Cooldown Reduction", suffix: "s" },
  { key: "resetCoolDown", label: "Cooldown Not Applied" },
];

const COMBAT_RIGHT_FIELDS: { key: StatFamilyInputKey; label: string; suffix?: string | null }[] = [
  { key: "bossDmg", label: "Damage/Boss" },
  { key: "criRate", label: "Critical Rate" },
  { key: "criDmg", label: "Critical Damage" },
  { key: "buffDuration", label: "Buff Duration" },
];

function InputTab({ theme, finalDmgPercent, onFinalDmgChange, input, onInputChange, statLabels, usesMagicWeapon }: {
  theme: AppTheme; finalDmgPercent: number; onFinalDmgChange: (v: number) => void;
  input: Record<keyof SimulatorInputOverrides, number>; onInputChange: (key: keyof SimulatorInputOverrides, value: number) => void;
  statLabels: ReturnType<typeof simulatorStatLabels>;
  usesMagicWeapon: boolean;
}) {
  const inputStyle = statInputStyle(theme);
  const field = (key: StatFamilyInputKey, label: string, suffix: string | null = "%") => (
    <InputGroupField key={key} theme={theme} inputStyle={inputStyle} label={label} value={input[key]} limit={INPUT_FIELD_LIMITS[key]} onChange={(v) => onInputChange(key, v)} suffix={suffix} />
  );
  const tripleField = (
    label: string,
    baseKey: StatFamilyInputKey, percentKey: StatFamilyInputKey,
    absKey: StatFamilyInputKey, per9Key: StatFamilyInputKey,
  ) => {
    const keyFor = { base: baseKey, percent: percentKey, abs: absKey, per9Levels: per9Key } as const;
    return (
      <TripleInputRow
        key={baseKey}
        theme={theme} inputStyle={inputStyle} label={label}
        baseKey={baseKey} percentKey={percentKey} absKey={absKey} per9Key={per9Key}
        base={input[baseKey]} percent={input[percentKey]} abs={input[absKey]} per9Levels={input[per9Key]}
        onChange={(field2, v) => onInputChange(keyFor[field2], v)}
      />
    );
  };
  const atkLabel = usesMagicWeapon ? "Magic ATT" : "ATT";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
      <div style={inputNoticeBoxStyle}>
        <span style={{ fontSize: "0.75rem", color: statusText(theme, "info"), flexShrink: 0, lineHeight: 1 }}>★</span>
        <p style={{ margin: 0, fontSize: "0.82rem", color: statusText(theme, "info"), fontWeight: 700 }}>
          Values here are added on top of your current stats, not set directly.
        </p>
      </div>
      <div>
        <p style={dividedSectionLabelStyle(theme)}>Basic Stats</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {statLabels.main && tripleField(statLabels.main.label, "mainStat", "mainStatPer", "mainStatAbs", "mainStat9Level")}
          {statLabels.sub && tripleField(statLabels.sub.label, "subStat", "subStatPer", "subStatAbs", "subStat9Level")}
          {statLabels.ssub && tripleField(statLabels.ssub.label, "ssubStat", "ssubStatPer", "ssubStatAbs", "ssubStat9Level")}
          <div>
            <p style={{ margin: 0, marginBottom: "0.25rem", fontSize: "0.82rem", fontWeight: 800, color: theme.text }}>{atkLabel}</p>
            <div style={tripleInputGridStyle}>
              <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${atkLabel} base value`} sublabel="Base Value" value={input.atk} limit={INPUT_FIELD_LIMITS.atk} onChange={(v) => onInputChange("atk", v)} />
              <TripleInputBox theme={theme} inputStyle={inputStyle} label={`${atkLabel} percent value`} sublabel="% Value" value={input.atkPer} limit={INPUT_FIELD_LIMITS.atkPer} onChange={(v) => onInputChange("atkPer", v)} />
            </div>
          </div>
        </div>
      </div>

      <div>
        <p style={dividedSectionLabelStyle(theme)}>Combat Stats</p>
        <div style={{ display: "flex", minWidth: 0, gap: "1.1rem" }}>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            {COMBAT_LEFT_FIELDS.map(({ key, label, suffix }) => field(key, label, suffix === undefined ? "%" : suffix))}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <InputGroupField theme={theme} inputStyle={inputStyle} label="Final Damage" value={finalDmgPercent} limit={FINAL_DMG_LIMIT} onChange={onFinalDmgChange} />
            {COMBAT_RIGHT_FIELDS.map(({ key, label, suffix }) => field(key, label, suffix === undefined ? "%" : suffix))}
          </div>
        </div>
      </div>

      <div>
        <p style={dividedSectionLabelStyle(theme)}>Other</p>
        {/* Same two-column shape as Combat Stats so "All Stat" lines up with that section's
            left column instead of spanning the whole width. */}
        <div style={{ display: "flex", minWidth: 0, gap: "1.1rem" }}>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            {field("allStatPer", "All Stat")}
          </div>
          <div style={{ flex: 1, minWidth: 0 }} />
        </div>
      </div>
    </div>
  );
}

// ── Info tab ─────────────────────────────────────────────────────────────────

// Genesis Liberation is a real API field (special.genesis), unlike Level. Gated on the
// Simulated level, same "what if I were also higher level" reasoning as the HEXA tab's
// 260 gate. Below 255 there is no liberation to have.
const GENESIS_LIBERATION_LEVEL = 255;

const FINAL_ATTACK_LIMIT: InputLimit = { max: LEGION_ARTIFACT_FINAL_ATK_LIMIT, decimal: false };

// Flat radio value <-> {soulType, soulLevel}, same encoding SetupOptionsSection uses. The
// simulator seeds soulLevel to a real 1/2 always, so "none" just ignores it.
function soulRadioValue(soulType: InfoDraft["soulType"], soulLevel: 1 | 2): string {
  return soulType === "none" ? "none" : `${soulType}_${soulLevel}`;
}
function soulFromRadioValue(val: string | null): { soulType: InfoDraft["soulType"]; soulLevel: 1 | 2 } {
  if (val === "mugong_1") return { soulType: "mugong", soulLevel: 1 };
  if (val === "mugong_2") return { soulType: "mugong", soulLevel: 2 };
  if (val === "ephenia_1") return { soulType: "ephenia", soulLevel: 1 };
  if (val === "ephenia_2") return { soulType: "ephenia", soulLevel: 2 };
  return { soulType: "none", soulLevel: 1 };
}

const MU_GONG_SOUL_OPTIONS = [
  { value: "mugong_1", label: "Mu Gong Soul Lv 1" },
  { value: "mugong_2", label: "Mu Gong Soul Lv 2" },
  { value: "none", label: "Neither", standalone: true },
];
const EPHENIA_SOUL_OPTIONS = [
  { value: "ephenia_1", label: "Ephenia Lv 1" },
  { value: "ephenia_2", label: "Ephenia Lv 2" },
  ...MU_GONG_SOUL_OPTIONS,
];

const WEAPON_HAND_OPTIONS = [
  { value: "1h", label: "One-Handed" },
  { value: "2h", label: "Two-Handed" },
];

function InfoTab({ theme, info, onChange, simulatedLevel, showWeaponHand, showRuinForceShield, showEpheniaSoul }: {
  theme: AppTheme;
  info: InfoDraft;
  onChange: <K extends keyof InfoDraft>(key: K, value: InfoDraft[K]) => void;
  simulatedLevel: number;
  showWeaponHand: boolean;
  showRuinForceShield: boolean;
  showEpheniaSoul: boolean;
}) {
  const setSoul = (val: string | null) => {
    const { soulType, soulLevel } = soulFromRadioValue(val);
    onChange("soulType", soulType);
    if (soulType !== "none") onChange("soulLevel", soulLevel);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
      <div>
        <p style={dividedSectionLabelStyle(theme)}>Character Info</p>
        {simulatedLevel >= GENESIS_LIBERATION_LEVEL && (
          <ChecklistCheckbox
            label="Genesis Liberation complete"
            checked={info.isLiberated}
            onToggle={(v) => onChange("isLiberated", v)}
            theme={theme}
          />
        )}
        {showRuinForceShield && (
          <ChecklistCheckbox
            label="Ruin Force Shield equipped"
            checked={info.hasRuinForceShield}
            onToggle={(v) => onChange("hasRuinForceShield", v)}
            theme={theme}
          />
        )}
        {showWeaponHand && (
          <ChecklistGroup
            question="Weapon type"
            options={WEAPON_HAND_OPTIONS}
            value={info.weaponHand}
            onToggle={(v) => onChange("weaponHand", (v as "1h" | "2h") ?? info.weaponHand)}
            theme={theme}
          />
        )}
        <ChecklistGroup
          question={showEpheniaSoul ? "Mu Gong or Ephenia Soul on your weapon" : "Mu Gong Soul on your weapon"}
          options={showEpheniaSoul ? EPHENIA_SOUL_OPTIONS : MU_GONG_SOUL_OPTIONS}
          value={soulRadioValue(info.soulType, info.soulLevel)}
          onToggle={setSoul}
          theme={theme}
        />
        <ChecklistGroup
          question="Inner Ability line"
          options={IA_LINE_OPTIONS}
          value={info.innerAbilityLine}
          onToggle={(v) => onChange("innerAbilityLine", (v as InfoDraft["innerAbilityLine"]) ?? "neither")}
          theme={theme}
        />
      </div>

      <div>
        <p style={dividedSectionLabelStyle(theme)}>Account</p>
        <ChecklistCheckbox
          label="Legion Artifact: +1 target on multi-target skills"
          checked={info.artifactExtraTarget}
          onToggle={(v) => onChange("artifactExtraTarget", v)}
          theme={theme}
        />
        {/* Label-above-a-narrow-box, same shape as the real Quick Questions step's
            LegionFinalAttackField -- just without its "?" tooltip, which renders dead
            inside a modal (its portal-to-body popup lands behind the dialog). */}
        <div style={{ marginTop: "0.6rem", marginBottom: "0.9rem" }}>
          <p style={{ margin: "0 0 0.4rem", fontSize: "0.88rem", fontWeight: 800, color: theme.muted }}>
            Final Attack Skill Damage
          </p>
          <div style={{ position: "relative", width: "5rem" }}>
            <LimitedNumberInput
              theme={theme}
              value={info.artifactFinalAttackDmg}
              limit={FINAL_ATTACK_LIMIT}
              onChange={(v) => onChange("artifactFinalAttackDmg", v)}
              ariaLabel="Final Attack Skill Damage"
              style={{ ...statInputStyle(theme), width: "100%", paddingRight: "1.15rem" }}
            />
            <span style={inputSuffixStyle(theme)}>%</span>
          </div>
        </div>
        <ChecklistGroup
          question="Wild Hunter Legion"
          options={WH_RANK_OPTIONS}
          value={info.wildHunterRank}
          onToggle={(v) => onChange("wildHunterRank", (v as InfoDraft["wildHunterRank"]) ?? "none")}
          theme={theme}
        />
      </div>
    </div>
  );
}

/** Which tab's content to render, extracted from the main dialog so its own 4-way branch
 *  (plus the HEXA tab's own locked-or-not choice) doesn't add to the dialog function's
 *  control-flow complexity alongside everything else it already coordinates. */
function TabContent({
  theme, draft, character, hexaClassDef, primaryStat, statLabels, ozClassInfo, usesMagicWeapon, setupOptionsDef,
}: {
  theme: AppTheme;
  draft: ScouterSimulatorDraft;
  character: StoredCharacterRecord;
  hexaClassDef: HexaClassDef | null;
  primaryStat: ReturnType<typeof primaryStatForClass>;
  statLabels: ReturnType<typeof simulatorStatLabels>;
  ozClassInfo: ReturnType<typeof getOzWeaponJumpVariant>;
  usesMagicWeapon: boolean;
  setupOptionsDef: ClassSetupOptionsDef | undefined;
}) {
  switch (draft.tab) {
    case "buffs":
      return <BuffsTab theme={theme} draft={draft.buffsDraft} onChange={draft.setBuffsDraft} primaryStat={primaryStat} jobName={character.jobName} level={draft.level} />;
    case "hexa":
      return draft.level < 260
        ? <HexaLockedMessage theme={theme} />
        : <HexaTab theme={theme} classDef={hexaClassDef} hexaCores={draft.hexaCores} onChange={draft.setHexaCore} />;
    case "ozRings":
      return (
        <OzRingsTab
          theme={theme}
          draft={draft.ozRingsDraft}
          onChange={draft.setOzRingsDraft}
          weaponJumpLabel={ozClassInfo.label}
          weaponJumpIconId={ozClassInfo.iconId}
        />
      );
    case "linkSkills":
      return <LinkSkillsTab theme={theme} linkSkills={draft.linkSkills} onChange={draft.setLinkSkill} />;
    case "extras":
      return (
        <InfoTab
          theme={theme}
          info={draft.info}
          onChange={draft.setInfoField}
          simulatedLevel={draft.level}
          showWeaponHand={setupOptionsDef?.weaponType === true}
          showRuinForceShield={setupOptionsDef?.ruinForceShield === true}
          showEpheniaSoul={setupOptionsDef?.epheniaSoul === true}
        />
      );
    case "input":
      return (
        <InputTab
          theme={theme}
          finalDmgPercent={draft.finalDmgPercent}
          onFinalDmgChange={draft.setFinalDmgPercent}
          input={draft.input}
          onInputChange={draft.setInputField}
          statLabels={statLabels}
          usesMagicWeapon={usesMagicWeapon}
        />
      );
  }
}

// ── Main dialog ──────────────────────────────────────────────────────────────

export default function ScouterSimulatorDialog({
  theme,
  character,
  applying,
  previousOverrides,
  onApply,
  onReset,
  onClose,
}: {
  theme: AppTheme;
  character: StoredCharacterRecord;
  applying: boolean;
  /** The last-applied simulation's overrides, if one is currently active. Reopening the
   *  popup shows what was typed in, not the character's real values again. */
  previousOverrides: ScouterSimulatorOverrides | null;
  onApply: (overrides: ScouterSimulatorOverrides) => Promise<ScouterSimulatorApplyResult>;
  /** Clears an active simulation back to the real Scouter result. Called instead of onApply
   *  when a simulation is active and every field has been put back to its real value. An
   *  onApply call in that state would be a no-op request, while closing the popup would leave
   *  the previous simulated result showing instead of reverting to real. */
  onReset: () => void;
  onClose: () => void;
}) {
  const classData = CLASS_SKILL_DATA.find((c) => c.nexonJobName === character.jobName);
  const primaryStat = primaryStatForClass(classData?.requiredStats ?? []);
  const statLabels = simulatorStatLabels(classData?.id ?? "", classData?.requiredStats ?? []);
  const ozClassInfo = getOzWeaponJumpVariant(classData?.requiredStats ?? []);
  // Legacy classes never get HEXA regardless of level, same as flows.ts's own gating. Level
  // alone isn't a hard block here the way it is in the real setup flow. See
  // HexaLockedMessage's own comment for why.
  const hexaLegacyBlocked = Boolean(classData?.isLegacy);
  const hexaClassDef = classData && !hexaLegacyBlocked ? findClassById(classData.id) : null;
  // Whether the class's attack stat is Magic ATT (used for the Input tab's ATT delta label).
  const required = classData?.requiredStats ?? [];
  const usesMagicWeapon = required.includes("magicAtt") && !required.includes("attackPower");
  const inputStyle = statInputStyle(theme);

  const draft = useScouterSimulatorDraft(character, hexaClassDef, previousOverrides);
  const [error, setError] = useState<{ reason: ScouterErrorReason; detail?: string } | null>(null);

  const RESET_BY_TAB: Record<SimulatorTab, () => void> = {
    buffs: draft.resetBuffs, hexa: draft.resetHexa, ozRings: draft.resetOzRings, linkSkills: draft.resetLinkSkills, extras: draft.resetInfo, input: draft.resetInput,
  };

  const handleApply = () => {
    // Nothing to simulate: every field is still at its real starting value, so a request would
    // return the same result the real Scouter figure already shows. If a simulation is active,
    // clear it back to real instead of closing, since closing alone would leave the previous
    // simulated result on screen. Otherwise there's nothing to revert, so close as if it had
    // succeeded rather than round-tripping the API for a known no-op.
    if (!draft.hasChanges) {
      if (previousOverrides) onReset();
      onClose();
      return;
    }
    setError(null);
    void onApply(draft.buildOverrides()).then((result) => {
      if (result.status === "error") setError({ reason: result.reason, detail: result.detail });
      // "unsupported"/"ok" both close the popup from the caller's side (ok = success per the
      // plan; unsupported shouldn't happen here since ScouterSimulatorDialog is only ever
      // opened for a class the real Scouter figure already confirmed is supported).
    });
  };

  return (
    <ModalShell
      theme={theme}
      className="scouter-simulator-dialog"
      ariaLabel="Scouter Simulator"
      onClose={onClose}
      style={{ width: "min(700px, 100%)", height: "min(760px, 85vh)", overflow: "hidden", display: "flex", flexDirection: "column" }}
    >
      {/* Mobile: the subtitle only matters the first time this dialog opens, and the level
          row/tab switcher's padding is generous enough on desktop to eat most of a phone
          viewport's height before any real tab content shows -- shrink both there. */}
      <style>{`
        .scouter-sim-level-grid { container-type: inline-size; }
        .scouter-sim-label-short { display: none; }
        @container (max-width: 340px) {
          .scouter-sim-label-full { display: none; }
          .scouter-sim-label-short { display: inline; }
        }
        @media (max-width: 480px) {
          .scouter-simulator-dialog .scouter-sim-subtitle { display: none; }
          .scouter-simulator-dialog .scouter-sim-header { padding: 0.7rem 0.85rem 0.55rem; }
          .scouter-simulator-dialog .scouter-sim-level-row { padding: 0.5rem 0.85rem; gap: 0.45rem; }
        }
        /* The dialog itself is a fixed-width modal narrower than the viewport, so a viewport
           @media query never crosses on a real phone -- needs its own container query, same
           fix the real Links setup step's .link-skills-grid already uses (container-type on
           the wrapping root, not the grid itself, matching that file's own structure). */
        .scouter-sim-link-skills-root { container-type: inline-size; }
        .scouter-sim-link-skills-grid { grid-template-columns: 1fr 1fr; }
        @container (max-width: 480px) {
          .scouter-sim-link-skills-grid { grid-template-columns: 1fr; }
        }
      `}</style>
      <div className="scouter-sim-header" style={{ padding: "1rem 1.1rem 0.75rem", borderBottom: `1px solid ${theme.border}` }}>
        <span className="panel-header-title" style={{ color: theme.text, fontSize: "1.05rem" }}>
          Scouter Simulation
        </span>
        <div className="scouter-sim-subtitle" style={{ fontSize: "0.78rem", color: theme.muted, fontWeight: 600, marginTop: 4 }}>
          Fill out what you want to simulate, then Apply to see it on the Scouter bookmark.
        </div>
      </div>

      {/* Level/Arcane Force/Sacred Power sit here, alongside the tab switcher -- NOT inside
          the scrollable per-tab body, so they read as one always-visible control row rather
          than appearing to repeat under every tab. Typing the boss's own requirement here
          already closes that gap, so there's no separate "close this gap" toggle. */}
      <div className="scouter-sim-level-row" style={{ padding: "0.7rem 1.1rem", borderBottom: `1px solid ${theme.border}`, display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <div className="scouter-sim-level-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, flex: 1 }}>
            <div style={{ minWidth: 0 }}>
              <LevelRowLabel full="Level" short="Level" />
              <LimitedNumberInput theme={theme} value={draft.level} limit={{ min: 1, max: MAX_CHARACTER_LEVEL, decimal: false }} onChange={draft.setLevel} ariaLabel="Simulated level" style={{ ...inputStyle, width: "100%" }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <LevelRowLabel full="Arcane Force" short="Arc. Force" />
              <LimitedNumberInput theme={theme} value={draft.arcaneForce} limit={{ max: ARCANE_AND_SACRED_FORCE_MAX, decimal: false }} onChange={draft.setArcaneForce} ariaLabel="Simulated Arcane Force" style={{ ...inputStyle, width: "100%" }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <LevelRowLabel full="Sacred Power" short="Sac. Power" />
              <LimitedNumberInput theme={theme} value={draft.authenticForce} limit={{ max: ARCANE_AND_SACRED_FORCE_MAX, decimal: false }} onChange={draft.setAuthenticForce} ariaLabel="Simulated Sacred Power" style={{ ...inputStyle, width: "100%" }} />
            </div>
          </div>
          <ResetLink theme={theme} onReset={draft.resetLevelRow} />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <PillGroup theme={theme} options={hexaLegacyBlocked ? TAB_OPTIONS.filter((o) => o.value !== "hexa") : TAB_OPTIONS} value={draft.tab} onChange={draft.setTab} wrap />
          <ResetLink theme={theme} onReset={RESET_BY_TAB[draft.tab]} label="Reset Tab" />
        </div>
      </div>

      <div style={{ padding: "0.85rem 1.1rem", overflowY: "auto", flex: 1, minHeight: 0 }}>
        <TabContent
          theme={theme} draft={draft} character={character} hexaClassDef={hexaClassDef}
          primaryStat={primaryStat} statLabels={statLabels} ozClassInfo={ozClassInfo}
          usesMagicWeapon={usesMagicWeapon} setupOptionsDef={classData?.setupOptionsDef}
        />
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.55rem", padding: "0.8rem 1.1rem", borderTop: `1px solid ${theme.border}` }}>
        {error && (
          <p style={{ margin: 0, marginRight: "auto", fontSize: "0.8rem", fontWeight: 700, color: statusText(theme, "danger") }}>
            {SIMULATOR_ERROR_TEXT[error.reason]}
            {error.detail && <><br />{error.detail}</>}
          </p>
        )}
        <button type="button" onClick={onClose} className="tool-btn tool-dialog-btn" style={dialogBtnColors(theme)}>
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={applying}
          className="tool-btn tool-dialog-btn"
          style={{ ...dialogPrimaryBtnColors(theme), opacity: applying ? 0.6 : 1, cursor: applying ? "default" : "pointer" }}
        >
          {applying ? "Applying…" : "Apply"}
        </button>
      </div>
    </ModalShell>
  );
}
