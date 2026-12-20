import type { SetupStepDefinition } from "../steps";
import SetupStepFrame from "./SetupStepFrame";
import { theme } from "../../../../components/themes";

interface GenderSetupStepProps {
  step: SetupStepDefinition;
  stepNumber: number;
  totalSteps: number;
  value: "male" | "female" | null | undefined;
  onChange: (value: "male" | "female" | null) => void;
  onBack: () => void;
  onNext: () => void;
  onFinish: () => void;
}

function genderButtonStyle(
  active: boolean,
  accent: string,
) {
  return {
    border: `1px solid ${active ? accent : theme.border}`,
    borderRadius: "10px",
    background: active ? `${accent}22` : theme.bg,
    color: active ? accent : theme.text,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.86rem",
    padding: "0.5rem 0.75rem",
    cursor: "pointer",
  } as const;
}

export default function GenderSetupStep({
  step,
  stepNumber,
  totalSteps,
  value,
  onChange,
  onBack,
  onNext,
  onFinish,
}: GenderSetupStepProps) {
  const isMale = value === "male";
  const isFemale = value === "female";

  return (
    <SetupStepFrame
      stepLabel={step.label}
      stepNumber={stepNumber}
      totalSteps={totalSteps}
      description="Select your character's gender. You can set this later from the character profile."
      onBack={onBack}
      onNext={onNext}
      onFinish={onFinish}
    >
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.8rem" }}>
        <button
          type="button"
          onClick={() => onChange(isMale ? null : "male")}
          style={genderButtonStyle(isMale, "#2563eb")}
        >
          Male
        </button>
        <button
          type="button"
          onClick={() => onChange(isFemale ? null : "female")}
          style={genderButtonStyle(isFemale, "#db2777")}
        >
          Female
        </button>
      </div>
    </SetupStepFrame>
  );
}
