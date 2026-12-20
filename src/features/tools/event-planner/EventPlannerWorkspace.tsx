"use client";

import { useState, useMemo } from "react";
import type { AppTheme } from "../../../components/themes";
import { statusText } from "../../../components/statusColors";
import { replaceZeroOnDigit } from "../numberInputHandlers";
import { ToolHeader } from "../../../components/ToolHeader";
import { ItemIcon as ResourceItemIcon } from "../../../components/ResourceImage";
import {
  CharacterDropdown,
  CharacterAvatarBox,
} from "../../../components/CharacterSyncPanel";
import { ConfirmButton } from "../../../components/ConfirmButton";
import { formatMeso, formatMesoFull } from "../format";
import { Toggle, PanelDivider, ActionButton, ToolNumberInput } from "../shared-ui";
import { MVP_OPTIONS } from "../shared-data";
import { BOOM_TIER_COUNT, type MvpTier } from "../star-force/star-force-data";
import { toolStyles } from "../tool-styles";
import { controlHeightStyle, dataTableTd, statValueStyle, toggleControlStyle } from "../shared-styles";
import { SearchableSelect } from "../SearchableSelect";
import {
  EVENT_ITEMS,
  EVENT_ITEMS_BY_ID,
  ITEM_CATEGORIES,
  type EventItem,
} from "./event-items";
import { useEventPlannerState, type PlannerEntry, type EntryCost } from "./useEventPlannerState";
import { useEventPlannerForm, type FormState } from "./useEventPlannerForm";
import type { StoredCharacterRecord } from "../../characters/model/charactersStore";

// ── Shared sub-components ────────────────────────────────────────────────────

function ItemIcon({ item, size = 28 }: { item: EventItem; size?: number }) {
  return <ResourceItemIcon id={item.itemId} size={size} alt={item.name} />;
}

// ── Filterable item dropdown ─────────────────────────────────────────────────

// Matches the CharacterDropdown trigger (34px avatar + 2×5px padding + 2×1px border).
const ITEM_TRIGGER_HEIGHT = 46;

function ItemSelector({
  theme,
  value,
  onChange,
  inputStyle,
}: {
  theme: AppTheme;
  value: string | null;
  onChange: (itemId: string | null) => void;
  inputStyle: React.CSSProperties;
}) {
  const [search, setSearch] = useState("");

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ITEM_CATEGORIES.flatMap((cat) => {
      const labelMatches = cat.label.toLowerCase().includes(q);
      const items = EVENT_ITEMS.filter(
        (item) =>
          item.category === cat.id &&
          (labelMatches || item.name.toLowerCase().includes(q) || item.slot.toLowerCase().includes(q)),
      );
      return items.length > 0 ? [{ id: cat.id, label: cat.label, items }] : [];
    });
  }, [search]);

  const selectedItem = value ? EVENT_ITEMS_BY_ID.get(value) ?? null : null;

  return (
    <div style={{ flex: 1, minWidth: 200 }}>
      <SearchableSelect
        theme={theme}
        sections={sections}
        selectedLabel={selectedItem?.name ?? null}
        getKey={(item) => item.id}
        onSelect={(item) => onChange(item.id)}
        ariaLabel="Item"
        placeholder="Search items..."
        inputStyle={inputStyle}
        triggerHeight={ITEM_TRIGGER_HEIGHT}
        emptyLabel="No items found"
        search={search}
        onSearchChange={setSearch}
        leading={selectedItem ? <ItemIcon item={selectedItem} size={18} /> : null}
        renderRow={(item, active) => (
          <>
            <ItemIcon item={item} size={22} />
            <span>{item.name}</span>
            <span
              style={{
                color: active ? theme.accentText : theme.muted,
                fontSize: "0.75rem",
                marginLeft: "auto",
                whiteSpace: "nowrap",
              }}
            >
              Lv.{item.level} &middot; {item.slot}
            </span>
          </>
        )}
      />
    </div>
  );
}

// ── Summary strip ────────────────────────────────────────────────────────────

