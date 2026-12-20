/*
  Step renderer for setup flow.
  Maps the active step to its component and hands it that step's own draft.
*/
import { getFlowStepByIndex, getVisibleStepInfo, type SetupFlowId } from "./flows";
import { getClassSetupOverrides } from "./data/nexonJobMapping";
import type { StoredCharacterRecord, StoredScouterLegion, StoredLegionArtifact } from "../model/charactersStore";
import type { MapleScouterImportResult } from "./data/maplescouterImportData";
import type { SetupStepDrafts } from "./types";
import GenderSetupStep from "./components/GenderSetupStep";
import MarriageSetupStep from "./components/MarriageSetupStep";
import MapleScouterImportStep from "./components/MapleScouterImportStep";
import StatsSetupStep from "./components/StatsSetupStep";
import EquipmentSetupStep from "./components/EquipmentSetupStep";
import LinkSkillsSetupStep from "./components/LinkSkillsSetupStep";
import HexaMatrixSetupStep from "./components/HexaMatrixSetupStep";
import VMatrixSetupStep from "./components/VMatrixSetupStep";
import FamiliarsSetupStep from "./components/FamiliarsSetupStep";
import OzRingsSetupStep from "./components/OzRingsSetupStep";
import BuffsSetupStep from "./components/BuffsSetupStep";
import LegionArtifactsSetupStep from "./components/LegionArtifactsSetupStep";

interface StepRendererProps {
  flowId: SetupFlowId;
  stepIndex: number;
  jobName?: string;
  direction?: "forward" | "backward";
  targetSubstep?: number | null;
  /** When true, the step should present targetSubstep as if it were the step's only
   *  substep. See StatsSetupStep's confineToSubstep prop. */
  confineToSubstep?: boolean;
  substepJumpNonce?: number;
  onValidityChange?: (valid: boolean, substepIndex?: number) => void;
  /** Reports the current substep of Stats/Equipment/HEXA Matrix as it navigates
   *  internally, so the controller can persist it for resume across a full reload. */
  onSubstepChange?: (substepIndex: number) => void;
  characterRoster?: StoredCharacterRecord[];
  confirmedWorldId?: number;
  worldScouterLegion?: StoredScouterLegion;
  worldLegionArtifact?: StoredLegionArtifact;
  characterLevel?: number;
  confirmedCharacterName?: string;
  confirmedCharacterImgURL?: string;
  /** Every step's draft. The active step edits its own; Stats also reads this session's
   *  Equipment and Legion Artifacts drafts, so its Quick Questions follow edits made here
   *  that are not saved yet. */
  drafts: SetupStepDrafts;
  onDraftChange: (patch: SetupStepDrafts) => void;
  onMapleScouterImport?: (result: MapleScouterImportResult) => void;
  onBackStep: () => void;
  onNextStep: () => void;
  onFinish: () => void;
}

