"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { STATUS, statusText } from "../../../components/statusColors";
import { ToolHeader } from "../../../components/ToolHeader";
import { ConfirmButton } from "../../../components/ConfirmButton";
import { CharacterSyncPanel } from "../../../components/CharacterSyncPanel";
import { ItemIcon } from "../../../components/ResourceImage";
import HoverTooltip from "../../../components/HoverTooltip";
import { Field } from "../shared-ui";
import { replaceZeroOnDigit } from "../numberInputHandlers";
import { useMysticFrontierState, type SlotState } from "./useMysticFrontierState";
import { BonusItemPicker, FamiliarPicker, LinePicker } from "./pickers";
import { FamiliarCardSprite } from "../../../components/FamiliarCardSprite";
import { getMfFamiliar } from "./familiars";
import { isPrepatchEpicLine } from "./potentialEngine";
import {
  MF_RARITY_DICE, MF_RARITY_LABELS, MF_RARITY_ORDER, type MfElement, type MfRarity,
} from "./types";
import { formatBonusEffect, type MfBonusItem } from "./bonusItemsData";
import type { RerollSuggestion, ScoreResult } from "./calc";
import { theme, alpha } from "../../../components/themes";

// ── palette ──────────────────────────────────────────────────────────────────

const RARITY_COLORS: Record<MfRarity, string> = {
  common: "#9aa0a6",
  rare: "#4080c0",
  epic: "#a855f7",
  unique: "#fbbf24",
  legendary: "#4ade80",
};

const ELEMENT_COLORS: Record<MfElement, string> = {
  None: "#9aa0a6",
  Fire: "#f97316",
  Ice: "#38bdf8",
  Lightning: "#facc15",
  Poison: "#a855f7",
  Dark: "#8b5cf6",
  Holy: "#fde68a",
};

const FAM_SPRITE = 60;

// ── small chips ───────────────────────────────────────────────────────────────

// The hue identifies the element; the label is `theme.text`. Painting the label in the
// hue over a 13% tint of itself left Holy at 1.2:1 and Lightning at 1.4:1 on the light
// theme's white panel — the palette was only ever checked against the dark surface.
function Chip({ label, color }: { label: string; color: string; }) {
  return (
    <span style={{
      padding: "0.1rem 0.45rem", borderRadius: 5, fontSize: "0.75rem", fontWeight: 800,
      letterSpacing: "0.02em", background: `${color}22`, border: `1px solid ${color}`, color: theme.text,
      whiteSpace: "nowrap", lineHeight: 1.5,
    }}>
      {label}
    </span>
  );
}

// ── die picker (faces 1..max) ──────────────────────────────────────────────────

