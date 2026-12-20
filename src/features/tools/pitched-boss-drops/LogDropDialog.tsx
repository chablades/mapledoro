"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import ModalShell from "../../../components/ModalShell";
import type { StoredCharacterRecord } from "../../characters/model/charactersStore";
import { CharacterPickerRow } from "../CharacterPickerRow";
import { localDateStr } from "../date";
import { ItemIcon } from "./pitched-boss-ui";
import {
  DROP_CATEGORIES,
  DROP_ITEMS,
  DROP_ITEMS_BY_ID,
} from "./pitched-items";
import { SearchableSelect } from "../SearchableSelect";
import { theme } from "../../../components/themes";

export interface LogDropPayload {
  character: StoredCharacterRecord;
  itemId: string;
  channel: number;
  date: string;
  note: string;
}

/* ------------------------------------------------------------------ */
/*  Shared styles                                                      */
/* ------------------------------------------------------------------ */

function fieldStyle(): CSSProperties {
  // Shared input colors + context sizing; static settings come from `.tool-input`.
  return {
    background: theme.timerBg, borderColor: theme.border, color: theme.text,
    width: "100%",
    height: 38,
    boxSizing: "border-box",
  };
}

function labelStyle(): CSSProperties {
  return { color: theme.muted };
}

/* ------------------------------------------------------------------ */
/*  Character picker (card list, shared with Boss Crystals dialog)     */
/* ------------------------------------------------------------------ */

function CharacterPicker({
  characters,
  value,
  onChange,
}: {
  characters: StoredCharacterRecord[];
  value: StoredCharacterRecord | null;
  onChange: (character: StoredCharacterRecord) => void;
}) {
  return (
    <div
      className="pbd-char-list"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.4rem",
        maxHeight: 340,
        overflowY: "auto",
      }}
    >
      {characters.map((c) => (
        <CharacterPickerRow
          key={c.characterName}
          character={c}
          selected={value === c}
          onSelect={() => onChange(c)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Grouped, searchable item picker                                    */
/* ------------------------------------------------------------------ */

function ItemPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (itemId: string) => void;
}) {
  const [search, setSearch] = useState("");

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DROP_CATEGORIES.flatMap((cat) => {
      const labelMatches = cat.label.toLowerCase().includes(q);
      const items = DROP_ITEMS.filter(
        (item) => item.category === cat.id && (labelMatches || item.name.toLowerCase().includes(q)),
      );
      return items.length > 0 ? [{ id: cat.id, label: cat.label, items }] : [];
    });
  }, [search]);

  const selected = value ? DROP_ITEMS_BY_ID.get(value) ?? null : null;

  return (
    <SearchableSelect
      sections={sections}
      selectedLabel={selected?.name ?? null}
      getKey={(item) => item.id}
      onSelect={(item) => onChange(item.id)}
      ariaLabel="Item dropped"
      placeholder="Search items..."
      menuMaxHeight={260}
      emptyLabel="No items found"
      search={search}
      onSearchChange={setSearch}
      leading={selected ? <ItemIcon id={selected.itemId} /> : null}
      renderRow={(item) => (
        <>
          <ItemIcon id={item.itemId} />
          <span>{item.name}</span>
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Dialog                                                             */
/* ------------------------------------------------------------------ */

export default function LogDropDialog({
  characters,
  onClose,
  onSubmit,
}: {
  characters: StoredCharacterRecord[];
  onClose: () => void;
  onSubmit: (payload: LogDropPayload) => void;
}) {
  const [character, setCharacter] = useState<StoredCharacterRecord | null>(null);
  const [itemId, setItemId] = useState("");
  const [channel, setChannel] = useState("");
  const [date, setDate] = useState(localDateStr);
  const [note, setNote] = useState("");

  const ready = character !== null && itemId !== "" && channel !== "" && date !== "";

  function handleSubmit() {
    if (character === null) return;
    onSubmit({ character, itemId, channel: parseInt(channel, 10), date, note: note.trim() });
  }

  return (
    <ModalShell
      ariaLabel="Log a drop"
      onClose={onClose}
      style={{
        width: "min(640px, 100%)",
        maxHeight: "92vh",
        overflowY: "auto",
        padding: "1.5rem 1.5rem 1.75rem",
      }}
    >
      <style>{`
        .pbd-char-list { scrollbar-width: none; -ms-overflow-style: none; }
        .pbd-char-list::-webkit-scrollbar { width: 0; height: 0; background: transparent; }
        .pbd-char-list::-webkit-scrollbar-thumb { background: transparent; }
        @media (max-width: 560px) {
          .pbd-char-list { max-height: 176px !important; }
        }
        .pbd-option:hover { background: ${theme.accentSoft}; }
        .char-pick-row:hover { border-color: ${theme.accent} !important; }
      `}</style>
        <h2
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "1.15rem",
            color: theme.text,
            margin: "0 0 1.25rem",
          }}
        >
          Log a Drop
        </h2>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem" }}>
          {/* Character column */}
          <div style={{ flex: "1 1 220px", minWidth: 220 }}>
            <span className="tool-field-label" style={labelStyle()}>Character</span>
            <CharacterPicker
              characters={characters}
              value={character}
              onChange={setCharacter}
            />
          </div>

          {/* Drop details column */}
          <div style={{ flex: "1 1 260px", minWidth: 260, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <div>
              <span className="tool-field-label" style={labelStyle()}>Item Dropped</span>
              <ItemPicker value={itemId} onChange={setItemId} />
            </div>

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <label style={{ flex: "0 0 90px" }}>
                <span className="tool-field-label" style={labelStyle()}>Channel</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={channel}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setChannel(e.target.value)}
                  placeholder="1"
                  className="tool-input"
                  style={fieldStyle()}
                />
              </label>
              <label style={{ flex: 1 }}>
                <span className="tool-field-label" style={labelStyle()}>Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="tool-input"
                  style={fieldStyle()}
                />
              </label>
            </div>

            <label>
              <span className="tool-field-label" style={labelStyle()}>Note (optional)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. next in line, sold for…"
                className="tool-input"
                style={fieldStyle()}
              />
            </label>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1.5rem" }}>
          <button
            type="button"
            className="tool-btn tool-dialog-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="tool-dialog-btn-primary tool-btn tool-dialog-btn"
            onClick={handleSubmit}
            disabled={!ready}
            style={{
              opacity: ready ? 1 : 0.5,
              cursor: ready ? "pointer" : "not-allowed",
            }}
          >
            Add Drop
          </button>
        </div>
    </ModalShell>
  );
}
