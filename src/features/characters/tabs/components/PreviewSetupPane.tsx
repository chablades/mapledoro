import { useState } from "react";
import dynamic from "next/dynamic";
import type { DirectorySortBy } from "../charactersDirectory";
import type { PreviewPaneActions, PreviewPaneModel } from "../paneModels";
import {
  readStoredWorldFilter,
  resolveWorldFilter,
  writeStoredWorldFilter,
  type StoredWorldFilter,
} from "../../model/directoryWorldFilter";
import CharacterDirectoryScreen from "../screens/CharacterDirectoryScreen";
import CharacterProfileOverviewScreen from "../screens/CharacterProfileOverviewScreen";
import QuickSetupIntroScreen from "../screens/QuickSetupIntroScreen";
import SearchResultPreviewScreen from "../screens/SearchResultPreviewScreen";
import { panelCardStyle } from "./uiStyles";

// Every setup step sits behind this screen, about a third of the page's script, and most visits
// never open one. Loaded the first time a flow starts.
const SetupFlowScreen = dynamic(() => import("../screens/SetupFlowScreen"));

interface PreviewSetupPaneProps {
  model: PreviewPaneModel;
  actions: PreviewPaneActions;
}

export default function PreviewSetupPane({ model, actions }: PreviewSetupPaneProps) {
  const { setup, directory } = model;
  const { screen } = setup;
  const [directorySortBy, setDirectorySortBy] = useState<DirectorySortBy>("name");
  // See StoredWorldFilter for what each variant means. Resolved (not raw) below, since
  // "unset" and a world that has since left the roster both fall back to the first world.
  const [directoryWorldFilterRaw, setDirectoryWorldFilterRaw] =
    useState<StoredWorldFilter>(readStoredWorldFilter);
  const directoryWorldFilter = resolveWorldFilter(directoryWorldFilterRaw, directory.worldIds);

  // Persist world filter changes, storing the explicit user choice. The background
  // refresh only ever sweeps the world on screen, so switching is also what queues the
  // newly-shown world's stale characters (a no-op when none of them are out of date).
  const handleWorldFilterChange = (worldId: number | null) => {
    setDirectoryWorldFilterRaw(worldId);
    writeStoredWorldFilter(worldId);
    actions.queueWorldRefresh(worldId);
  };

  // Each screen, and each step of a flow, mounts fresh and plays its own entrance: steps
  // slide in from the side they were reached from, everything else fades up.
  const contentKey = `${screen}-${setup.activeFlowId}-${setup.setupStepIndex}-${setup.substepJumpNonce}`;
  let contentClassName = "setup-step-content initial-reveal-fade";
  if (screen === "directory") contentClassName = "setup-step-content directory-step-content";
  else if (screen === "setup-flow") contentClassName = `setup-step-content ${setup.setupStepDirection === "forward" ? "step-forward" : "step-backward"}`;

  return (
    <div className="preview-pane">
      <SearchResultPreviewScreen model={model} actions={actions} />
      {screen && (
        <aside
          className="character-search-panel setup-panel"
          // The binder's spine fills flush to the card edges (see CharacterSetupFlow.styles.ts),
          // so it supplies its own inset via profile-binder-page's padding instead of relying on
          // the card's outer padding, which would leave a gap around the spine's background.
          style={{ ...panelCardStyle(screen === "profile-overview" ? "0" : "1rem"), position: "relative" }}
        >
          <div key={contentKey} className={contentClassName}>
            {screen === "directory" && (
              <CharacterDirectoryScreen
                model={model}
                actions={actions}
                directorySortBy={directorySortBy}
                onDirectorySortByChange={setDirectorySortBy}
                directoryWorldFilter={directoryWorldFilter}
                onDirectoryWorldFilterChange={handleWorldFilterChange}
              />
            )}
            {screen === "quick-setup-intro" && <QuickSetupIntroScreen model={model} actions={actions} />}
            {screen === "setup-flow" && <SetupFlowScreen model={model} actions={actions} />}
            {screen === "profile-overview" && (
              <CharacterProfileOverviewScreen model={model} actions={actions} setupTab={{ model, actions }} />
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