function PlanSummary({
  theme,
  grandTotal,
  entryCount,
  clearEntries,
  panelStyle,
  clearAllButtonStyle,
}: {
  theme: AppTheme;
  grandTotal: { cost: number; booms: number };
  entryCount: number;
  clearEntries: () => void;
  panelStyle: React.CSSProperties;
  clearAllButtonStyle: React.CSSProperties;
}) {
  const statLabel: React.CSSProperties = { color: theme.muted };
  const statValue = statValueStyle(theme);
  return (
    <div className="fade-in panel-card" style={panelStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "2rem",
        }}
      >
        <div>
          <div className="tool-field-label" style={statLabel}>Total Expected Cost</div>
          <div style={{ ...statValue, color: theme.accentText }}>
            {formatMesoFull(grandTotal.cost)} mesos
          </div>
        </div>
        <div>
          <div className="tool-field-label" style={statLabel}>Expected Spares</div>
          <div style={{ ...statValue, color: grandTotal.booms > 0 ? statusText(theme, "danger") : theme.text }}>
            {grandTotal.booms === 0 ? "0" : grandTotal.booms.toFixed(1)}
          </div>
        </div>
        <div>
          <div className="tool-field-label" style={statLabel}>Items</div>
          <div style={statValue}>{entryCount}</div>
        </div>
        <ConfirmButton
          theme={theme}
          label="Clear All"
          title="Clear all items?"
          message="This removes every item from the plan. This can't be undone."
          confirmLabel="Clear all"
          onConfirm={clearEntries}
          style={{ ...clearAllButtonStyle, marginLeft: "auto" }}
        />
      </div>
    </div>
  );
}

// ── Empty state ──────────────────────────────────────────────────────────────

function EmptyPlanState({ theme, panelStyle }: { theme: AppTheme; panelStyle: React.CSSProperties }) {
  return (
    <div className="fade-in panel-card" style={{ ...panelStyle, textAlign: "center" }}>
      <div style={{ fontSize: "0.9rem", fontWeight: 800, color: theme.text }}>
        No items in the plan yet
      </div>
      <div style={{ marginTop: 6, fontSize: "0.82rem", fontWeight: 600, color: theme.muted, lineHeight: 1.5 }}>
        Pick an item above with its current and target stars, then add it. Each item you add is
        grouped under its character with the expected meso cost and spares for the whole plan.
      </div>
    </div>
  );
}

// ── Per-character plan panel with sortable table ─────────────────────────────

type SortKey = "item" | "current" | "target" | "cost" | "spares";
interface SortState {
  key: SortKey;
  dir: 1 | -1;
}
interface PlanRow {
  entry: PlannerEntry;
  cost: EntryCost;
}

const SORT_COLUMNS: { key: SortKey; label: string; align: "left" | "right" }[] = [
  { key: "item", label: "Item", align: "left" },
  { key: "current", label: "Current", align: "right" },
  { key: "target", label: "Target", align: "right" },
  { key: "cost", label: "Exp. Cost", align: "right" },
  { key: "spares", label: "Spares", align: "right" },
];

// Read-only per-entry option columns (not sortable).
const STATUS_COLUMNS = ["Safeguard", "Boom Red."];

function sortValue(row: PlanRow, key: SortKey): string | number {
  switch (key) {
    case "item": return EVENT_ITEMS_BY_ID.get(row.entry.itemId)?.name ?? "";
    case "current": return row.entry.currentStar;
    case "target": return row.entry.targetStar;
    case "cost": return row.cost.cost;
    case "spares": return row.cost.booms;
  }
}

/** aria-sort value and header arrow for a column under the current sort. */
function sortIndicator(
  sort: SortState | null,
  key: SortKey,
): { ariaSort: "ascending" | "descending" | undefined; arrow: string } {
  if (sort?.key !== key) return { ariaSort: undefined, arrow: "" };
  return sort.dir === 1
    ? { ariaSort: "ascending", arrow: " ▲" }
    : { ariaSort: "descending", arrow: " ▼" };
}

function sortRows(rows: PlanRow[], sort: SortState | null): PlanRow[] {
  if (!sort) return rows;
  return [...rows].sort((a, b) => {
    const va = sortValue(a, sort.key);
    const vb = sortValue(b, sort.key);
    const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
    return cmp * sort.dir;
  });
}

// Matches the drop tracker's row delete button.
const REMOVE_BUTTON_STYLE: React.CSSProperties = {
  width: 28,
  height: 28,
  padding: 0,
  display: "grid",
  placeItems: "center",
  border: "none",
  fontSize: "0.9rem",
};

