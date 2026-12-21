/*
  Draft types and serialization for the equipment setup step.
  Pulled out of EquipmentSetupStep.tsx (a component file) so Fast Refresh can
  preserve component state there — react-doctor's only-export-components rule
  flags non-component exports living in a component file.
*/

import type { CSSProperties } from "react";
import type { StoredCharacterEquipment, StoredEquipmentItem, StoredEquipmentPreset } from "../../model/charactersStore";
import type { SymbolState } from "../../../tools/symbols/useSymbolState";
import type { StoredFlameLine } from "./flameData";
import { theme } from "../../../../components/themes";

export type SlotKey =
  | "ring1" | "ring2" | "ring3" | "ring4" | "skillRing"
  | "face" | "eye" | "earring" | "pendant1" | "pendant2" | "belt" | "pocket"
  | "hat" | "cape" | "top" | "glove" | "bottom" | "shoe" | "shoulder" | "medal"
  | "weapon" | "secondary" | "emblem" | "android" | "heart" | "badge" | "title"
  | "totem1" | "totem2" | "totem3"
  | "pet1" | "pet2" | "pet3" | "petEquip1" | "petEquip2" | "petEquip3";

// Title, totems, pets, pet equips, and symbols are shared across presets; the grid slots swap per preset.
export type SharedSlotKey = "title" | "totem1" | "totem2" | "totem3" | "pet1" | "pet2" | "pet3" | "petEquip1" | "petEquip2" | "petEquip3";

export interface EquipmentItem {
  id: string;
  name: string;
  starForce?: number;
  flame?: StoredFlameLine[];
}

/** An item's logged upgrades, only the fields it has, for copying between item shapes. */
export function itemUpgrades(item: { starForce?: number; flame?: StoredFlameLine[] }): Pick<EquipmentItem, "starForce" | "flame"> {
  return {
    ...(item.starForce !== undefined && { starForce: item.starForce }),
    ...(item.flame !== undefined && { flame: item.flame }),
  };
}

/** Whether an item has any logged enhancement to show in its tooltip. */
export const hasEnhancements = (item: EquipmentItem) => !!item.starForce || !!item.flame?.length;

/** Same item with the same logged upgrades. A Preset 2/3 slot holding the same item as Preset 1
 *  but different upgrades is its own copy, not a mirror of Preset 1's. */
export function sameUpgradedItem(a: EquipmentItem | null | undefined, b: EquipmentItem | null | undefined): boolean {
  if (!sameItem(a, b) || !a || !b) return sameItem(a, b);
  return a.starForce === b.starForce && JSON.stringify(a.flame ?? []) === JSON.stringify(b.flame ?? []);
}

export type SlotMap = Partial<Record<SlotKey, EquipmentItem | null>>;

const SHARED_SLOTS: ReadonlySet<SlotKey> = new Set<SlotKey>(["title", "totem1", "totem2", "totem3", "pet1", "pet2", "pet3", "petEquip1", "petEquip2", "petEquip3"]);
export const isSharedSlot = (slot: SlotKey): slot is SharedSlotKey => SHARED_SLOTS.has(slot);

export function sameItem(a: EquipmentItem | null | undefined, b: EquipmentItem | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.id === b.id && a.name === b.name;
}

export interface EquipmentDraft extends Partial<Record<SharedSlotKey, EquipmentItem | null>> {
  /** Three equipment-grid presets. Presets 1-2 are sparse: a slot key appears only once
   *  explicitly touched in that preset, and untouched slots mirror preset 0 live (see
   *  activeGrid in EquipmentSetupStep.tsx). That matches in-game behavior, where each slot
   *  mirrors independently rather than a whole preset diverging at once. */
  presets?: SlotMap[];
  /** Which preset (0-2) is being edited / is primary. */
  activePreset?: number;
  /** Symbol levels keyed by region name; folded into the calculator's tools.symbols on
   *  finish. String, not number, so it stays blank until touched, matching Oz Rings. The
   *  controller converts to real numbers when building tools.symbols. */
  symbolLevels?: Record<string, string>;
}

/** Minimal item shape both StoredEquipmentItem (id optional) and this file's own
 *  EquipmentItem (id required) satisfy structurally. */
interface EquipmentLikeItem {
  id?: string;
  name: string;
}

/** Minimal shape the Genesis Liberation/Weapon Hand/Ruin Force Shield derivations need
 *  from an equipment object. Satisfied by both a real StoredCharacterEquipment and the
 *  synthesized object equipmentLikeFromDraft below produces, so those derivations can
 *  run against either source with the same functions. */
export interface EquipmentLike {
  activePreset: number;
  presets: { weapon?: EquipmentLikeItem | null; secondary?: EquipmentLikeItem | null }[];
}

