import { useEffect, useRef, useState } from "react";
import type { SearchPaneActions, SearchPaneModel } from "../paneModels";
import ConfirmModal from "../../../../components/ConfirmModal";
import FirstTimeSetupScreen from "../screens/FirstTimeSetupScreen";
import ImportModeScreen from "../screens/ImportModeScreen";
import WorldImportModeScreen from "../screens/WorldImportModeScreen";
import CharacterProfileActionsScreen from "../screens/CharacterProfileActionsScreen";
import CharacterProfileScreen from "../screens/CharacterProfileScreen";
import SearchEntryScreen from "../screens/SearchEntryScreen";
import { panelCardStyle } from "./uiStyles";

interface SearchPaneCardProps {
  model: SearchPaneModel;
  actions: SearchPaneActions;
}

// An already-extracted dispatcher: 5 mutually exclusive setupMode branches, each a one-line
// delegation to its own pre-extracted screen component.
// react-doctor-disable-next-line no-high-complexity-react-function
export default function SearchPaneCard({ model, actions }: SearchPaneCardProps) {
  const { shell, profile } = model;
  const searchCardRef = useRef<HTMLElement | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // Reset the confirm-modal intent synchronously during render (not a watching effect)
  // whenever there's no confirmed character, so it can't silently resurface if a
  // different character is confirmed later. Terminates in one extra render since
  // showRemoveConfirm becomes false, matching the condition that guards it.
  if (!profile.confirmedCharacter && showRemoveConfirm) {
    setShowRemoveConfirm(false);
  }

  useEffect(() => {
    const element = searchCardRef.current;
    if (!element) return;
    if (shell.isSwitchingToDirectory) {
      const height = element.getBoundingClientRect().height;
      Object.assign(element.style, { height: `${height}px`, minHeight: `${height}px` });
      return;
    }
    Object.assign(element.style, { height: "", minHeight: "" });
  }, [shell.isSwitchingToDirectory]);

  useEffect(() => {
    document.documentElement.classList.toggle("scroll-locked", showRemoveConfirm);
    return () => {
      document.documentElement.classList.remove("scroll-locked");
    };
  }, [showRemoveConfirm]);

  return (
    <>
      <section
        ref={searchCardRef}
        className={[
          "character-search-panel",
          "search-card",
          shell.isConfirmFadeOut || shell.isModeTransitioning || shell.isBackTransitioning
            ? "confirm-fade"
            : "",
          shell.isSwitchingToDirectory ? "profile-to-directory-fade" : "",
          shell.isDeleteTransitioning ? "deleting" : "",
          !shell.isConfirmFadeOut && !shell.isModeTransitioning && shell.isSearchFadeIn
            ? "search-fade-in"
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={{
          ...panelCardStyle("1.5rem"),
          visibility: shell.isDraftHydrated ? "visible" : "hidden",
        }}
      >
        {model.search.setupMode === "intro" && (
          <FirstTimeSetupScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "import" && (
          <ImportModeScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "worldImport" && (
          <WorldImportModeScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "search" && !model.search.setupFlowStarted && (
          <SearchEntryScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "search" && model.search.setupFlowStarted && (
          <CharacterProfileScreen model={model} actions={actions} />
        )}
      </section>

      <CharacterProfileActionsScreen
        model={model}
        actions={actions}
        onRequestRemove={() => setShowRemoveConfirm(true)}
      />

      {showRemoveConfirm && profile.confirmedCharacter && (
        <ConfirmModal
          title={`Remove ${profile.confirmedCharacter.characterName}?`}
          description="This removes the character and local setup data for this profile."
          warning="If you haven't exported it, this data cannot be recovered."
          confirmLabel="Remove"
          confirmDanger
          onConfirm={() => {
            setShowRemoveConfirm(false);
            actions.removeCurrentCharacter();
          }}
          onCancel={() => setShowRemoveConfirm(false)}
        />
      )}
    </>
  );
}