/** Read-only ✓/— cell for a per-entry option. */
function StatusCell({
  theme,
  on,
  tdStyle,
}: {
  theme: AppTheme;
  on: boolean;
  tdStyle: React.CSSProperties;
}) {
  return (
    <td style={{ ...tdStyle, textAlign: "center", color: on ? theme.accentText : theme.muted }}>
      {on ? "✓" : "—"}
    </td>
  );
}

function PlanRowCells({
  theme,
  entry,
  cost,
  item,
  tdStyle,
  removeEntry,
}: {
  theme: AppTheme;
  entry: PlannerEntry;
  cost: EntryCost;
  item: EventItem;
  tdStyle: React.CSSProperties;
  removeEntry: (id: string) => void;
}) {
  return (
    <>
      <td style={{ ...tdStyle, textAlign: "left", whiteSpace: "normal" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ItemIcon item={item} size={26} />
          <div>
            <div>{item.name}</div>
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
              Lv.{item.level} {item.slot}
            </div>
          </div>
        </div>
      </td>
      <td style={tdStyle}>{entry.currentStar}★</td>
      <td style={tdStyle}>{entry.targetStar}★</td>
      <td style={tdStyle} title={`${formatMesoFull(cost.cost)} mesos`}>
        {formatMeso(cost.cost)}
      </td>
      <td style={{ ...tdStyle, color: cost.booms > 0 ? statusText(theme, "danger") : theme.muted }}>
        {cost.booms === 0 ? "0" : cost.booms.toFixed(1)}
      </td>
      {/* Tier > 1 overrides safeguard, so show the effective status. */}
      <StatusCell tdStyle={tdStyle} theme={theme} on={entry.safeguard && entry.boomTier <= 1} />
      <td style={{ ...tdStyle, textAlign: "center", color: entry.boomTier > 1 ? theme.text : theme.muted }}>
        {entry.boomTier > 1 ? `${entry.boomTier}×` : "—"}
      </td>
      <td style={tdStyle}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <ConfirmButton
            theme={theme}
            label="✕"
            ariaLabel={`Remove ${item.name}`}
            title="Remove this item?"
            message={`This removes ${item.name} from the plan. This can't be undone.`}
            confirmLabel="Remove"
            onConfirm={() => removeEntry(entry.id)}
            style={REMOVE_BUTTON_STYLE}
          />
        </div>
      </td>
    </>
  );
}

function CharacterPlanPanel({
  theme,
  name,
  record,
  rows,
  removeEntry,
  panelStyle,
}: {
  theme: AppTheme;
  name: string;
  record: StoredCharacterRecord | null;
  rows: PlanRow[];
  removeEntry: (id: string) => void;
  panelStyle: React.CSSProperties;
}) {
  // Sorting is per-panel: clicking a header only reorders this character's table.
  const [sort, setSort] = useState<SortState | null>(null);
  const onSort = (key: SortKey) =>
    setSort((s) => (s && s.key === key ? { key, dir: -s.dir as 1 | -1 } : { key, dir: 1 }));

  const sortedRows = sortRows(rows, sort);
  const subtotal = rows.reduce((s, r) => s + r.cost.cost, 0);

  const thStyle: React.CSSProperties = {
    padding: "10px 14px",
    borderBottom: `2px solid ${theme.border}`,
  };
  const thButtonStyle: React.CSSProperties = {
    background: "none",
    border: "none",
    padding: 0,
    fontSize: "0.75rem",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    color: theme.muted,
    whiteSpace: "nowrap",
  };
  const tdStyle: React.CSSProperties = {
    ...dataTableTd(theme),
    padding: "12px 14px",
    textAlign: "right",
    whiteSpace: "nowrap",
  };

  return (
    <div className="fade-in panel-card" style={{ ...panelStyle, padding: 0 }}>
      <div
        style={{
          // Tighter underneath: the header reads as a label for the table, so it
          // sits closer to it than to the panel's top edge.
          padding: "1rem 1.25rem 0.55rem",
          display: "flex",
          alignItems: "center",
          gap: "0.7rem",
        }}
      >
        <CharacterAvatarBox theme={theme} record={record} size={42} />
        <div>
          <h2 style={{ fontSize: "0.9rem", fontWeight: 800, color: theme.text, margin: 0 }}>
            {name}
          </h2>
          {record && (
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
              Lv.{record.level} {record.jobName}
            </div>
          )}
        </div>
        <div
          style={{
            marginLeft: "auto",
            fontSize: "0.75rem",
            fontWeight: 700,
            color: theme.accentText,
          }}
        >
          {formatMesoFull(subtotal)} mesos
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table className="ep-plan-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {SORT_COLUMNS.map((col) => {
                const { ariaSort, arrow } = sortIndicator(sort, col.key);
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={{ ...thStyle, textAlign: col.align }}
                  >
                    <button
                      type="button"
                      className="tool-btn"
                      onClick={() => onSort(col.key)}
                      style={thButtonStyle}
                    >
                      {col.label}
                      {arrow}
                    </button>
                  </th>
                );
              })}
              {STATUS_COLUMNS.map((label) => (
                <th key={label} scope="col" style={{ ...thStyle, textAlign: "center" }}>
                  <span style={thButtonStyle}>{label}</span>
                </th>
              ))}
              <th scope="col" style={thStyle}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedRows.map(({ entry, cost }) => {
              const item = EVENT_ITEMS_BY_ID.get(entry.itemId);
              if (!item) return null;
              return (
                <tr key={entry.id}>
                  <PlanRowCells
                    theme={theme}
                    entry={entry}
                    cost={cost}
                    item={item}
                    tdStyle={tdStyle}
                    removeEntry={removeEntry}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Event settings ───────────────────────────────────────────────────────────

function EventSettingsSection({
  theme, costDiscount, boomReduction, safeguard, mvp, boomTier,
  setCostDiscount, setBoomReduction, setSafeguard, setMvp, setBoomTier,
  selectStyle,
}: {
  theme: AppTheme;
  costDiscount: boolean;
  boomReduction: boolean;
  safeguard: boolean;
  mvp: MvpTier;
  boomTier: number;
  setCostDiscount: (v: boolean) => void;
  setBoomReduction: (v: boolean) => void;
  setSafeguard: (v: boolean) => void;
  setMvp: (v: MvpTier) => void;
  setBoomTier: (v: number) => void;
  selectStyle: React.CSSProperties;
}) {
  // The next item's Enhancement Mode tier > 1 overrides its safeguard, so disable
  // that toggle. The events stay enabled — they stack with Enhancement Mode and
  // apply to every entry.
  const tierActive = boomTier > 1;
  const rowStyle: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" };
  const labelStyle: React.CSSProperties = { color: theme.muted, marginBottom: 0, minWidth: 110 };
  // Left-column labels (Events, MVP) hug their controls more tightly.
  const narrowLabelStyle: React.CSSProperties = { ...labelStyle, minWidth: 60 };
  return (
    <div className="ep-form-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "0.75rem" }}>
      <div className="ep-setting-row" style={rowStyle}>
        <span className="section-label" style={narrowLabelStyle}>Events</span>
        <Toggle theme={theme} label="30% Off Cost" checked={costDiscount} style={toggleControlStyle} onChange={setCostDiscount} />
        <Toggle theme={theme} label="30% Boom Reduction" checked={boomReduction} style={toggleControlStyle} onChange={setBoomReduction} />
      </div>
      <div className="ep-setting-row" style={rowStyle}>
        <span className="section-label" style={labelStyle}>Options</span>
        <Toggle theme={theme} label="Safeguard (15-17)" checked={safeguard} disabled={tierActive} style={toggleControlStyle} onChange={setSafeguard} />
      </div>
      <div className="ep-setting-row" style={rowStyle}>
        <span className="section-label" style={narrowLabelStyle}>MVP</span>
        <select
          className="tool-select"
          value={mvp}
          onChange={(e) => setMvp(e.target.value as MvpTier)}
          style={{ ...selectStyle, ...controlHeightStyle, width: 130 }}
        >
          {MVP_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div className="ep-setting-row" style={rowStyle}>
        <span className="section-label" style={labelStyle}>Enhancement Mode</span>
        <input
          type="range"
          min={1}
          max={BOOM_TIER_COUNT}
          step={1}
          value={boomTier}
          onChange={(e) => setBoomTier(Number(e.target.value))}
          aria-label="Enhancement Mode tier"
          aria-valuetext={`Tier ${boomTier}`}
          style={{ flex: 1, minWidth: 140, accentColor: theme.accent, cursor: "pointer" }}
        />
        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: theme.text, minWidth: 52 }}>
          Tier {boomTier}
        </span>
      </div>
    </div>
  );
}

// ── Add item form ─────────────────────────────────────────────────────────────

function AddItemForm({
  theme, form, patchForm, characters, itemMaxStar, canAdd, addHint, handleAdd, styles,
}: {
  theme: AppTheme;
  form: FormState;
  patchForm: (patch: Partial<FormState>) => void;
  characters: StoredCharacterRecord[];
  itemMaxStar: number;
  canAdd: boolean;
  addHint: string | null;
  handleAdd: () => void;
  styles: ReturnType<typeof toolStyles>;
}) {
  return (
    <div className="ep-form-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "0.75rem", alignItems: "end" }}>
      <div>
        <div className="section-label" style={{ color: theme.muted, marginBottom: 4, fontSize: "0.75rem" }}>Character</div>
        <div style={{ display: "flex", gap: 6 }}>
          <CharacterDropdown
            theme={theme}
            characters={characters}
            selectedCharName={form.char === "" ? null : form.char}
            onCharChange={(name) => patchForm({ char: name ?? "" })}
            inputStyle={styles.inputStyle}
            nullOption={{ label: "Unspecified", subtitle: "No character" }}
            extraOption={{ value: "__custom__", label: "Other", subtitle: "Enter a name" }}
            triggerStyle={{ maxWidth: "none", minWidth: 160 }}
          />
          {form.char === "__custom__" && (
            <input className="tool-input" type="text" value={form.charCustom} onChange={(e) => patchForm({ charCustom: e.target.value })} placeholder="Character name" aria-label="Character name" style={{ ...styles.inputStyle, flex: 1, minWidth: 0, alignSelf: "stretch" }} />
          )}
        </div>
      </div>
      <div>
        <div className="section-label" style={{ color: theme.muted, marginBottom: 4, fontSize: "0.75rem" }}>Item</div>
        <ItemSelector theme={theme} value={form.item} onChange={(v) => patchForm({ item: v })} inputStyle={styles.inputStyle} />
      </div>
      <div>
        <div className="section-label" style={{ color: theme.muted, marginBottom: 4, fontSize: "0.75rem" }}>Stars</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select className="tool-select" value={form.currentStar} onChange={(e) => patchForm({ currentStar: Number(e.target.value) })} style={{ ...styles.selectStyle, width: 80 }}>
            {Array.from({ length: itemMaxStar }, (_, i) => i).map((s) => <option key={s} value={s}>{s}★</option>)}
          </select>
          <span style={{ color: theme.muted, fontWeight: 700, fontSize: "0.82rem" }}>→</span>
          <select className="tool-select" value={form.targetStar} onChange={(e) => patchForm({ targetStar: Number(e.target.value) })} style={{ ...styles.selectStyle, width: 80 }}>
            {Array.from({ length: itemMaxStar }, (_, i) => i + 1).map((s) => <option key={s} value={s}>{s}★</option>)}
          </select>
        </div>
      </div>
      <div>
        <div className="section-label" style={{ color: theme.muted, marginBottom: 4, fontSize: "0.75rem" }}>Replace Cost</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <ToolNumberInput min={0} value={form.replaceCost} onKeyDown={replaceZeroOnDigit} onCommit={(value) => patchForm({ replaceCost: value })} placeholder="0" style={{ ...styles.inputStyle, ...controlHeightStyle, width: 120 }} />
          <ActionButton theme={theme} label="+ Add" disabled={!canAdd} onClick={handleAdd} style={{ marginLeft: "auto", ...controlHeightStyle, padding: "0 22px" }} />
        </div>
        {addHint && (
          <div role="status" style={{ marginTop: 6, fontSize: "0.75rem", fontWeight: 600, color: statusText(theme, "danger") }}>
            {addHint}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main workspace ───────────────────────────────────────────────────────────

export default function EventPlannerWorkspace({ theme }: { theme: AppTheme }) {
  const {
    mounted,
    characters,
    state,
    setCostDiscount,
    setBoomReduction,
    setMvp,
    addEntry,
    removeEntry,
    clearEntries,
    entryCosts,
    grandTotal,
  } = useEventPlannerState();

  const styles = toolStyles(theme);

  // ── Add-item form state ──

  const { form, patchForm, itemMaxStar, canAdd, addHint, handleAdd } =
    useEventPlannerForm(addEntry);

  // ── Group entries by character ──

  const charByName = useMemo(
    () => new Map(characters.map((c) => [c.characterName, c])),
    [characters],
  );

  const groupedEntries = useMemo(() => {
    const groups = new Map<string, PlanRow[]>();
    state.entries.forEach((entry, idx) => {
      const key = entry.characterName || "Unspecified";
      const arr = groups.get(key) ?? [];
      arr.push({ entry, cost: entryCosts[idx] });
      groups.set(key, arr);
    });
    return groups;
  }, [state.entries, entryCosts]);

  // ── Styles ──

  const panelStyle: React.CSSProperties = styles.sectionPanel;

  const clearAllButtonStyle: React.CSSProperties = {
    padding: "6px 14px", borderRadius: "8px", fontSize: "0.75rem", fontWeight: 700,
    color: statusText(theme, "danger"), background: theme.timerBg, border: `1px solid ${theme.border}`,
    userSelect: "none",
  };

  if (!mounted) return null;

  return (
    <div className="page-content">
      <style>{`
        /* !important beats the inline borderBottom from dataTableTd, so the last
           row's line doesn't double up against the panel's own bottom border. */
        .ep-plan-table tbody tr:last-child td { border-bottom: none !important; }

        /* Keeps the columns readable rather than crushed. The wrapper's
           overflow-x: auto scrolls it on a narrow screen. */
        .ep-plan-table { min-width: 760px; }
        /* Line the outer columns up with the panel header's 1.25rem inset
           instead of stopping short of it. */
        .ep-plan-table th:first-child,
        .ep-plan-table td:first-child { padding-left: 1.25rem; }
        .ep-plan-table th:last-child,
        .ep-plan-table td:last-child { padding-right: 1.25rem; }
        /* A flex item's automatic minimum size is its min-content width, and a
           select's min-content is its widest option, so a long character name
           would push the row wider than the screen instead of shrinking it. */
        .ep-setting-row > * { min-width: 0; }
        @media (max-width: 860px) {
          .ep-form-grid { grid-template-columns: minmax(0, 1fr) !important; }
          /* Stack each settings row: label on its own line, controls filling
             the full width below (the boom slider + value wrap to a new line). */
          .ep-setting-row > .section-label { flex-basis: 100%; }
          .ep-setting-row > .tool-btn { flex: 1; justify-content: center; }
          .ep-setting-row > .tool-select { flex: 1; }
        }
        @media (max-width: 560px) {
          /* Two pills sharing a phone-width row leaves each too narrow for its
             label ("30% Boom Reduction", "Safeguard (15-17)"), which then wraps
             mid-phrase. One per row instead. */
          .ep-setting-row > .tool-btn { flex-basis: 100%; }
        }
      `}</style>

      <div className="tool-container">
        <ToolHeader
          theme={theme}
          title="Event Planner"
          description="Star force spending for the whole event, item by item."
        />

        {/* Settings + add form share one panel to keep the header area short. */}
        <div className="fade-in panel-card" style={{ ...panelStyle, overflow: "visible", position: "relative", zIndex: 10 }}>
          <EventSettingsSection
            theme={theme}
            costDiscount={state.costDiscount}
            boomReduction={state.boomReduction}
            safeguard={form.safeguard}
            mvp={state.mvp}
            boomTier={form.boomTier}
            setCostDiscount={setCostDiscount}
            setBoomReduction={setBoomReduction}
            setSafeguard={(v) => patchForm({ safeguard: v })}
            setMvp={setMvp}
            setBoomTier={(v) => patchForm({ boomTier: v })}
            selectStyle={styles.selectStyle}
          />
          <PanelDivider theme={theme} />
          <AddItemForm
            theme={theme}
            form={form}
            patchForm={patchForm}
            characters={characters}
            itemMaxStar={itemMaxStar}
            canAdd={canAdd}
            addHint={addHint}
            handleAdd={handleAdd}
            styles={styles}
          />
        </div>

        {state.entries.length === 0 && <EmptyPlanState theme={theme} panelStyle={panelStyle} />}

        {state.entries.length > 0 && (
          <PlanSummary
            theme={theme}
            grandTotal={grandTotal}
            entryCount={state.entries.length}
            clearEntries={clearEntries}
            panelStyle={panelStyle}
            clearAllButtonStyle={clearAllButtonStyle}
          />
        )}

        {Array.from(groupedEntries.entries()).map(([name, rows]) => (
          <CharacterPlanPanel
            key={name}
            theme={theme}
            name={name}
            record={charByName.get(name) ?? null}
            rows={rows}
            removeEntry={removeEntry}
            panelStyle={panelStyle}
          />
        ))}
      </div>
    </div>
  );
}