/**
 * The active preset's effective weapon/secondary from a live, not-yet-saved Equipment
 * step draft, accounting for presets 1-2 being sparse per-slot overlays on preset 0 (see
 * EquipmentDraft's own comment above). Same per-slot merge as draftPresetToStored in
 * setupCommit.ts. It lets the Stats step's Quick Questions re-derive Genesis
 * Liberation, Weapon Hand and Ruin Force Shield from this session's in-progress Equipment
 * edits rather than only what was persisted before this session. Without it, clearing the
 * weapon or secondary mid-session and going back to Quick Questions would keep showing the
 * stale persisted locked answer until a full Finish-then-reopen round trip.
 */
export function equipmentLikeFromDraft(draft: EquipmentDraft): EquipmentLike {
  const activePreset = draft.activePreset ?? 0;
  const base = draft.presets?.[0] ?? {};
  const overrides = draft.presets?.[activePreset] ?? {};
  return {
    activePreset: 0,
    presets: [{
      weapon: overrides.weapon !== undefined ? overrides.weapon : base.weapon,
      secondary: overrides.secondary !== undefined ? overrides.secondary : base.secondary,
    }],
  };
}

export function toDraftItem(item: StoredEquipmentItem | null): EquipmentItem | null {
  if (!item) return null;
  return { id: item.id ?? "", name: item.name, ...itemUpgrades(item) };
}

/** Converts a stored equipment preset's grid slots into the draft's SlotMap shape. Shared by
 *  the setup step's own backfill below and the profile Gear bookmark's read view. */
export function storedPresetToDraft(preset: StoredEquipmentPreset): SlotMap {
  return {
    ring1: toDraftItem(preset.rings[0]), ring2: toDraftItem(preset.rings[1]),
    ring3: toDraftItem(preset.rings[2]), ring4: toDraftItem(preset.rings[3]),
    skillRing: toDraftItem(preset.skillRing ?? null),
    face: toDraftItem(preset.face), eye: toDraftItem(preset.eye), earring: toDraftItem(preset.earring),
    pendant1: toDraftItem(preset.pendants[0]), pendant2: toDraftItem(preset.pendants[1]),
    belt: toDraftItem(preset.belt), pocket: toDraftItem(preset.pocket),
    hat: toDraftItem(preset.hat), cape: toDraftItem(preset.cape), top: toDraftItem(preset.top),
    glove: toDraftItem(preset.glove), bottom: toDraftItem(preset.bottom), shoe: toDraftItem(preset.shoe),
    shoulder: toDraftItem(preset.shoulder), medal: toDraftItem(preset.medal),
    weapon: toDraftItem(preset.weapon), secondary: toDraftItem(preset.secondary), emblem: toDraftItem(preset.emblem),
    android: toDraftItem(preset.android), heart: toDraftItem(preset.heart), badge: toDraftItem(preset.badge),
  };
}

/** Presets 1-2 are stored dense (every slot resolved, see draftPresetToStored's own
 *  fallback-to-base merge in setupCommit.ts), but the draft/activeGrid
 *  model needs them sparse, where only a slot diverged from preset 0 appears, so untouched
 *  slots keep mirroring preset 0 live. This diffs the stored preset against the stored base
 *  and keeps only the slots that differ. */
function storedPresetOverlayToDraft(preset: StoredEquipmentPreset, base: StoredEquipmentPreset): SlotMap {
  const full = storedPresetToDraft(preset);
  const baseFull = storedPresetToDraft(base);
  const overlay: SlotMap = {};
  for (const key of Object.keys(full) as (keyof SlotMap)[]) {
    if (!sameUpgradedItem(full[key], baseFull[key])) overlay[key] = full[key];
  }
  return overlay;
}

/** Reverse of parseEquipmentStepDraft and applyEquipmentDraftToRoster. Rebuilds this step's
 *  draft shape from a character's already-saved equipment and symbols, so the mount-time
 *  backfill in EquipmentSetupStep.tsx, matching V Matrix, HEXA Matrix and Familiars' own
 *  pattern, can seed an edit session from real data instead of landing blank. Without this,
 *  editing an already-equipped character's gear started blank, and finishing without
 *  re-picking every slot replaced the stored equipment wholesale with whatever partial state
 *  was typed, since applyEquipmentDraftToRoster does a full replace rather than a merge. */
export function storedEquipmentToDraft(
  equipment: StoredCharacterEquipment,
  symbols: Record<string, SymbolState> | undefined,
): EquipmentDraft {
  return {
    presets: [
      storedPresetToDraft(equipment.presets[0]),
      storedPresetOverlayToDraft(equipment.presets[1], equipment.presets[0]),
      storedPresetOverlayToDraft(equipment.presets[2], equipment.presets[0]),
    ],
    activePreset: 0,
    title: toDraftItem(equipment.title),
    totem1: toDraftItem(equipment.totems[0]), totem2: toDraftItem(equipment.totems[1]), totem3: toDraftItem(equipment.totems[2]),
    pet1: toDraftItem(equipment.pets[0]), pet2: toDraftItem(equipment.pets[1]), pet3: toDraftItem(equipment.pets[2]),
    petEquip1: toDraftItem(equipment.petEquips[0]), petEquip2: toDraftItem(equipment.petEquips[1]), petEquip3: toDraftItem(equipment.petEquips[2]),
    ...(symbols ? { symbolLevels: Object.fromEntries(Object.entries(symbols).map(([name, s]) => [name, String(s.level)])) } : {}),
  };
}

