"use client";

/*
  Characters feature orchestrator.
  Owns tab selection and composes each tab content module.
*/
import CharacterSetupFlow from "./tabs/CharacterSetupFlow";

export default function CharactersWorkspace() {
  return (
    <section
      style={{
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <CharacterSetupFlow />
    </section>
  );
}