function DiePicker({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void;
}) {
  return (
    // Faces share the row width rather than sitting at a fixed 26px: full height for the
    // tap target, and on the 1-column mobile lineup each face grows well past 44px wide.
    <div style={{ display: "flex", gap: 6 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const active = value === n;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-pressed={active}
            style={{
              flex: "1 1 0", minWidth: 0, height: 44, borderRadius: 6, padding: 0, cursor: "pointer",
              fontFamily: "inherit", fontWeight: 800, fontSize: "0.82rem",
              border: `1px solid ${active ? theme.accent : theme.border}`,
              background: active ? theme.accent : "transparent",
              color: active ? "#fff" : theme.muted,
            }}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

// ── lineup slot ────────────────────────────────────────────────────────────────

const CARD_RADIUS = 12;

const slotCardBase: CSSProperties = {
  position: "relative",
  borderRadius: CARD_RADIUS,
  padding: "0.85rem 0.75rem",
  display: "flex",
  flexDirection: "column",
  gap: "0.6rem",
};

// ── prepatch Epic-line notch ──────────────────────────────────────────────────
// The client marks a Unique/Legendary familiar carrying an Epic potential line with a
// purple corner notch. Recreated here in the card's top-right corner: a clipping layer
// matching the card's radius rounds the triangle off flush with the border, and the
// hover target sits outside it so the tooltip bubble isn't clipped away with it.
//
// The bubble opens above the notch, past the top of the lineup panel, which is why that
// panel overrides `.panel-card`'s `overflow: hidden` (see the Lineup section below).

const NOTCH_SIZE = 40;

// Pulled out over the card's 1px border (which the card paints inside this radius) so
// the triangle meets the border instead of leaving a hairline of it showing through.
// zIndex keeps the notch above the familiar picker's wrapper, a later positioned sibling
// that covers this corner and would otherwise take the hover.
const notchClipStyle: CSSProperties = {
  position: "absolute",
  inset: -1,
  borderRadius: CARD_RADIUS,
  overflow: "hidden",
  pointerEvents: "none",
  zIndex: 2,
};

const notchTriangleStyle: CSSProperties = {
  position: "absolute",
  top: 0,
  right: 0,
  width: NOTCH_SIZE,
  height: NOTCH_SIZE,
  background: RARITY_COLORS.epic,
  clipPath: "polygon(0 0, 100% 0, 100% 100%)",
};

const notchHoverStyle: CSSProperties = {
  position: "absolute",
  top: -1,
  right: -1,
  width: NOTCH_SIZE,
  height: NOTCH_SIZE,
  cursor: "help",
  zIndex: 2,
};

// Sits on the triangle's centroid (a third of the way in from the top-right corner),
// which is where the in-game icon carries its mark.
const notchMarkStyle: CSSProperties = {
  position: "absolute",
  top: 4,
  right: 11,
  fontSize: "1rem",
  fontWeight: 800,
  lineHeight: 1.2,
  color: "#fff",
};

const EPIC_NOTCH_NOTE =
  "This familiar has an Epic potential line, familiar likely obtained before the Mystic Frontier patch and has the purple status icon in-game. If this is incorrect, verify the potential matches up in-game.";

function EpicLineNotch() {
  return (
    <>
      <div style={notchClipStyle} aria-hidden="true">
        <div style={notchTriangleStyle} />
      </div>
      <HoverTooltip label={EPIC_NOTCH_NOTE} style={notchHoverStyle}>
        <span role="img" aria-label={EPIC_NOTCH_NOTE} style={notchMarkStyle}>!</span>
      </HoverTooltip>
    </>
  );
}

function SlotTrigger({ slot }: { slot: SlotState; }) {
  const fam = getMfFamiliar(slot.familiarId);
  if (!fam) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minHeight: FAM_SPRITE + 22, justifyContent: "center" }}>
        <span style={{ fontSize: 22, color: theme.muted, lineHeight: 1, fontWeight: 400 }}>+</span>
        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>Add familiar</span>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <FamiliarCardSprite mobId={fam.spriteMobId ?? fam.mobId} familiarId={fam.id} cardId={fam.cardId} name={fam.label} size={FAM_SPRITE} />
      <span style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.text, textAlign: "center", lineHeight: 1.2 }}>
        {fam.label}
      </span>
    </div>
  );
}

function LineupSlot({
  index, slot, openId, setOpenId, mf,
}: {
  index: number;
  slot: SlotState;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  mf: ReturnType<typeof useMysticFrontierState>;
}) {
  const fam = getMfFamiliar(slot.familiarId);
  const present = fam !== undefined;
  const max = mf.maxDieFor(slot.rarity);

  const cardStyle: CSSProperties = {
    ...slotCardBase,
    border: `1px ${present ? "solid" : "dashed"} ${present ? RARITY_COLORS[slot.rarity] : theme.border}`,
    background: present ? theme.panel : "transparent",
  };

  const toggle = (id: string) => setOpenId(openId === id ? null : id);

  return (
    <div style={cardStyle}>
      {present && isPrepatchEpicLine(slot.line, slot.rarity) && <EpicLineNotch />}
      <FamiliarPicker
        familiarId={slot.familiarId}
        isOpen={openId === `fam-${index}`}
        onToggle={() => toggle(`fam-${index}`)}
        onClose={() => setOpenId(null)}
        onSelect={(id) => mf.setFamiliar(index, id)}
      >
        <SlotTrigger slot={slot} />
      </FamiliarPicker>

      {present && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Chip label={fam.type} color={theme.muted} />
            <Chip label={fam.element === "None" ? "Non-elemental" : fam.element} color={ELEMENT_COLORS[fam.element]} />
          </div>

          <Field label="Rarity">
            <select
              className="tool-select"
              // `Field` renders its label as a div, so the control needs its own name.
              aria-label={`Slot ${index + 1} rarity`}
              value={slot.rarity}
              onChange={(e) => mf.setRarity(index, e.target.value as MfRarity)}
            >
              {MF_RARITY_ORDER.map((r) => (
                <option key={r} value={r}>{`${MF_RARITY_LABELS[r]} (d${MF_RARITY_DICE[r]})`}</option>
              ))}
            </select>
          </Field>

          <Field label="Die roll">
            <DiePicker value={slot.die} max={max} onChange={(v) => mf.setDie(index, v)} />
          </Field>

          <Field label="Potential">
            <LinePicker value={slot.line} rarity={slot.rarity}
              isOpen={openId === `line-${index}`} placeholder="Select line…"
              onToggle={() => toggle(`line-${index}`)} onClose={() => setOpenId(null)}
              onChange={(id) => mf.setLine(index, id)}
            />
          </Field>
        </>
      )}
    </div>
  );
}