// ── Equipment grid layout constants + shared tile/nav styles ────────────────
// Also pulled out of EquipmentSetupStep.tsx for the same only-export-components reason as
// the rest of this file. These are plain data and style values shared with the profile Gear
// bookmark in CharacterProfileOverviewScreen.tsx, not component-local.

export const SLOT_LABELS: Record<SlotKey, string> = {
  ring1: "Ring", ring2: "Ring", ring3: "Ring", ring4: "Ring", skillRing: "Skill Ring",
  face: "Face", eye: "Eye", earring: "Earring",
  pendant1: "Pendant", pendant2: "Pendant",
  belt: "Belt", pocket: "Pocket",
  hat: "Hat", cape: "Cape", top: "Top",
  glove: "Gloves", bottom: "Bottom", shoe: "Shoes",
  shoulder: "Shoulder", medal: "Medal",
  weapon: "Weapon", secondary: "Secondary", emblem: "Emblem",
  android: "Android", heart: "Heart", badge: "Badge", title: "Title",
  totem1: "Totem", totem2: "Totem", totem3: "Totem",
  pet1: "Pet", pet2: "Pet", pet3: "Pet",
  petEquip1: "Pet Equip", petEquip2: "Pet Equip", petEquip3: "Pet Equip",
};

export const SLOT_SIZE = 68;
// Center block spans weapon + secondary + emblem columns
export const CENTER_WIDTH = 3 * SLOT_SIZE + 2 * 4;
export const SYMBOL_TILE_SIZE = 74;
// Labels for the mobile equipment-grid carousel (one section visible at a time)
export const EQUIPMENT_PAGE_LABELS = ["Accessories", "Weapon", "Armor"];

// Equipment grid column layouts (static slot key lists).
export const COL1_SLOTS: SlotKey[] = ["ring1", "ring2", "ring3", "ring4", "belt", "pocket"];
export const COL2_SLOTS: SlotKey[] = ["face", "eye", "earring", "pendant1", "pendant2"];
export const COL6_SLOTS: SlotKey[] = ["hat", "top", "bottom", "shoulder", "android"];
export const COL7_SLOTS: SlotKey[] = ["cape", "glove", "shoe", "medal", "heart", "badge"];
export const CENTER_BOTTOM_SLOTS: SlotKey[] = ["weapon", "secondary", "emblem"];

/** Size and layout of one gear slot. Its border, fill and hover are `.eq-slot-cell`. */
export const slotCellStyle: CSSProperties = {
  width: SLOT_SIZE, height: SLOT_SIZE,
  borderRadius: 8,
  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
  gap: 2, cursor: "pointer",
  overflow: "hidden", padding: "2px 3px", boxSizing: "border-box",
  font: "inherit", textAlign: "inherit",
};

// No display here: globals.css hides the carousel arrows by default and the grid's narrow-width
// container query shows them as flex. An inline display would beat that rule and show them on
// wide screens too.
export const navBtnStyle: CSSProperties = {
  border: `1px solid ${theme.border}`,
  borderRadius: 8,
  background: theme.bg,
  color: theme.text,
  width: 44, height: 48, cursor: "pointer",
};

// ── The skill ring cog on a ring's tile (the setup grid and the profile's read-only one) ──

// On the tooltip wrapper, not the cog: HoverTooltip wraps the cog in its own div, which is
// what has to sit in the tile's corner.
export const cogCornerStyle: CSSProperties = { position: "absolute", right: 4, bottom: 4, zIndex: 1, lineHeight: 0 };

/** Solid once a skill ring is in, an outline while the slot is empty. */
export function cogStyle(filled: boolean, isActive: boolean): CSSProperties {
  return {
    width: 22, height: 22, padding: 0, borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", font: "inherit",
    background: filled ? theme.accent : theme.panel,
    color: filled ? theme.accentOn : theme.accentText,
    border: `1.5px solid ${isActive ? theme.text : theme.accent}`,
  };
}

export const levelSuffix = (level: number | null) => (level ? ` (Lv. ${level})` : "");
export const skillRingLabel = (item: EquipmentItem, level: number | null) => `Skill Ring: ${item.name}${levelSuffix(level)}`;
export const EMPTY_SKILL_RING_LABEL = "Skill Ring: empty (needs Lv. 4+)";
