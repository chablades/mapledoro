/*
  Shared setup-flow types.
  Keep cross-step contracts here so components/services stay consistent.
*/
import type { LinkSkillId, StoredFamiliarsData } from "../model/charactersStore";
import type { BuffsDraft } from "./data/buffsData";
import type { EquipmentDraft } from "./data/equipmentStepDraft";
import type { HexaStatNode } from "./data/hexaStatData";
import type { LegionArtifactBoardDraft } from "./data/legionArtifactData";
import type { OzRingsDraft } from "./data/ozRingData";
import type { StatsStepDraft } from "./data/statsStepDraft";

export interface MarriageDraft {
  /** null until answered. */
  married: boolean | null;
  partnerName: string;
}

/** A level as typed (a string, blank until touched) or as prefilled from saved data (a number). */
export type LevelInput = string | number;

export type LinkSkillsDraft = Partial<Record<LinkSkillId, string>>;

/** The 6th-job skill levels plus the HEXA Stat nodes; the finish path saves them separately. */
export interface HexaMatrixDraft {
  origin?: LevelInput;
  ascent?: LevelInput;
  skill3?: LevelInput;
  mastery?: LevelInput[];
  enhancement?: LevelInput[];
  common?: LevelInput[];
  hexaStat?: HexaStatNode[];
}

export type FamiliarsDraft = Omit<StoredFamiliarsData, "activePreset">;

/** What each setup step has collected so far, keyed by step id. A missing key means the step
 *  has not been touched (and was not prefilled from saved data), so finishing leaves that part
 *  of the character alone. */
export interface SetupStepDrafts {
  gender?: "male" | "female" | null;
  marriage?: MarriageDraft;
  /** The pasted MapleScouter export, as text. */
  maplescouter_import?: string;
  stats?: StatsStepDraft;
  equipment?: EquipmentDraft;
  v_matrix?: Record<string, LevelInput>;
  hexa_matrix?: HexaMatrixDraft;
  familiars?: FamiliarsDraft;
  link_skills?: LinkSkillsDraft;
  oz_rings?: OzRingsDraft;
  buffs?: BuffsDraft;
  legion_artifacts?: LegionArtifactBoardDraft;
}

/** A step's `value` and `onChange` props. */
export interface StepDraftProps<K extends keyof SetupStepDrafts> {
  value: SetupStepDrafts[K];
  onChange: (value: NonNullable<SetupStepDrafts[K]> | (null extends SetupStepDrafts[K] ? null : never)) => void;
}
