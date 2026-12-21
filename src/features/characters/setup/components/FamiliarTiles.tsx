"use client";

// The familiar cards and badges the profile shows read-only, and the badge image they share
// with the setup step. Kept apart from FamiliarsSetupStep so a profile does not load the step.

import { useRef, type CSSProperties } from "react";
import Image from "next/image";
import HoverTooltip from "../../../../components/HoverTooltip";
import { FamiliarCardSprite } from "../../../../components/FamiliarCardSprite";
import { theme, alpha } from "../../../../components/themes";
import { familiarBadgeUrl } from "../../../../lib/mapleResource";
import type { StoredFamiliarSlot } from "../../model/charactersStore";
import { TIER_COLORS, BADGE_ID_MAP, FAMILIARS, type FamiliarTier } from "../data/familiarsData";
import { BADGE_SIZE, BADGE_BORDER, PENTAGON, VALID_TIERS, slotCardBase, lineSelectStyle } from "../data/familiarCard";

// Bigger than the editable setup-step card's sprite. The profile bookmark's read-only card
// has no search picker to leave room for, so it can afford a taller card and larger sprite.
const FAM_CARD_SIZE_READONLY = 96;

// A missing/failed badge icon falls back to the badge's name-initial (mirrors
// FamiliarCardSprite's treatment) instead of a stray broken-image glyph. Used both
// as a plain square (currently-selected header, picker rows) and inside a pentagon-clipped
// tile (BadgeSlot/ReadOnlyBadgeSlot). The parent's own clip-path handles the pentagon
// shape either way, so this stays a plain rounded box. `pentagon` nudges the letter down
// ~5.5% of the box (PENTAGON's own centroid, not the geometric center of its bounding box,
// since the shape's point-up tip leaves the top third empty) so it reads as centered inside
// the visible pentagon outline instead of the invisible square it's clipped from.
export function FamiliarBadgeImage({ badge, size, style, pentagon }: { badge: string; size: number; style?: CSSProperties; pentagon?: boolean }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={wrapperRef} style={{ width: size, height: size, flexShrink: 0 }}>
        <Image src={familiarBadgeUrl(BADGE_ID_MAP[badge])} alt={badge} width={size} height={size} unoptimized
          onError={() => {
            if (wrapperRef.current) wrapperRef.current.style.display = "none";
            if (fallbackRef.current) fallbackRef.current.style.display = "flex";
          }}
          style={{ objectFit: "cover", display: "block", ...style }}
        />
      </div>
      <div ref={fallbackRef} style={{
        display: "none", alignItems: "center", justifyContent: "center", width: size, height: size,
        borderRadius: 6, flexShrink: 0, fontWeight: 800, fontSize: Math.max(12, size * 0.35),
        background: "rgba(127,127,127,0.18)", color: theme.muted,
      }}>
        <span style={{ transform: pentagon ? `translateY(${size * 0.055}px)` : undefined }}>
          {badge.match(/[a-zA-Z0-9]/)?.[0] ?? "?"}
        </span>
      </div>
    </>
  );
}

// Wrapped in HoverTooltip (only once a line is actually set) so a truncated potential line
// can still be read in full on hover/tap, matching the sprite/badge tooltips already on this card.
function ReadOnlyLineChip({ value }: { value: string; }) {
  const chip = (
    <div style={{ ...lineSelectStyle, borderColor: theme.border, background: theme.bg, color: value ? theme.text : theme.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
      {value || "—"}
    </div>
  );
  return value ? <HoverTooltip label={value}>{chip}</HoverTooltip> : chip;
}

/** Read-only counterpart to FamiliarSlotCard for the profile Familiars bookmark. Same sprite
 *  and tier-border card with Line 1/Line 2 chips, no search picker or interactivity. */
export function ReadOnlyFamiliarSlotCard({ slot }: { slot: StoredFamiliarSlot; }) {
  const isEmpty = !slot.name;
  const displayName = slot.name.replace(/ Familiar$/i, "");
  const matchedEntry = FAMILIARS.find((f) => f.id === slot.familiarId);
  const cardId = matchedEntry?.cardId ?? "";
  const spriteMobId = matchedEntry?.spriteMobId ?? slot.mobId;
  const tier = VALID_TIERS.has(slot.tier) ? (slot.tier as FamiliarTier) : null;
  const cardStyle: CSSProperties = {
    ...slotCardBase,
    borderWidth: 1,
    borderColor: tier ? TIER_COLORS[tier].border : theme.border,
    borderStyle: isEmpty ? "dashed" : "solid",
    background: isEmpty ? "transparent" : theme.panel,
    justifyContent: isEmpty ? "center" : "flex-start",
    cursor: "default",
    // Taller than the editable card's 140 (slotCardBase), giving the enlarged sprite below
    // room to breathe instead of cramming it against the Line 1/Line 2 chips.
    minHeight: 200,
  };
  const sprite = tier ? (
    // flex: 1 so the sprite grows to fill whatever vertical room the card has past the chips
    // below it, instead of sitting at a fixed size with dead space under it. position: relative
    // plus the HoverTooltip wrapper below pinned via inset: 0 rather than width/height: 100%.
    // .hover-tip is inline-flex and shrink-wraps its own box, so percentage sizing chained
    // through it is circular, with it and FamiliarCardSprite's fill mode each waiting on the
    // other's size. Absolute positioning sidesteps that, since inset: 0 sizes directly off
    // this div's real box however that box's size was determined.
    <div style={{ flex: 1, minHeight: 0, width: "100%", position: "relative" }}>
      <HoverTooltip label={displayName} style={{ position: "absolute", inset: 0 }}>
        <FamiliarCardSprite mobId={spriteMobId} familiarId={slot.familiarId} cardId={cardId} name={displayName} size={FAM_CARD_SIZE_READONLY} fill />
      </HoverTooltip>
    </div>
  ) : (
    <HoverTooltip label={displayName}>
      <FamiliarCardSprite mobId={spriteMobId} familiarId={slot.familiarId} cardId={cardId} name={displayName} size={FAM_CARD_SIZE_READONLY} />
    </HoverTooltip>
  );
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={cardStyle}>
        {isEmpty ? (
          // No "+" here, unlike the editable FamiliarSlotCard above. This card isn't
          // clickable, and a "+" reads as an invitation to tap it. The dashed border alone
          // signals empty, matching ReadOnlyBadgeSlot's empty pentagon, which has no glyph.
          <span style={{ fontSize: "0.75rem", color: theme.muted, fontWeight: 700 }}>Empty</span>
        ) : (
          <>
            {sprite}
            {tier && (
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 3, marginTop: 2 }}>
                <ReadOnlyLineChip value={slot.line1} />
                <ReadOnlyLineChip value={slot.line2} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Read-only counterpart to BadgeSlot for the profile Familiars bookmark. Same pentagon
 *  tile, no picker or interactivity. */
export function ReadOnlyBadgeSlot({ badge }: { badge: string; }) {
  const outerSize = BADGE_SIZE + BADGE_BORDER * 2;
  const pentagon = (
    <div style={{ width: outerSize, height: outerSize, clipPath: PENTAGON, background: badge ? undefined : alpha(theme.muted, 0.16) }}>
      {badge && (
        <FamiliarBadgeImage badge={badge} size={outerSize} pentagon />
      )}
    </div>
  );
  return badge ? <HoverTooltip label={badge}>{pentagon}</HoverTooltip> : pentagon;
}