// ── bonus items ─────────────────────────────────────────────────────────────

function EquippedBonusItem({ item, onRemove }: {
  item: MfBonusItem; onRemove: () => void;
}) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, padding: "0.5rem 0.6rem",
      borderRadius: 10, border: `1px solid ${theme.border}`, background: theme.bg,
    }}>
      <ItemIcon id={item.id} size={32} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: theme.text }}>{item.name}</div>
        <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>{formatBonusEffect(item)}</div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${item.name}`}
        style={{
          background: "none", border: "none", padding: "0 0.25rem", cursor: "pointer",
          color: theme.muted, fontSize: "1.15rem", fontWeight: 700, lineHeight: 1, flexShrink: 0,
        }}
      >
        ×
      </button>
    </div>
  );
}

function AddBonusTrigger() {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
      padding: "0.6rem", borderRadius: 10, border: `1px dashed ${theme.border}`, color: theme.muted,
    }}>
      <span style={{ fontSize: 18, lineHeight: 1, fontWeight: 400 }}>+</span>
      <span style={{ fontSize: "0.82rem", fontWeight: 800 }}>Add Bonus Item</span>
    </div>
  );
}

// ── wave selector ─────────────────────────────────────────────────────────────

function WaveSelector({ activeWave, waveCount, filledCounts, onChange }: {
  activeWave: number;
  waveCount: number;
  filledCounts: number[];
  onChange: (i: number) => void;
}) {
  return (
    <div className="mf-wave" style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
      <div className="section-label" style={{ color: theme.muted, marginBottom: 0 }}>Wave</div>
      <select
        className="tool-select"
        aria-label="Wave"
        value={activeWave}
        onChange={(e) => onChange(Number(e.target.value))}
        // Height matches the CharacterDropdown trigger (34px avatar + padding + border).
        style={{ minWidth: 150, height: 46 }}
      >
        {Array.from({ length: waveCount }, (_, i) => {
          const count = filledCounts[i] ? `${filledCounts[i]}/3` : "empty";
          return (
            <option key={i} value={i}>{`Wave ${i + 1} (${count})`}</option>
          );
        })}
      </select>
    </div>
  );
}

// ── result + rerolls ──────────────────────────────────────────────────────────


/** The target is the denominator of the headline score, so it's edited as the denominator
 *  rather than as a field in the setup row three panels away. Shape and focus underline
 *  come from `.mf-target`; only the type scale is inline. */
function TargetScoreInput({ id, target, onChange }: {
  id: string; target: number; onChange: (v: number) => void;
}) {
  // Grows with the number so "8" and "1200" both sit snug against the slash. The extra
  // 1.25rem covers the well's horizontal padding, which `box-sizing: border-box` would
  // otherwise take out of the digits.
  const digits = Math.max(2, String(target || "").length);
  return (
    <input
      id={id}
      className="mf-target no-spinner"
      type="number"
      min={0}
      inputMode="numeric"
      value={target || ""}
      placeholder="0"
      onKeyDown={replaceZeroOnDigit}
      onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
      style={{ width: `calc(${digits}ch + 1.25rem)`, fontSize: "1.15rem", fontWeight: 800, color: theme.text }}
    />
  );
}

/** Inline `RESULT: 52` / `TARGET: 50` label. Groups with its value so the banner wraps
 *  at the slash rather than orphaning a label from the number it names. */
const scoreTermStyle: CSSProperties = {
  display: "inline-flex", alignItems: "baseline", gap: 7, whiteSpace: "nowrap",
};

// Verdict-forward banner: the headline answer (pass/fail + score over an editable target),
// or a prompt when there isn't enough entered yet to decide.
function VerdictBanner({ result, target, passed, hasLineup, onTargetChange }: {
  result: ScoreResult; target: number; passed: boolean; hasLineup: boolean;
  onTargetChange: (v: number) => void;
}) {
  const targetId = useId();
  const decided = hasLineup && target > 0;
  // The verdict word is ink, so it takes the per-color-mode `statusText` value; the
  // border is decoration and takes the shared `fill`. Splitting them is the point of
  // statusColors.ts: one fixed hex used for both modes can't clear 4.5:1 in each (a
  // green dark enough to read on #faf8f5 is too dark for #101014).
  //
  // The background stays a NEUTRAL surface for the same reason WarnNote's does: the
  // `statusText` values are contrast-fitted against the theme's own surfaces, not
  // against a status-tinted one. Tinting this panel green/red put the ink back under
  // 4.5:1 (light danger has only 0.1 of headroom, so even a 3% tint sank it). The
  // verdict is carried by the glyph, the word, and the ink, so the tint was never
  // load-bearing anyway.
  const kind = passed ? "success" : "danger";
  const ink = statusText(kind);
  const labelStyle: CSSProperties = { color: theme.muted, marginBottom: 0 };

  const borderColor = decided ? `${STATUS[kind].fill}66` : theme.border;
  const bannerStyle: CSSProperties = {
    display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap",
    padding: "0.85rem 1rem", borderRadius: 12,
    border: `1px solid ${borderColor}`,
    background: decided ? theme.timerBg : theme.bg,
  };

  const prompt = !hasLineup
    ? "Add familiars to your lineup to see a result."
    : "Enter a target score to check your roll.";

  return (
    <div className="mf-verdict" style={bannerStyle}>
      {decided ? (
        <span style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          fontSize: "1rem", fontWeight: 800, letterSpacing: "0.04em", color: ink,
        }}>
          <span aria-hidden style={{ fontSize: "1.15rem", lineHeight: 1 }}>{passed ? "✓" : "✗"}</span>
          {passed ? "PASS" : "FAIL"}
        </span>
      ) : (
        <span style={{ fontSize: "0.82rem", fontWeight: 700, color: theme.muted }}>{prompt}</span>
      )}

      <div style={{ marginLeft: "auto", display: "flex", alignItems: "baseline", justifyContent: "flex-end", flexWrap: "wrap", gap: "4px 7px" }}>
        {/* With no lineup there's no score to divide, so the target term stands alone. */}
        {hasLineup && (
          <>
            <span style={scoreTermStyle}>
              <span className="section-label" style={labelStyle}>Result:</span>
              <span style={{ fontSize: "1.15rem", fontWeight: 800, color: theme.text, lineHeight: 1 }}>
                {result.finalResult}
              </span>
            </span>
            <span aria-hidden style={{ fontSize: "1rem", fontWeight: 700, color: theme.muted }}>/</span>
          </>
        )}
        <span style={scoreTermStyle}>
          <label htmlFor={targetId} className="section-label" style={labelStyle}>Target:</label>
          <TargetScoreInput id={targetId} target={target} onChange={onTargetChange} />
        </span>
      </div>
    </div>
  );
}

// Muted supporting line showing how the final score was built.
function ResultBreakdown({ result }: { result: ScoreResult; }) {
  const flatSign = result.totalFlat >= 0 ? "+" : "−";
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "0.35rem 0.55rem",
      fontSize: "0.75rem", fontWeight: 600, color: theme.muted,
    }}>
      <span>{result.diceSum} dice</span>
      {result.totalFlat !== 0 && (
        <span>{`${flatSign}${Math.abs(result.totalFlat)} flat`}</span>
      )}
      {result.totalMult !== null && <span>{`× ${result.totalMult.toFixed(2)}`}</span>}
      <span style={{ color: theme.text, fontWeight: 800 }}>{`= ${result.finalResult}`}</span>
    </div>
  );
}

function ActiveLines({ result }: { result: ScoreResult; }) {
  if (result.activeLines.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.text }}>Active potential lines</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {result.activeLines.map((l, i) => (
          <span
            key={`${l.label}-${i}`}
            style={{
              fontSize: "0.75rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: 6,
              background: alpha(theme.accent, 0.1), border: `1px solid ${alpha(theme.accent, 0.33)}`, color: theme.text,
            }}
          >
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const DIE_LABELS = ["1st die", "2nd die", "3rd die"];

function RerollPanel({ rerolls, passed }: {
  rerolls: RerollSuggestion[]; passed: boolean;
}) {
  if (passed || rerolls.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.text }}>Rerolls that would pass</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {rerolls.map((s) => {
          const possible = s.passingValues.length > 0;
          const borderColor = possible ? theme.border : alpha(theme.muted, 0.33);
          return (
            <div
              key={s.slotIndex}
              style={{
                flex: "1 1 150px", minWidth: 140, padding: "0.6rem 0.7rem", borderRadius: 10,
                border: `1px solid ${borderColor}`, background: theme.bg,
              }}
            >
              <div style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.text }}>
                {DIE_LABELS[s.slotIndex]} <span style={{ color: theme.muted, fontWeight: 600 }}>(now {s.currentDie}, d{s.maxDie})</span>
              </div>
              <div style={{ fontSize: "0.82rem", fontWeight: 700, color: possible ? theme.accent : theme.muted, marginTop: 4 }}>
                {possible ? `Need: ${s.passingValues.join(", ")}` : "Can't pass alone"}
              </div>
              {possible && (
                <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted, marginTop: 2 }}>
                  {Math.round(s.odds * 100)}% chance ({s.passingValues.length}/{s.maxDie})
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── workspace ───────────────────────────────────────────────────────────────

export default function MysticFrontierWorkspace() {
  const mf = useMysticFrontierState();
  const [openId, setOpenId] = useState<string | null>(null);
  const zoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openId) return;
    function onMouseDown(e: MouseEvent) {
      if (zoneRef.current && !zoneRef.current.contains(e.target as Node)) setOpenId(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [openId]);

  if (!mf.mounted) return null;

  return (
    <div className="page-content">
      <style>{`
        .mf-wave { margin-left: auto; }
        /* Also styles the portaled picker options: this sheet is global, the portals aren't scoped. */
        .mf-option { background: transparent; }
        .mf-option:hover, .mf-option:focus-visible { background: ${alpha(theme.accent, 0.13)}; }
        /* The one moment worth animating: the verdict flipping between pass and fail. */
        .mf-verdict { transition: background 180ms ease-out, border-color 180ms ease-out; }
        /* A filled well, not a box: enough surface to read as an input at a glance, but
           open at the bottom so the target still sits inside the score expression it
           divides. Type scale is inline; everything structural lives here. */
        .mf-target {
          border: none;
          border-bottom: 2px solid ${theme.muted};
          border-radius: 6px 6px 0 0;
          background: ${theme.panel};
          padding: 3px 8px 3px;
          text-align: center;
          cursor: text;
          caret-color: ${theme.accent};
          font-family: inherit;
          font-variant-numeric: tabular-nums;
          transition: border-color 150ms ease-out, background 150ms ease-out;
        }
        .mf-target:hover { border-bottom-color: ${theme.text}; }
        .mf-target:focus { border-bottom-color: ${theme.accent}; }
        .mf-target::placeholder { color: ${theme.muted}; opacity: 1; }
        @media (prefers-reduced-motion: reduce) {
          .mf-verdict, .mf-target { transition: none; }
        }
        @media (max-width: 760px) {
          .mf-lineup { grid-template-columns: 1fr !important; }
          .mf-wave { margin-left: 0; flex-basis: 100%; }
        }
      `}</style>
      <div className="tool-container">
        <ToolHeader
          title="Mystic Frontier Solver"
          description="Whether your current roll passes, and the rerolls that would."
        />

        {/* Character, wave, and target — the per-wave setup controls */}
        <div className="tool-panel fade-in panel-card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem 2rem", flexWrap: "wrap" }}>
            {mf.characters.length > 0 && (
              <CharacterSyncPanel
                characters={mf.characters}
                selectedCharName={mf.selectedCharName}
                onCharChange={mf.handleCharChange}
              />
            )}
            <WaveSelector
              activeWave={mf.activeWave}
              waveCount={mf.waveCount}
              filledCounts={mf.waveFilledCounts}
              onChange={mf.setActiveWave}
            />
          </div>
        </div>

        {/* Lineup — overflow opts out of `.panel-card`'s clipping so the Epic-notch
            tooltip can draw above the panel instead of being cut off at its edge.
            Nothing in this panel sits near the rounded corners, so nothing needs it. */}
        <div className="tool-panel fade-in panel-card" style={{ overflow: "visible" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.85rem" }}>
            <h2 className="tool-panel-title" style={{ margin: 0 }}>
              {`Active Lineup · Wave ${mf.activeWave + 1}`}
            </h2>
            <ConfirmButton
              label="Reset wave"
              title="Reset wave"
              message={`This clears every familiar slot and the target score for Wave ${mf.activeWave + 1}. This can't be undone.`}
              confirmLabel="Reset wave"
              onConfirm={mf.reset}
              style={{ marginLeft: "auto" }}
            />
          </div>
          <div ref={zoneRef} className="mf-lineup" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, alignItems: "start" }}>
            {mf.slots.map((slot, i) => (
              // react-doctor-disable-next-line no-array-index-as-key -- a wave is exactly 3 fixed positional slots; the index is the slot's identity (it's also passed as `index`), and the list never reorders or filters
              <LineupSlot key={i} index={i} slot={slot} openId={openId} setOpenId={setOpenId} mf={mf} />
            ))}
          </div>
          {mf.diceCap !== null && (
            <div style={{ marginTop: "0.75rem", fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
              A &ldquo;Prevents dice from rolling over {mf.diceCap}&rdquo; line is active — every die is capped at {mf.diceCap}.
            </div>
          )}
        </div>

        {/* Bonus items */}
        <div className="tool-panel fade-in panel-card">
          <h2 className="tool-panel-title" style={{ marginBottom: "0.25rem" }}>Bonus Items</h2>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted, marginBottom: "0.85rem" }}>
            Equipped dice items apply to every roll. Add each dice owned.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {mf.bonusItems.length === 0 && (
              <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>No bonus dice equipped yet.</div>
            )}
            {mf.bonusItems.map((item, i) => (
              <EquippedBonusItem
                // react-doctor-disable-next-line no-array-index-as-key -- bonus items are stored as bare ids with duplicates allowed, so `item.id` alone isn't unique and the index disambiguates. EquippedBonusItem is props-only with no state or inputs, so a shifted key after a removal can't misattribute anything.
                key={`${item.id}-${i}`}
                item={item}
                onRemove={() => mf.removeBonus(i)}
              />
            ))}
            <BonusItemPicker
              isOpen={openId === "bonus"}
              onToggle={() => setOpenId(openId === "bonus" ? null : "bonus")}
              onClose={() => setOpenId(null)}
              onSelect={(family, color) => mf.addBonus(family, color)}
            >
              <AddBonusTrigger />
            </BonusItemPicker>
          </div>
        </div>

        {/* Result */}
        <div className="tool-panel fade-in panel-card">
          <h2 className="tool-panel-title">Result</h2>

          <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
            <VerdictBanner
              result={mf.result}
              target={mf.target}
              passed={mf.passed}
              hasLineup={mf.hasLineup}
              onTargetChange={mf.setTarget}
            />
            {mf.hasLineup && <ResultBreakdown result={mf.result} />}
            <ActiveLines result={mf.result} />
            <RerollPanel rerolls={mf.rerolls} passed={mf.passed} />
          </div>
        </div>
      </div>
    </div>
  );
}
