"use client";

import AppShell from "../../../components/AppShell";
import BgmGuesserWorkspace from "../../../features/games/bgm-guesser/BgmGuesserWorkspace";

export default function BgmGuesserPage() {
  return (
    <AppShell currentPath="/games">
      <BgmGuesserWorkspace />
    </AppShell>
  );
}
