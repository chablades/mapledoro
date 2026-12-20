import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MAX_QUERY_LENGTH } from "../../model/constants";
import { resolveDisplayJobName } from "../../setup/data/nexonJobMapping";
import { CHARACTERS_COPY } from "../content";
import type { SearchPaneActions, SearchPaneModel, SetupDraftSummary } from "../paneModels";
import { statusText } from "../../../../components/statusColors";
import CharacterAvatar from "../components/CharacterAvatar";
import { DropdownChevron } from "../../DropdownChevron";
import { BackLabel } from "../components/ArrowLabels";
import {
  primaryButtonStyle,
  secondaryButtonStyle,
  subtitleStyle,
  titleStyle,
} from "../components/uiStyles";
import { theme } from "../../../../components/themes";

interface SearchEntryScreenProps {
  model: SearchPaneModel;
  actions: SearchPaneActions;
}

const clearDraftButtonStyle: CSSProperties = {
  flexShrink: 0,
  background: "none",
  border: "none",
  borderRadius: "8px",
  padding: "0 0.55rem",
  font: "inherit",
  fontSize: "0.82rem",
  fontWeight: 800,
  color: theme.muted,
  cursor: "pointer",
};

const draftListboxStyle = (): CSSProperties => ({
  position: "absolute",
  top: "calc(100% + 0.35rem)",
  left: 0,
  right: 0,
  zIndex: 30,
  background: theme.panel,
  border: `1px solid ${theme.border}`,
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
  padding: "0.3rem",
  maxHeight: "300px",
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "0.1rem",
});

const searchInputStyle = (): CSSProperties => ({
  width: "100%",
  border: `1px solid ${theme.border}`,
  borderRadius: "12px",
  background: theme.bg,
  color: theme.text,
  fontFamily: "inherit",
  fontSize: "0.95rem",
  fontWeight: 600,
  padding: "0.8rem 0.9rem",
  outline: "2px solid transparent",
  outlineOffset: "2px",
  transition: "outline-color 0.2s ease",
});

const draftResumeButtonStyle: CSSProperties = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  gap: "0.55rem",
  background: "none",
  border: "none",
  borderRadius: "8px",
  padding: "0.4rem 0.5rem",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
  minWidth: 0,
};

function draftStatusLine(draft: SetupDraftSummary): string {
  if (!draft.started) return "Not started";
  const step = Math.min(Math.max(draft.stepIndex, 1), draft.stepCount);
  const base = `${draft.flowLabel} · Step ${step}/${draft.stepCount}`;
  return draft.expired ? `${base} · may be outdated` : base;
}

function DraftOption({
  draft,
  onResume,
  onClear,
}: {
  draft: SetupDraftSummary;
  onResume: () => void;
  onClear: () => void;
}) {
  return (
    <div style={{ display: "flex", gap: "0.3rem", alignItems: "stretch" }}>
      <button
        type="button"
        onClick={onResume}
        className="draft-option"
        style={draftResumeButtonStyle}
      >
        <div style={{ width: 32, height: 32, borderRadius: "8px", overflow: "hidden", flexShrink: 0, border: `1px solid ${theme.border}` }}>
          {draft.imgUrl ? (
            <CharacterAvatar
              src={draft.imgUrl}
              alt=""
              width={32}
              height={32}
              style={{ display: "block", objectFit: "cover" }}
            />
          ) : null}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: "0.84rem", color: theme.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {draft.characterName}
          </div>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
            {resolveDisplayJobName(draft.jobName)}
            {draft.jobName ? "  ·  " : ""}
            {draftStatusLine(draft)}
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={onClear}
        title="Clear draft"
        aria-label={`Clear setup draft for ${draft.characterName}`}
        style={clearDraftButtonStyle}
      >
        ✕
      </button>
    </div>
  );
}