export default function StepRenderer({
  flowId,
  stepIndex,
  jobName = "",
  direction = "forward",
  targetSubstep,
  confineToSubstep,
  substepJumpNonce,
  onValidityChange,
  onSubstepChange,
  characterRoster,
  confirmedWorldId,
  worldScouterLegion,
  worldLegionArtifact,
  characterLevel,
  confirmedCharacterName,
  confirmedCharacterImgURL,
  drafts,
  onDraftChange,
  onMapleScouterImport,
  onBackStep,
  onNextStep,
  onFinish,
}: StepRendererProps) {
  const step = getFlowStepByIndex(flowId, stepIndex);
  if (!step) return null;

  const { gender, skipMarriage } = getClassSetupOverrides(jobName);
  const { visibleNumber, visibleTotal } = getVisibleStepInfo(flowId, stepIndex, gender, skipMarriage, characterLevel, jobName);

  const frame = {
    step,
    stepNumber: visibleNumber,
    totalSteps: visibleTotal,
    onBack: onBackStep,
    onNext: onNextStep,
    onFinish,
  };
  // Remount on a substep jump even when stepIndex is unchanged, such as re-targeting
  // Stats' Inner Ability while already on Stats. substepJumpNonce always changes when
  // jumpToSubstep fires, forcing the lazy substep-index initializer to rerun.
  const key = `${step.id}-${substepJumpNonce ?? 0}`;
  const substeps = { direction, targetSubstep, confineToSubstep, onSubstepChange };

  switch (step.id) {
    case "gender":
      return <GenderSetupStep key={key} {...frame} value={drafts.gender} onChange={(gender) => onDraftChange({ gender })} />;
    case "marriage":
      return (
        <MarriageSetupStep
          key={key} {...frame} onValidityChange={onValidityChange}
          value={drafts.marriage} onChange={(marriage) => onDraftChange({ marriage })}
        />
      );
    case "maplescouter_import":
      return (
        <MapleScouterImportStep
          key={key} {...frame} jobName={jobName} characterLevel={characterLevel}
          characterRoster={characterRoster} confirmedWorldId={confirmedWorldId} worldScouterLegion={worldScouterLegion}
          confirmedCharacterName={confirmedCharacterName} onImport={onMapleScouterImport}
          value={drafts.maplescouter_import} onChange={(text) => onDraftChange({ maplescouter_import: text })}
        />
      );
    case "stats":
      return (
        <StatsSetupStep
          key={key} {...frame} {...substeps} flowId={flowId} jobName={jobName} characterLevel={characterLevel}
          onValidityChange={onValidityChange} characterRoster={characterRoster} confirmedWorldId={confirmedWorldId}
          worldScouterLegion={worldScouterLegion} worldLegionArtifact={worldLegionArtifact}
          confirmedCharacterName={confirmedCharacterName}
          equipmentDraft={drafts.equipment} legionArtifactsDraft={drafts.legion_artifacts}
          value={drafts.stats} onChange={(stats) => onDraftChange({ stats })}
        />
      );
    case "equipment":
      return (
        <EquipmentSetupStep
          key={key} {...frame} {...substeps} jobName={jobName} characterLevel={characterLevel}
          confirmedCharacterName={confirmedCharacterName} confirmedCharacterImgURL={confirmedCharacterImgURL}
          value={drafts.equipment} onChange={(equipment) => onDraftChange({ equipment })}
        />
      );
    case "v_matrix":
      return (
        <VMatrixSetupStep
          key={key} {...frame} jobName={jobName} direction={direction} confirmedCharacterName={confirmedCharacterName}
          value={drafts.v_matrix} onChange={(levels) => onDraftChange({ v_matrix: levels })}
        />
      );
    case "hexa_matrix":
      return (
        <HexaMatrixSetupStep
          key={key} {...frame} {...substeps} flowId={flowId} jobName={jobName}
          onValidityChange={onValidityChange} confirmedCharacterName={confirmedCharacterName}
          characterRoster={characterRoster} confirmedWorldId={confirmedWorldId} characterLevel={characterLevel}
          value={drafts.hexa_matrix} onChange={(hexa) => onDraftChange({ hexa_matrix: hexa })}
        />
      );
    case "familiars":
      return (
        <FamiliarsSetupStep
          key={key} {...frame} confirmedCharacterName={confirmedCharacterName}
          value={drafts.familiars} onChange={(familiars) => onDraftChange({ familiars })}
        />
      );
    case "link_skills":
      return (
        <LinkSkillsSetupStep
          key={key} {...frame} jobName={jobName} direction={direction} characterRoster={characterRoster}
          confirmedWorldId={confirmedWorldId} confirmedCharacterName={confirmedCharacterName}
          value={drafts.link_skills} onChange={(linkSkills) => onDraftChange({ link_skills: linkSkills })}
        />
      );
    case "oz_rings":
      return (
        <OzRingsSetupStep
          key={key} {...frame} jobName={jobName} onValidityChange={onValidityChange}
          value={drafts.oz_rings} onChange={(ozRings) => onDraftChange({ oz_rings: ozRings })}
        />
      );
    case "buffs":
      return (
        <BuffsSetupStep
          key={key} {...frame} flowId={flowId} jobName={jobName} characterLevel={characterLevel}
          confirmedCharacterName={confirmedCharacterName}
          value={drafts.buffs} onChange={(buffs) => onDraftChange({ buffs })}
        />
      );
    case "legion_artifacts":
      return (
        <LegionArtifactsSetupStep
          key={key} {...frame} worldLegionArtifact={worldLegionArtifact}
          value={drafts.legion_artifacts} onChange={(board) => onDraftChange({ legion_artifacts: board })}
        />
      );
  }
}
