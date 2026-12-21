import { useEffect, useState } from "react";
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
  const { profile } = model;
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // Reset the confirm-modal intent synchronously during render (not a watching effect)
  // whenever there's no confirmed character, so it can't silently resurface if a
  // different character is confirmed later. Terminates in one extra render since
  // showRemoveConfirm becomes false, matching the condition that guards it.
  if (!profile.confirmedCharacter && showRemoveConfirm) {
    setShowRemoveConfirm(false);
  }

  useEffect(() => {
    document.documentElement.classList.toggle("scroll-locked", showRemoveConfirm);
    return () => {
      document.documentElement.classList.remove("scroll-locked");
    };
  }, [showRemoveConfirm]);

  return (
    <>
      <section
        className="character-search-panel search-card search-fade-in"
        style={panelCardStyle("1.5rem")}
      >
        {model.search.setupMode === "intro" && (
          <FirstTimeSetupScreen actions={actions} />
        )}
        {model.search.setupMode === "import" && (
          <ImportModeScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "worldImport" && (
          <WorldImportModeScreen actions={actions} />
        )}
        {model.search.setupMode === "search" && !profile.confirmedCharacter && (
          <SearchEntryScreen model={model} actions={actions} />
        )}
        {model.search.setupMode === "search" && profile.confirmedCharacter && (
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