function DraftPicker({
  drafts,
  actions,
}: {
  drafts: SetupDraftSummary[];
  actions: SearchPaneActions;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    return () => document.removeEventListener("mousedown", handlePointer);
  }, [open]);

  const triggerStyle: CSSProperties = {
    ...secondaryButtonStyle("0.5rem 0.7rem"),
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "0.82rem",
    fontWeight: 800,
  };

  return (
    <div ref={wrapRef} style={{ position: "relative", marginTop: "0.55rem" }}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        style={triggerStyle}
      >
        <span>Resume a setup in progress ({drafts.length})</span>
        <DropdownChevron open={open} />
      </button>
      {open && (
        <div style={draftListboxStyle()}>
          {drafts.map((draft) => (
            <DraftOption
              key={draft.characterKey}
              draft={draft}
              onResume={() => {
                setOpen(false);
                actions.resumeDraft(draft.characterKey);
              }}
              onClear={() => actions.clearDraft(draft.characterKey)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchEntryScreen({ model, actions }: SearchEntryScreenProps) {
  const { search, profile } = model;
  const drafts = search.drafts;

  return (
    <>
      <style>{`
        .draft-option:hover { background: rgba(127,127,127,0.14); }
      `}</style>
      <div
        style={{
          marginBottom: "0.75rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.65rem", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => {
              if (profile.isAddingCharacter) {
                if (search.hasCompletedRequiredFlow) {
                  actions.backFromAddCharacter();
                  return;
                }
                actions.runBackToIntroTransition();
                return;
              }
              if (search.hasCompletedRequiredFlow) {
                actions.backToCharactersDirectory();
                return;
              }
              actions.runBackToIntroTransition();
            }}
            style={{
              ...secondaryButtonStyle("0.38rem 0.62rem"),
              fontSize: "0.76rem",
              fontWeight: 800,
              borderRadius: "999px",
            }}
          >
            {search.hasCompletedRequiredFlow
              ? <BackLabel>{CHARACTERS_COPY.searchEntry.backToCharactersButton}</BackLabel>
              : CHARACTERS_COPY.searchEntry.backButton}
          </button>
          <button
            type="button"
            onClick={() => actions.runTransitionToMode("import")}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              font: "inherit",
              fontSize: "0.76rem",
              fontWeight: 700,
              color: theme.muted,
              textDecoration: "underline",
              textUnderlineOffset: "2px",
              cursor: "pointer",
            }}
          >
            {CHARACTERS_COPY.firstTimeSetup.importButton}
          </button>
        </div>
        <div>
          <h1 style={titleStyle()}>{CHARACTERS_COPY.searchEntry.title}</h1>
          <p style={subtitleStyle()}>{CHARACTERS_COPY.searchEntry.subtitle}</p>
          {drafts.length > 0 && (
            <DraftPicker drafts={drafts} actions={actions} />
          )}
        </div>
      </div>

      <form onSubmit={actions.searchSubmit} className="characters-search-row">
        <input
          type="text"
          aria-label="In-Game Name"
          value={search.query}
          onChange={(event) => actions.queryChange(event.target.value)}
          placeholder="In-Game Name"
          maxLength={MAX_QUERY_LENGTH}
          style={searchInputStyle()}
          onFocus={(e) => { e.currentTarget.style.outlineColor = theme.accent; }}
          onBlur={(e) => { e.currentTarget.style.outlineColor = "transparent"; }}
        />
        <button
          type="submit"
          disabled={search.isSearching || search.queryInvalid}
          style={{
            ...primaryButtonStyle("0.75rem 1rem"),
            borderRadius: "12px",
            background: search.isSearching || search.queryInvalid ? theme.muted : theme.accent,
            cursor: search.isSearching || search.queryInvalid ? "not-allowed" : "pointer",
          }}
        >
          {search.isSearching
            ? CHARACTERS_COPY.searchEntry.searchingButton
            : CHARACTERS_COPY.searchEntry.searchButton}
        </button>
      </form>

      <div
        style={{
          marginTop: "0.75rem",
          padding: "0 0.1rem",
        }}
      >
        <p
          style={{
            fontSize: "0.78rem",
            color: search.statusTone === "error" ? statusText("danger") : theme.muted,
            fontWeight: 700,
            margin: 0,
          }}
        >
          {search.statusMessage}
        </p>
        {search.degradedCode && (
          <p style={{ margin: 0, marginTop: "0.5rem", fontSize: "0.78rem", color: statusText("warning"), fontWeight: 700 }}>
            Server issue [{search.degradedCode}]. Please let the developers know.
          </p>
        )}
      </div>
    </>
  );
}
