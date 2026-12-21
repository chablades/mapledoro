// Sizes and styles the Familiars step's editable cards share with the profile's read-only ones.

import type { CSSProperties } from "react";
import { TIER_ORDER } from "./familiarsData";

export const FAMILIAR_PRESET_COUNT = 5;
export const VALID_TIERS = new Set<string>(TIER_ORDER);
export const BADGE_SIZE = 52;
export const BADGE_BORDER = 4;
export const PENTAGON = "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)";

export const lineSelectStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: 6,
  fontFamily: "inherit",
  fontSize: "0.75rem",
  fontWeight: 600,
  padding: "0.25rem 0.4rem",
  border: "1px solid",
};

export const slotCardBase: CSSProperties = {
  borderRadius: 12,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "0.75rem 0.5rem 0.6rem",
  gap: "0.4rem",
  cursor: "pointer",
  minHeight: 140,
  transition: "border-color 0.12s",
  userSelect: "none",
};
