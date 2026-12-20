"use client";

import { useMounted } from "../../../lib/useMounted";
import Image from "next/image";
import type { CSSProperties } from "react";
import { STATUS, statusText } from "../../../components/statusColors";
import { ToolHeader } from "../../../components/ToolHeader";
import {
  BOSSES,
  BOSS_GROUPS,
  DEFAULT_MAX_PARTY,
  PRESETS,
} from "./bosses";
import { formatMesoFull } from "../format";
import {
  type BossRow,
  type CharacterEntry,
  type CharacterProgress,
  checkBg,
} from "./boss-crystals-types";
import { statValueStyle } from "../shared-styles";
import { useBossCrystalsState } from "./useBossCrystalsState";
import { AddCharacterNameDialog } from "../AddCharacterNameDialog";
import { AddCharacterCard } from "../AddCharacterCard";
import { CardActions } from "../TrackerCard";
import { ToolDialog } from "../ToolDialog";
import { useCardReorder, type CardDragProps } from "../useCardReorder";
import { Z } from "../zIndex";
import { ConfirmButton } from "../../../components/ConfirmButton";
import { theme, lightDark } from "../../../components/themes";

// -- Style helpers ------------------------------------------------------------

// 64px card-header avatar fallback (picker rows use CharacterPickerRow).
function bcAvatarFallbackStyle(): CSSProperties {
  return {
    width: 64,
    height: 64,
    borderRadius: "10px",
    background: theme.accentSoft,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "1.5rem",
    color: theme.accentText,
    fontWeight: 800,
    flexShrink: 0,
  };
}

// Colors only; static settings come from the `.tool-input` class.
function bcPresetBtnStyle(): CSSProperties {
  return {
    padding: "5px 12px",
    borderRadius: "8px",
    fontSize: "0.75rem",
    fontWeight: 800,
    color: theme.accentText,
    background: theme.accentSoft,
    border: `1px solid ${theme.border}`,
  };
}

function bcClearPresetBtnStyle(): CSSProperties {
  return {
    marginLeft: "auto",
    padding: "5px 12px",
    borderRadius: "8px",
    fontSize: "0.75rem",
    fontWeight: 800,
    color: statusText("danger"),
    background: "transparent",
    border: `1px solid ${STATUS.danger.fill}33`,
  };
}

function bcSummaryBarStyle(): CSSProperties {
  return {
    position: "sticky",
    top: 0,
    zIndex: Z.sticky,
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: "14px",
    padding: "1rem 1.5rem",
    marginBottom: "1.25rem",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "1rem",
    boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
  };
}

function bcControlsPanelStyle(): CSSProperties {
  return {
    background: theme.panel, border: `1px solid ${theme.border}`, padding: "1.25rem", marginBottom: "1.25rem",
    display: "flex",
    flexWrap: "wrap",
    gap: "0.75rem",
    alignItems: "center",
  };
}

// Colors from theme; compact sizing is context-specific (kept inline). Border,
// radius, font-family and cursor come from the `.tool-select` class.
function bcPartySizeSelectStyle(): CSSProperties {
  return {
    background: theme.timerBg,
    borderColor: theme.border,
    color: theme.text,
    padding: "2px 6px",
    fontSize: "0.75rem",
  };
}

// Footer summary under the boss list: per-character crystals/mesos on the left,
// the world's running 180-cap total pushed to the right.
function bcDialogPreviewRowStyle(): CSSProperties {
  return {
    display: "flex",
    alignItems: "baseline",
    gap: "0.5rem",
    flexWrap: "wrap",
    paddingTop: "0.75rem",
    borderTop: `1px solid ${theme.border}`,
    fontSize: "0.82rem",
    fontWeight: 700,
    color: theme.text,
  };
}

const bcCheckboxBase: CSSProperties = {
  width: 18,
  height: 18,
  borderRadius: 5,
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "background 0.15s, border-color 0.15s",
};

const bcCardCheckboxBase: CSSProperties = {
  width: 16,
  height: 16,
  borderRadius: 4,
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "background 0.15s, border-color 0.15s",
};

function bcSummaryLabelStyle(): CSSProperties {
  return {
    fontFamily: "var(--font-heading)",
    fontSize: "0.9rem",
    color: theme.text,
  };
}

