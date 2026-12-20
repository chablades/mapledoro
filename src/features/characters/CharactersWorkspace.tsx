"use client";

/*
  Characters feature orchestrator.
  Owns tab selection and composes each tab content module.
*/
import CharacterSetupFlow from "./tabs/CharacterSetupFlow";

interface CharactersWorkspaceProps {
  initialCharacterName?: string;
  initialAction?: string;
}

export default function CharactersWorkspace({ initialCharacterName, initialAction }: CharactersWorkspaceProps) {
  return (
    <section
      style={{
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <CharacterSetupFlow initialCharacterName={initialCharacterName} initialAction={initialAction} />
    </section>
  );
}
