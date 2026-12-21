"use client";

// The gear tiles the profile shows read-only, and the parts they share with the setup grid's
// editable ones. Kept apart from EquipmentSetupStep so a profile does not load the whole step.

import type { CSSProperties } from "react";
import { theme } from "../../../../components/themes";
import HoverTooltip from "../../../../components/HoverTooltip";
import type { SymbolArea } from "../../../tools/symbols/symbol-data";
import type { StoredCharacterRecord } from "../../model/charactersStore";
import { equippedOzLevel, type OzRingLevels } from "../data/specialRingData";
import {
  hasEnhancements, SLOT_LABELS, SLOT_SIZE, SYMBOL_TILE_SIZE, slotCellStyle,
  cogCornerStyle, cogStyle, levelSuffix, EMPTY_SKILL_RING_LABEL,
  type SlotKey, type EquipmentItem,
} from "../data/equipmentStepDraft";
import EquipItemIcon from "./EquipItemIcon";
import ItemTooltip from "./ItemTooltip";
// For .eq-slot-cell, the slot box both forms of the tile use.
import "./EquipmentSetupStep.css";

export function CogIcon() {
  return (
    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

// An Oz Ring's level from the Oz Rings step, bottom-left of its tile (the cog takes the right).
// Text until the game's own level badge art is dumped.
const levelBadgeStyle: CSSProperties = {
  position: "absolute", left: 4, bottom: 4, zIndex: 1, padding: "0 4px", borderRadius: 4, pointerEvents: "none",
  fontSize: "0.75rem", fontWeight: 800, lineHeight: "16px", color: theme.text, background: theme.panel,
  border: `1px solid ${theme.border}`,
};

export function LevelBadge({ level }: { level: number; }) {
  return <span style={levelBadgeStyle}>Lv. {level}</span>;
}

/** What a read-only cog shows on hover: the skill ring worn with this ring. */
function SkillRingTooltip({ item, level }: { item: EquipmentItem; level: number | null; }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <EquipItemIcon id={item.id} name={item.name} size={28} />
      <span>
        <span style={{ display: "block", fontSize: "0.75rem", color: theme.muted, fontWeight: 700 }}>{SLOT_LABELS.skillRing}</span>
        {item.name}{levelSuffix(level)}
      </span>
    </span>
  );
}

/** Read-only counterpart to SlotCell for the profile Gear bookmark. Same icon/empty-label
 *  box and sizing (slotCellStyle/SLOT_SIZE), but no button semantics, hover-swap, or picker
 *  portal, since nothing here is clickable. */
export function ReadOnlySlotTile({ slotKey, item, skillRing, ozLevels, character }: {
  slotKey: SlotKey;
  item: EquipmentItem | null | undefined;
  /** The wearer, so a flamed item's tooltip can show its flame score. */
  character?: StoredCharacterRecord;
  /** Set on the ring that unlocks the skill ring slot: the skill ring worn with it, or null when
   *  that slot is empty (an outlined cog, so it reads as not set up yet). */
  skillRing?: EquipmentItem | null;
  /** The Oz Rings step's levels, shown on an equipped Oz Ring. */
  ozLevels?: OzRingLevels;
}) {
  const level = equippedOzLevel(item?.id, ozLevels);
  const box = (
    <div className="eq-slot-cell" data-slot-key={slotKey} style={{ ...slotCellStyle, cursor: "default", width: SLOT_SIZE, flexShrink: 0 }}>
      {item ? (
        <EquipItemIcon id={item.id} name={item.name} size={48} revealed={slotKey === "android"} />
      ) : (
        <span style={{ fontSize: "0.75rem", color: theme.muted, fontWeight: 700, lineHeight: 1.2, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden" }}>
          {SLOT_LABELS[slotKey]}
        </span>
      )}
    </div>
  );
  const tile = item ? <HoverTooltip label={hasEnhancements(item) ? <ItemTooltip slot={slotKey} item={item} character={character} /> : item.name}>{box}</HoverTooltip> : box;
  if (skillRing === undefined && !level) return tile;
  // The cog sits beside the ring's own tooltip rather than inside it, so hovering the cog shows
  // only the skill ring, not both.
  return (
    <div style={{ position: "relative", width: SLOT_SIZE, flexShrink: 0 }}>
      {tile}
      {level && <LevelBadge level={level} />}
      {skillRing !== undefined && (
        <HoverTooltip
          label={skillRing ? <SkillRingTooltip item={skillRing} level={equippedOzLevel(skillRing.id, ozLevels)} /> : EMPTY_SKILL_RING_LABEL}
          style={cogCornerStyle}
        >
          <span style={{ ...cogStyle(!!skillRing, false), cursor: "default" }}><CogIcon /></span>
        </HoverTooltip>
      )}
    </div>
  );
}

// Read-only counterpart: no accent highlight, since there's nothing being "selected" on a
// display-only tile. Placed-vs-unplaced reads from the icon's own opacity/grayscale. Locked
// gets a dashed border on top of that (mirroring iaLineChipStyle's dashed-when-unset
// convention) so it reads as a different kind of empty than "unlocked but 0".
const readOnlySymbolTileStyle = (locked?: boolean): CSSProperties => ({
  width: SYMBOL_TILE_SIZE, flexShrink: 0,
  border: locked ? `1px dashed ${theme.border}` : `1px solid ${theme.border}`,
  borderRadius: 8,
  background: theme.bg,
  display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
  padding: "8px 9px", boxSizing: "border-box",
});

/** Read-only counterpart to SymbolLevelTile for the profile Gear bookmark. Same icon tile,
 *  but the level renders as plain text instead of an input. Three visually distinct states:
 *  placed (leveled, full color), unlocked but unleveled (lightly dimmed, normal solid
 *  border, meaning available and empty), and `locked` (the character hasn't reached this
 *  area's required level, so it renders heavily dimmed and grayscale with a dashed border
 *  and the unlock level in place of an always-0 level). */
function symbolTileIconOpacity(locked: boolean | undefined, placed: boolean): number {
  if (locked) return 0.3;
  return placed ? 1 : 0.6;
}

// `loadImage=false` renders an empty box at the same size instead of the real icon. The
// profile Gear bookmark uses it to defer a not-yet-visited sub-view's images (see
// EquipmentBookmark's visitedViews). Layout is unaffected, since the box size doesn't
// depend on its content.
export function ReadOnlySymbolTile({ area, level, locked, loadImage = true }: {
  area: SymbolArea;
  level: number;
  locked?: boolean;
  loadImage?: boolean;
}) {
  const placed = !locked && level >= 1;
  const label = locked ? `Lv. ${area.requiredLevel}+` : `Lv. ${level}`;
  const iconOpacity = symbolTileIconOpacity(locked, placed);
  return (
    <HoverTooltip label={area.name}>
      <div style={readOnlySymbolTileStyle(locked)}>
        <div style={{ opacity: iconOpacity, filter: locked ? "grayscale(1)" : "none", lineHeight: 0 }}>
          {loadImage ? <EquipItemIcon id={area.itemId} name={area.name} size={32} /> : <div style={{ width: 32, height: 32 }} />}
        </div>
        <span style={{ fontFamily: "inherit", fontWeight: 700, fontSize: "0.8rem", color: placed ? theme.text : theme.muted }}>{label}</span>
      </div>
    </HoverTooltip>
  );
}
