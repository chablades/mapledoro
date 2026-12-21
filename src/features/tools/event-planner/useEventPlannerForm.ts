import { useState } from "react";
import { EVENT_ITEMS_BY_ID, maxStarForLevel } from "./event-items";
import type { PlannerEntry } from "./useEventPlannerState";

export interface FormState {
  char: string;
  charCustom: string;
  item: string | null;
  currentStar: number;
  targetStar: number;
  replaceCost: number;
  safeguard: boolean;
  boomTier: number;
}

function clampStars(state: FormState): FormState {
  const item = state.item ? EVENT_ITEMS_BY_ID.get(state.item) ?? null : null;
  if (!item) return state;
  const max = maxStarForLevel(item.level);
  const targetStar = Math.max(1, Math.min(state.targetStar, max));
  const currentStar = Math.max(0, Math.min(state.currentStar, targetStar - 1, max - 1));
  return { ...state, currentStar, targetStar };
}

const INITIAL_FORM: FormState = {
  char: "",
  charCustom: "",
  item: null,
  currentStar: 17,
  targetStar: 22,
  replaceCost: 0,
  safeguard: false,
  boomTier: 1,
};

export function useEventPlannerForm(addEntry: (entry: Omit<PlannerEntry, "id">) => void) {
  const [form, setForm] = useState(INITIAL_FORM);
  // Picking an item re-clamps the stars to what that item allows.
  const patchForm = (patch: Partial<FormState>) =>
    setForm((prev) => ("item" in patch ? clampStars({ ...prev, ...patch }) : { ...prev, ...patch }));

  const selectedItem = form.item ? EVENT_ITEMS_BY_ID.get(form.item) ?? null : null;
  const itemMaxStar = selectedItem ? maxStarForLevel(selectedItem.level) : 25;
  const canAdd = selectedItem !== null && form.currentStar < form.targetStar && form.targetStar <= itemMaxStar;
  /** Why Add is unavailable, once an item is chosen. No item selected needs no explaining. */
  const addHint = selectedItem !== null && form.currentStar >= form.targetStar
    ? "Target star must be above the current star."
    : null;

  const handleAdd = () => {
    if (!form.item || !canAdd) return;
    const charName = form.char === "__custom__" ? form.charCustom.trim() : form.char;
    addEntry({
      characterName: charName,
      itemId: form.item,
      currentStar: form.currentStar,
      targetStar: form.targetStar,
      replacementCost: form.replaceCost,
      safeguard: form.safeguard,
      boomTier: form.boomTier,
    });
    patchForm({ item: null });
  };

  return { form, patchForm, itemMaxStar, canAdd, addHint, handleAdd };
}
