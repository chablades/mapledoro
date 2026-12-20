"use client";

import { useRef } from "react";
import { statusText } from "../../components/statusColors";
import { CharacterPickerRow } from "./CharacterPickerRow";
import { ToolDialog } from "./ToolDialog";
import type { CharacterNamePicker } from "./useCharacterNamePicker";
import { theme } from "../../components/themes";

/**
 * Step one of the "add a character" flow shared by the manually-populated
 * trackers: type a name or pick one of the imported characters, then continue.
 */
export function AddCharacterNameDialog({
  picker,
  onNext,
  onClose,
}: {
  picker: CharacterNamePicker;
  onNext: () => void;
  onClose: () => void;
}) {
  const {
    available,
    nameMode,
    setNameMode,
    typedName,
    setTypedName,
    selectedChar,
    setSelectedChar,
    pendingName,
    nameTaken,
  } = picker;
  const hasAvailable = available.length > 0;
  // Focus once on mount only — re-running this on every render would fight the
  // user for focus (e.g. after they click away to select text elsewhere).
  const hasAutoFocusedRef = useRef(false);
  const focusOnce = (el: HTMLInputElement | null) => {
    if (el && !hasAutoFocusedRef.current) {
      hasAutoFocusedRef.current = true;
      el.focus();
    }
  };

  const canProceed = Boolean(pendingName) && !nameTaken;
  const footer = (
    <>
      <button
        type="button"
        className="tool-btn tool-dialog-btn"
        onClick={onClose}
      >
        Cancel
      </button>
      <button
        type="button"
        className="tool-btn tool-dialog-btn"
        disabled={!canProceed}
        onClick={onNext}
        style={{
          ...(canProceed ? { color: theme.accentText, background: theme.accentSoft, borderColor: theme.accent } : { color: theme.muted, background: theme.timerBg, borderColor: theme.border }),
          opacity: canProceed ? 1 : 0.5,
          cursor: canProceed ? "pointer" : "not-allowed",
        }}
      >
        Next
      </button>
    </>
  );

  /* Named rather than only greying Next out: the picker silently omits names
     already added, so a disabled button with no reason reads as a bug when the
     same name was just typed by hand. */
  const takenNote = nameTaken ? (
    <div role="alert" style={{ fontSize: "0.78rem", fontWeight: 700, color: statusText("warning") }}>
      {pendingName} is already in this tracker.
    </div>
  ) : null;

  return (
    <ToolDialog title="Add Character" onClose={onClose} footer={footer}>
      <style>{`.char-pick-row:hover { border-color: ${theme.accent} !important; }`}</style>

      {hasAvailable ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <label
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}
          >
            <input
              type="radio"
              name="tool-name-mode"
              checked={nameMode === "type"}
              onChange={() => setNameMode("type")}
              style={{ accentColor: theme.accent }}
            />
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: theme.text }}>
              Type a name
            </span>
          </label>
          {nameMode === "type" && (
            <input
              type="text"
              placeholder="Character name"
              aria-label="Character name"
              maxLength={14}
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canProceed) onNext();
              }}
              ref={focusOnce}
              className="tool-input"
              style={{
                width: "calc(100% - 1.5rem)",
                marginLeft: "1.5rem",
              }}
            />
          )}

          <label
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}
          >
            <input
              type="radio"
              name="tool-name-mode"
              checked={nameMode === "select"}
              onChange={() => setNameMode("select")}
              style={{ accentColor: theme.accent }}
            />
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: theme.text }}>
              Select from imported characters
            </span>
          </label>
          {nameMode === "select" && (
            <div
              className="tool-dialog-scroll"
              style={{
                marginLeft: "1.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
                maxHeight: "40vh",
                overflowY: "auto",
              }}
            >
              {available.map((c) => (
                <CharacterPickerRow
                  key={c.characterName}
                  character={c}
                  selected={selectedChar?.characterName === c.characterName}
                  onSelect={() => setSelectedChar(c)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <input
          type="text"
          placeholder="Character name"
          aria-label="Character name"
          maxLength={14}
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && typedName.trim()) onNext();
          }}
          ref={focusOnce}
          className="tool-input"
          style={{ width: "100%" }}
        />
      )}
      {takenNote}
    </ToolDialog>
  );
}
