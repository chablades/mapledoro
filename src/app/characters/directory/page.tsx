"use client";

/*
  Characters directory route shell: the roster, profiles and setup flows.
*/
import { Suspense } from "react";
import AppShell from "../../../components/AppShell";
import CharactersWorkspace from "../../../features/characters/CharactersWorkspace";

export default function CharactersPage() {
  return (
    <AppShell currentPath="/characters">
      {/* The workspace reads the address's query string, which needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <CharactersWorkspace />
      </Suspense>
    </AppShell>
  );
}