function bcSummaryValueStyle(): CSSProperties {
  return { ...statValueStyle(), color: theme.accentText };
}

function bcBossGroupLabelStyle(): CSSProperties {
  return {
    fontSize: "0.75rem",
    fontWeight: 800,
    color: theme.muted,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    padding: "0.5rem 8px 0.15rem",
  };
}

// -- Sub-components -----------------------------------------------------------

function CharacterCard({
  char,
  income,
  serverMult,
  isDragging,
  isDropTarget,
  dragProps,
  onEdit,
  onDelete,
  onToggleCleared,
  onSetAllCleared,
}: {
  char: CharacterEntry;
  income: CharacterProgress;
  serverMult: number;
  isDragging: boolean;
  isDropTarget: boolean;
  dragProps: CardDragProps;
  onEdit: () => void;
  onDelete: () => void;
  onToggleCleared: (bossIndex: number) => void;
  onSetAllCleared: (cleared: boolean) => void;
}) {
  const selected = char.bosses.flatMap((b, bi) =>
    b.checked ? [{ ...b, boss: BOSSES[bi], index: bi }] : [],
  );
  const allCleared = selected.length > 0 && selected.every((b) => b.cleared);

  // `muted` reads too dim in dark mode; lift the subtext halfway to `text` there.
  const subtitleRowStyle: CSSProperties = {
    fontSize: "0.82rem",
    fontWeight: 700,
    color: lightDark(theme.muted, `color-mix(in srgb, ${theme.muted}, ${theme.text})`),
    whiteSpace: "nowrap",
    lineHeight: 1.4,
  };

  return (
    <div
      className="fade-in bc-card panel-card card-reorder-surface"
      {...dragProps}
      style={{
        background: theme.panel,
        border: `1px solid ${isDropTarget ? theme.accent : theme.border}`,
        borderRadius: "14px",
        padding: "1.25rem",
        opacity: isDragging ? 0.4 : 1,
        cursor: "grab",
      }}
    >
      {/* Character header */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.75rem",
          marginBottom: "0.75rem",
        }}
      >
        {char.imageURL ? (
          <Image
            src={char.imageURL}
            alt={char.name}
            width={64}
            height={64}
            unoptimized
            style={{
              borderRadius: "10px",
              background: theme.timerBg,
              objectFit: "contain",
              flexShrink: 0,
            }}
          />
        ) : (
          <div style={bcAvatarFallbackStyle()}>
            {char.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Name + actions on one row */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.2rem" }}>
            <div
              style={{
                flex: 1,
                minWidth: 0,
                fontFamily: "var(--font-heading)",
                fontSize: "0.9rem",
                fontWeight: 800,
                color: theme.text,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {char.name}
            </div>
            <CardActions
              onDelete={onDelete}
              onEdit={onEdit}
              editTitle="Edit bosses"
              allDone={allCleared}
              onToggleAll={onSetAllCleared}
              toggleOnTitle="Mark all bosses cleared"
              toggleOffTitle="Unmark all bosses"
            />
          </div>
          {/* Crystal count and meso count, one per row */}
          <div style={subtitleRowStyle}>
            {income.crystals}/14 crystals
            {income.monthlyCrystals > 0 ? ` +${income.monthlyCrystals} monthly` : ""}
          </div>
          <div style={subtitleRowStyle}>{formatMesoFull(income.weeklyMeso)} mesos</div>
        </div>
      </div>

      {/* Boss list */}
      <div
        style={{
          borderTop: `1px solid ${theme.border}`,
          paddingTop: "0.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "1px",
        }}
      >
        {selected.length === 0 ? (
          <div
            style={{
              fontSize: "0.75rem",
              color: theme.muted,
              fontStyle: "italic",
              padding: "0.25rem 0",
            }}
          >
            No bosses selected
          </div>
        ) : (
          selected.map((b) => (
            <div
              key={b.boss.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "0.75rem",
                color: theme.text,
                fontWeight: 600,
                padding: "1.5px 0",
              }}
            >
              <button
                type="button"
                className="btn-reset bc-btn"
                aria-pressed={!!b.cleared}
                onClick={() => onToggleCleared(b.index)}
                title={b.cleared ? "Mark as not cleared" : "Mark as cleared this week"}
                style={{
                  ...bcCardCheckboxBase,
                  border: `2px solid ${b.cleared ? theme.accent : theme.border}`,
                  background: b.cleared ? theme.accent : "transparent",
                }}
              >
                {b.cleared && (
                  <span style={{ color: theme.accentOn, fontSize: "0.75rem", fontWeight: 800, lineHeight: 1 }}>
                    ✓
                  </span>
                )}
              </button>
              <Image
                src={b.boss.icon}
                alt=""
                width={18}
                height={18}
                unoptimized
                style={{
                  borderRadius: "3px",
                  objectFit: "cover",
                  flexShrink: 0,
                  opacity: b.cleared ? 0.55 : 1,
                }}
              />
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: 1,
                  textDecoration: b.cleared ? "line-through" : "none",
                  color: b.cleared ? theme.muted : theme.text,
                }}
              >
                {b.boss.name}
              </span>
              <span
                style={{
                  fontSize: "0.75rem",
                  color: theme.muted,
                  marginLeft: "4px",
                  flexShrink: 0,
                }}
              >
                {b.partySize > 1 ? `${b.partySize}p · ` : ""}
                {formatMesoFull(b.boss.meso / b.partySize / serverMult)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function BossSelectionDialog({
  title,
  serverMult,
  bosses,
  disabled,
  preview,
  worldCrystals,
  showBack,
  confirmLabel,
  onToggle,
  onPartyChange,
  onPreset,
  onBack,
  onCancel,
  onConfirm,
}: {
  title: string;
  serverMult: number;
  bosses: BossRow[];
  disabled: Set<number>;
  preview: { weeklyMeso: number; crystals: number; monthlyCrystals: number };
  /** World-wide weekly crystals once this dialog is confirmed, against the 180 cap. */
  worldCrystals: number;
  showBack: boolean;
  confirmLabel: string;
  onToggle: (bi: number) => void;
  onPartyChange: (bi: number, val: number) => void;
  onPreset: (key: string) => void;
  onBack: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {

  const footer = (
    <>
      {showBack && (
        <button
          type="button"
          className="tool-btn tool-dialog-btn"
          onClick={onBack}
          style={{ marginRight: "auto" }}
        >
          Back
        </button>
      )}
      <button
        type="button"
        className="tool-btn tool-dialog-btn"
        onClick={onCancel}
      >
        Cancel
      </button>
      <button
        type="button"
        className="tool-dialog-btn-primary tool-btn tool-dialog-btn"
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
    </>
  );

  return (
    <ToolDialog title={title} onClose={onCancel} footer={footer}>
      {/* Presets */}
      <div
        className="bc-presets"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.4rem",
          flexWrap: "wrap",
          marginBottom: "0.75rem",
          paddingBottom: "0.75rem",
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        <span
          className="bc-presets-label"
          style={{
            fontSize: "0.75rem",
            fontWeight: 800,
            color: theme.muted,
            marginRight: "0.25rem",
          }}
        >
          Presets
        </span>
        {PRESETS.flatMap((p) => p.key === "" ? [] : [(
          <button
            key={p.key}
            type="button"
            className="btn-reset bc-btn bc-preset-btn"
            onClick={() => onPreset(p.key)}
            style={bcPresetBtnStyle()}
          >
            {p.label}
          </button>
        )])}
        <button
          type="button"
          className="btn-reset bc-btn bc-preset-btn bc-preset-clear"
          onClick={() => onPreset("")}
          style={bcClearPresetBtnStyle()}
        >
          Clear
        </button>
      </div>

      {/* Boss groups */}
      <div
        className="tool-dialog-scroll"
        style={{ flex: 1, minHeight: 0, overflowY: "auto", marginBottom: "0.75rem" }}
      >
        {BOSS_GROUPS.map((group) => (
          <div key={group.label}>
            {group.bossIndices.length > 1 && (
              <div style={bcBossGroupLabelStyle()}>
                {group.label}
              </div>
            )}
            {group.bossIndices.map((bi) => {
              const boss = BOSSES[bi];
              const row = bosses[bi];
              const isDisabled = disabled.has(bi);
              const maxParty = boss.maxParty ?? DEFAULT_MAX_PARTY;
              const checked = row.checked && !isDisabled;

              return (
                <div
                  key={boss.name}
                  className="bc-boss-row"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "4px 8px",
                    borderRadius: "8px",
                    opacity: isDisabled ? 0.4 : 1,
                  }}
                >
                  <button
                    type="button"
                    className="btn-reset"
                    aria-pressed={checked}
                    disabled={isDisabled}
                    onClick={() => onToggle(bi)}
                    style={{
                      ...bcCheckboxBase,
                      border: `2px solid ${checked ? theme.accent : theme.border}`,
                      background: checkBg(isDisabled, row.checked, theme.accent, theme.timerBg),
                      cursor: isDisabled ? "not-allowed" : "pointer",
                    }}
                  >
                    {checked && (
                      <span style={{ color: theme.accentOn, fontSize: "0.75rem", fontWeight: 800 }}>
                        ✓
                      </span>
                    )}
                  </button>
                  <Image
                    src={boss.icon}
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    style={{
                      borderRadius: "4px",
                      objectFit: "cover",
                      flexShrink: 0,
                      background: theme.panel,
                    }}
                  />
                  <button
                    type="button"
                    className="btn-reset"
                    disabled={isDisabled}
                    style={{
                      flex: 1,
                      textAlign: "left",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: theme.text,
                      cursor: isDisabled ? "not-allowed" : "pointer",
                    }}
                    onClick={() => onToggle(bi)}
                  >
                    {boss.name}
                  </button>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: theme.muted,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatMesoFull(boss.meso / serverMult)}
                  </span>
                  {checked && (
                    <select
                      value={row.partySize}
                      onChange={(e) => onPartyChange(bi, parseInt(e.target.value))}
                      className="tool-select"
                      style={bcPartySizeSelectStyle()}
                    >
                      {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n === 1 ? "1 person" : `${n} people`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Preview */}
      <div className="bc-dialog-preview" style={bcDialogPreviewRowStyle()}>
        <span>
          <span
            style={{
              color: preview.crystals >= 14 ? theme.accentText : theme.muted,
            }}
          >
            {preview.crystals}/14
          </span>
          {" crystals"}
          {preview.monthlyCrystals > 0 ? ` +${preview.monthlyCrystals} monthly` : ""}
          {" · "}
          <span style={{ color: theme.accentText }}>{formatMesoFull(preview.weeklyMeso)}</span>
          {" mesos"}
        </span>
        <span className="bc-dialog-world" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>
          {"World: "}
          <span
            style={{
              color: worldCrystals > 180 ? statusText("danger") : theme.accentText,
            }}
          >
            {worldCrystals}
          </span>
          {" / 180 crystals"}
        </span>
      </div>
    </ToolDialog>
  );
}

// -- Extracted Sections -------------------------------------------------------

function BossCrystalsControls({
  server,
  setServer,
  onClear,
}: {
  server: string;
  setServer: (s: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="fade-in panel-card bc-controls" style={bcControlsPanelStyle()}>
      <div
        className="bc-server-group"
        style={{
          display: "flex",
          gap: "4px",
          background: theme.timerBg,
          borderRadius: "10px",
          padding: "3px",
          border: `1px solid ${theme.border}`,
        }}
      >
        {(["heroic", "interactive"] as const).map((s) => (
          <button
            key={s}
            type="button"
            className="btn-reset bc-btn bc-server-opt"
            onClick={() => setServer(s)}
            style={{
              padding: "6px 14px",
              borderRadius: "8px",
              fontSize: "0.82rem",
              fontWeight: 800,
              textAlign: "center",
              color: server === s ? theme.accentText : theme.muted,
              background: server === s ? theme.accentSoft : "transparent",
            }}
          >
            {s === "heroic" ? "Heroic" : "Interactive"}
          </button>
        ))}
      </div>
      <div className="bc-actions" style={{ marginLeft: "auto", display: "flex", gap: "0.5rem" }}>
        <ConfirmButton
          label="Clear"
          title="Wipe all bosses?"
          message="This removes every character and their tracked bosses. This can't be undone."
          confirmLabel="Wipe all"
          onConfirm={onClear}
          className="bc-btn bc-action-btn"
          style={{ padding: "6px 14px", borderRadius: "10px", fontSize: "0.75rem", textAlign: "center" }}
        />
      </div>
    </div>
  );
}

function BossCrystalsSummary({
  totalWeeklyMeso,
  totalMonthlyMeso,
  totalCrystals,
  clearedMeso,
  clearedCrystals,
}: {
  totalWeeklyMeso: number;
  totalMonthlyMeso: number;
  totalCrystals: number;
  clearedMeso: number;
  clearedCrystals: number;
}) {
  const allCleared = totalCrystals > 0 && clearedCrystals >= totalCrystals;
  const overCap = totalCrystals > 180;
  return (
    <div className="fade-in bc-summary" style={bcSummaryBarStyle()}>
      <div className="bc-weekly" style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <div className="bc-summary-headline" style={{ display: "flex", alignItems: "baseline", gap: "6px", flexWrap: "wrap" }}>
          <span style={bcSummaryLabelStyle()}>Weekly:</span>
          <span className="bc-summary-value" style={bcSummaryValueStyle()}>{formatMesoFull(totalWeeklyMeso)} mesos</span>
          {totalMonthlyMeso > 0 && (
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: theme.muted }}>
              + {formatMesoFull(totalMonthlyMeso)} mesos (monthly)
            </span>
          )}
        </div>
        <div
          className="bc-pill"
          style={{
            padding: "4px 12px",
            borderRadius: "10px",
            background: overCap ? `${STATUS.danger.fill}22` : theme.accentSoft,
            fontSize: "0.75rem",
            fontWeight: 800,
            whiteSpace: "nowrap",
            color: overCap ? statusText("danger") : theme.accentText,
          }}
        >
          {totalCrystals} / 180 crystals
        </div>
      </div>
      {clearedCrystals > 0 && (
        <div className="bc-progress" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div className="bc-summary-headline" style={{ display: "flex", alignItems: "baseline", gap: "6px", flexWrap: "wrap" }}>
            <span style={bcSummaryLabelStyle()}>Weekly Progress:</span>
            <span className="bc-summary-value" style={bcSummaryValueStyle()}>{formatMesoFull(clearedMeso)} mesos</span>
          </div>
          <div
            className="bc-pill"
            style={{
              padding: "4px 12px",
              borderRadius: "10px",
              background: allCleared ? theme.accent : theme.accentSoft,
              fontSize: "0.75rem",
              fontWeight: 800,
              whiteSpace: "nowrap",
              color: allCleared ? theme.accentOn : theme.accentText,
            }}
          >
            {clearedCrystals} / {totalCrystals} crystals
          </div>
        </div>
      )}
    </div>
  );
}

function BossCrystalsEmptyState({ server }: { server: string }) {
  return (
    <div
      className="tool-panel fade-in panel-card"
      style={{ padding: "1.5rem", textAlign: "center" }}
    >
      <h2 className="tool-panel-title" style={{ marginBottom: "0.35rem" }}>
        No {server === "heroic" ? "Heroic" : "Interactive"} characters yet
      </h2>
      <div style={{ fontSize: "0.82rem", color: theme.muted, fontWeight: 600 }}>
        Add a character to start tracking weekly boss crystals and meso income. Your totals appear here once you do.
      </div>
    </div>
  );
}

// -- Main Component -----------------------------------------------------------

export default function BossCrystalsWorkspace() {
  const mounted = useMounted();

  const {
    server, setServer, visibleCharacters,
    totalWeeklyMeso, totalMonthlyMeso, totalCrystals, clearedMeso, clearedCrystals, serverMult,
    dialog, dialogBosses, dialogDisabled, dialogPreview, dialogWorldCrystals,
    dialogTitle, showBossDialog, namePicker,
    openAdd, proceedToBosses, confirmAdd, openEdit, confirmEdit,
    deleteCharacter, toggleBossCleared, setAllBossesCleared, reorderCharacters, toggleDialogBoss, setDialogParty, applyPreset,
    clearData, closeDialog, goBackToAddName,
  } = useBossCrystalsState(mounted);

  const { dragProps, isDragging, isDropTarget } = useCardReorder(reorderCharacters);

  // -- Render -----------------------------------------------------------------

  if (!mounted) return null;

  return (
    <>
      <style>{`
        .bc-card { transition: box-shadow 0.15s, opacity 0.15s, border-color 0.15s; }
        .bc-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
        .bc-btn { transition: background 0.15s; cursor: pointer; user-select: none; }
        .bc-boss-row:hover { background: ${theme.accentSoft} !important; }
        @media (max-width: 860px) {
          .bc-server-group { width: 100%; }
          .bc-server-opt { flex: 1; }
          .bc-actions { margin-left: 0 !important; width: 100%; }
          .bc-action-btn { flex: 1; }
          .bc-summary { padding: 0.85rem 1rem !important; gap: 0.85rem !important; }
          .bc-weekly, .bc-progress {
            width: 100%;
            margin-left: 0 !important;
            flex-direction: column;
            align-items: center;
            gap: 0.1rem;
            text-align: center;
          }
          .bc-summary-headline {
            width: 100%;
            justify-content: center;
          }
          .bc-summary-value { font-size: 1.15rem !important; }
          .bc-pill {
            padding: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            font-size: 0.8rem !important;
            font-weight: 700 !important;
            color: ${theme.muted} !important;
          }
          /* The dialog footer wraps to two lines here; center both instead of
             leaving the world total pinned to the right edge of its own line. */
          .bc-dialog-preview { justify-content: center; text-align: center; }
          .bc-dialog-world { width: 100%; margin-left: 0 !important; }
          .bc-presets-label { width: 100%; margin-right: 0 !important; margin-bottom: 0.1rem; }
          .bc-preset-btn { flex: 1 1 28%; margin-left: 0 !important; text-align: center; }
        }
      `}</style>

      <div className="page-content">
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <ToolHeader
            title="Boss Crystal Tracker"
            description="Weekly crystal income, per character and in total."
          />

          <BossCrystalsControls
            server={server}
            setServer={setServer}
            onClear={clearData}
          />

          {visibleCharacters.length > 0 ? (
            <BossCrystalsSummary
              totalWeeklyMeso={totalWeeklyMeso}
              totalMonthlyMeso={totalMonthlyMeso}
              totalCrystals={totalCrystals}
              clearedMeso={clearedMeso}
              clearedCrystals={clearedCrystals}
            />
          ) : (
            <BossCrystalsEmptyState server={server} />
          )}

          {/* Card grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: "1rem",
              alignItems: "start",
            }}
          >
            {visibleCharacters.map(({ char, index, income }) => (
              <CharacterCard
                key={char.name}
                char={char}
                income={income}
                serverMult={serverMult}
                isDragging={isDragging(index)}
                isDropTarget={isDropTarget(index)}
                dragProps={dragProps(index)}
                onEdit={() => openEdit(index)}
                onDelete={() => deleteCharacter(index)}
                onToggleCleared={(bi) => toggleBossCleared(index, bi)}
                onSetAllCleared={(cleared) => setAllBossesCleared(index, cleared)}
              />
            ))}

            {/* Add character card */}
            <AddCharacterCard key={server} onClick={openAdd} />
          </div>
        </div>
      </div>

      {/* Dialogs */}
      {dialog?.type === "add-name" && (
        <AddCharacterNameDialog
          picker={namePicker}
          onNext={proceedToBosses}
          onClose={closeDialog}
        />
      )}

      {showBossDialog && (
        <BossSelectionDialog
          title={dialogTitle}
          serverMult={serverMult}
          bosses={dialogBosses}
          disabled={dialogDisabled}
          preview={dialogPreview}
          worldCrystals={dialogWorldCrystals}
          showBack={dialog?.type === "add-bosses"}
          confirmLabel={dialog?.type === "add-bosses" ? "Add" : "Save"}
          onToggle={toggleDialogBoss}
          onPartyChange={setDialogParty}
          onPreset={applyPreset}
          onBack={goBackToAddName}
          onCancel={closeDialog}
          onConfirm={dialog?.type === "add-bosses" ? confirmAdd : confirmEdit}
        />
      )}
    </>
  );
}
