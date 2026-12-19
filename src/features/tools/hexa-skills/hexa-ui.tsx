"use client";

import { useRef } from "react";
import Image from "next/image";
import type { AppTheme } from "../../../components/themes";
import { resourceImageUrl } from "../../../lib/mapleResource";
import { replaceZeroOnDigit } from "../numberInputHandlers";
import { ToolNumberInput } from "../shared-ui";
import { HEXA_STAT_SKILLS, type HexaSkillDef, type HexaClassDef } from "./hexa-classes";
import type { SkillCostSummary, SectionCost } from "./useHexaSkillsState";
import { MAX_SKILL_LEVEL } from "./hexa-costs";
import { fmtNum } from "./hexa-format";

// ── Skill Icon ───────────────────────────────────────────────────────────────

const skillIconFallbackBase: React.CSSProperties = {
  borderRadius: "6px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 800,
  flexShrink: 0,
};

const skillIconImgBase: React.CSSProperties = {
  borderRadius: "6px",
  objectFit: "cover",
  flexShrink: 0,
};

const skillNameOverflow: React.CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const rowLabelStyle: React.CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  lineHeight: 1.3,
};

const masteryNameStyle: React.CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  lineHeight: 1.4,
  ...skillNameOverflow,
};

// Renders the in-game HEXA Matrix icon (haku.network `hexa-skill` id), or an `iconUrl`
// override when no id exists yet. A missing icon or load error falls back to the initial.
export function SkillIcon({ iconId, iconUrl, name, theme, size = 32 }: { iconId: string; iconUrl?: string; name: string; theme: AppTheme; size?: number }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const src = iconUrl ?? (iconId !== "" ? resourceImageUrl("hexa-skill", iconId, "icon.png") : null);

  return (
    <>
      {src && (
        <Image
          ref={imgRef}
          src={src}
          alt={name}
          width={size}
          height={size}
          unoptimized
          onError={() => {
            if (imgRef.current) imgRef.current.style.display = "none";
            if (fallbackRef.current) fallbackRef.current.style.display = "flex";
          }}
          style={{
            ...skillIconImgBase,
            background: theme.panel,
            border: `1px solid ${theme.border}`,
          }}
        />
      )}
      <div
        ref={fallbackRef}
        style={{
          ...skillIconFallbackBase,
          display: src ? "none" : "flex",
          width: size,
          height: size,
          background: theme.accentSoft,
          border: `1px solid ${theme.border}`,
          fontSize: size * 0.35,
          color: theme.accentText,
        }}
      >
        {name.match(/[a-zA-Z0-9]/)?.[0] ?? "?"}
      </div>
    </>
  );
}

// ── Cost Badge ───────────────────────────────────────────────────────────────

function CostBadge({ cost, theme }: { cost: SkillCostSummary; theme: AppTheme }) {
  if (cost.solErda === 0 && cost.fragments === 0) {
    return (
      <span style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.accentText }}>
        MAXED
      </span>
    );
  }

  // 0.75rem (12px) is the floor; the old compact 0.68rem read below it.
  return (
    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>
      <span style={{ color: theme.accentText, fontWeight: 800 }}>{fmtNum(cost.solErda)}</span>
      {" Sol Erda  "}
      <span style={{ color: theme.accentText, fontWeight: 800 }}>{fmtNum(cost.fragments)}</span>
      {" Fragments"}
    </span>
  );
}

// ── Level Input ──────────────────────────────────────────────────────────────

const levelInputOverride: React.CSSProperties = {
  textAlign: "center",
  padding: "4px 4px",
  fontSize: "0.75rem",
};

function LevelInput({
  skillName,
  value,
  min = 0,
  desiredValue,
  onDesiredChange,
  onChange,
  theme,
  inputStyle,
}: {
  /** Names the pair of spinbuttons, which otherwise read as two anonymous
   *  numbers separated by a slash. */
  skillName: string;
  value: number;
  min?: number;
  desiredValue?: number;
  onDesiredChange?: (v: number) => void;
  onChange: (v: number) => void;
  theme: AppTheme;
  inputStyle: React.CSSProperties;
}) {
  const hasDesired = desiredValue !== undefined && onDesiredChange !== undefined;
  const w = hasDesired ? "44px" : "52px";

  // The two levels are a range: a desired level under the current one has no
  // cost, which used to render as a spurious "MAXED". The desired box floors at
  // the current level; the current box drags the desired one up behind it, on
  // blur rather than per keystroke, using the value the blur just committed —
  // the prop can be a render behind it.
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
      <span aria-hidden="true" style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>Lv</span>
      <ToolNumberInput
        min={min}
        max={MAX_SKILL_LEVEL}
        integer
        value={value}
        aria-label={`${skillName} current level`}
        onKeyDown={replaceZeroOnDigit}
        onCommit={onChange}
        onCommittedBlur={(v) => {
          if (hasDesired && desiredValue < v) onDesiredChange(v);
        }}
        style={{ ...inputStyle, ...levelInputOverride, width: w }}
      />
      {hasDesired && (
        <>
          <span aria-hidden="true" style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>/</span>
          <ToolNumberInput
            min={Math.max(min, value)}
            max={MAX_SKILL_LEVEL}
            integer
            value={desiredValue}
            aria-label={`${skillName} desired level`}
            onKeyDown={replaceZeroOnDigit}
            onCommit={onDesiredChange}
            style={{ ...inputStyle, ...levelInputOverride, width: w }}
          />
        </>
      )}
    </div>
  );
}

// ── Skill Progress Bar ──────────────────────────────────────────────────────

/** Fill is progress toward the *desired* level, so an untouched skill with no
 *  target reads as empty rather than complete. */
function SkillProgressBar({ level, max = MAX_SKILL_LEVEL, theme }: { level: number; max?: number; theme: AppTheme }) {
  const pct = max > 0 ? Math.min(100, (level / max) * 100) : 0;
  return (
    <div
      style={{
        height: "4px",
        borderRadius: "2px",
        background: theme.timerBg,
        marginTop: "4px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: "100%",
          width: "100%",
          background: theme.accent,
          borderRadius: "2px",
          transform: `scaleX(${pct / 100})`,
          transformOrigin: "left",
          transition: "transform 0.25s ease",
        }}
      />
    </div>
  );
}

// ── Section Header ──────────────────────────────────────────────────────────

function SectionHeader({ title, cost, theme }: { title: string; cost?: SkillCostSummary; theme: AppTheme }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        marginBottom: "4px",
      }}
    >
      <h2 className="tool-panel-title" style={{ margin: 0, color: theme.text }}>
        {title}
      </h2>
      {cost && <CostBadge cost={cost} theme={theme} />}
    </div>
  );
}

// ── Skill Row ────────────────────────────────────────────────────────────────

function SkillRow({
  skill,
  label,
  level,
  min,
  desiredLevel,
  cost,
  onChange,
  onDesiredLevelChange,
  theme,
  inputStyle,
}: {
  skill: HexaSkillDef;
  /** Small caption above the name, e.g. which skill node this row is. */
  label?: string;
  level: number;
  min?: number;
  desiredLevel?: number;
  cost: SkillCostSummary;
  onChange: (v: number) => void;
  onDesiredLevelChange?: (v: number) => void;
  theme: AppTheme;
  inputStyle: React.CSSProperties;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "8px 0",
      }}
    >
      <SkillIcon iconId={skill.iconId} iconUrl={skill.iconUrl} name={skill.name} theme={theme} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {label && <div style={{ ...rowLabelStyle, color: theme.muted }}>{label}</div>}
        <div
          style={{
            // Wraps rather than truncating, so long names ("[Possess] Strike Impact/[Execute]
            // Phantom Requiem") stay readable.
            fontSize: "0.82rem",
            fontWeight: 700,
            lineHeight: 1.3,
            color: theme.text,
          }}
        >
          {skill.name}
        </div>
        <CostBadge cost={cost} theme={theme} />
        <SkillProgressBar level={level} max={desiredLevel} theme={theme} />
      </div>
      <LevelInput
        skillName={skill.name}
        value={level}
        min={min}
        desiredValue={desiredLevel}
        onDesiredChange={onDesiredLevelChange}
        onChange={onChange}
        theme={theme}
        inputStyle={inputStyle}
      />
    </div>
  );
}

// ── Skill Section ────────────────────────────────────────────────────────────

export function SkillSection({
  title,
  skills,
  rowLabels,
  levels,
  minLevels,
  desiredLevels,
  sectionCost,
  onLevelChange,
  onDesiredLevelChange,
  theme,
  sectionPanel,
  inputStyle,
}: {
  title: string;
  skills: HexaSkillDef[];
  rowLabels?: string[];
  levels: number[];
  /** Per-row minimum level (Origin can't go below 1). */
  minLevels?: number[];
  desiredLevels?: number[];
  sectionCost: SectionCost;
  onLevelChange: (idx: number, v: number) => void;
  onDesiredLevelChange?: (idx: number, v: number) => void;
  theme: AppTheme;
  sectionPanel: React.CSSProperties;
  inputStyle: React.CSSProperties;
}) {
  return (
    <div className="fade-in panel-card" style={sectionPanel}>
      <SectionHeader
        title={title}
        cost={skills.length > 1 ? sectionCost.total : undefined}
        theme={theme}
      />
      {skills.map((skill, i) => (
        <SkillRow
          key={skill.name}
          skill={skill}
          label={rowLabels?.[i]}
          level={levels[i]}
          min={minLevels?.[i]}
          desiredLevel={desiredLevels?.[i]}
          cost={sectionCost.perSkill[i]}
          onChange={(v) => onLevelChange(i, v)}
          onDesiredLevelChange={onDesiredLevelChange ? (v) => onDesiredLevelChange(i, v) : undefined}
          theme={theme}
          inputStyle={inputStyle}
        />
      ))}
    </div>
  );
}

// ── Mastery Section ─────────────────────────────────────────────────────

export function MasterySection({
  classDef,
  levels,
  desiredLevels,
  sectionCost,
  onLevelChange,
  onDesiredLevelChange,
  theme,
  sectionPanel,
  inputStyle,
}: {
  classDef: HexaClassDef;
  levels: number[];
  desiredLevels?: number[];
  sectionCost: SectionCost;
  onLevelChange: (idx: number, v: number) => void;
  onDesiredLevelChange?: (idx: number, v: number) => void;
  theme: AppTheme;
  sectionPanel: React.CSSProperties;
  inputStyle: React.CSSProperties;
}) {
  return (
    <div className="fade-in panel-card" style={sectionPanel}>
      <SectionHeader
        title={`Mastery (${classDef.mastery.length} nodes)`}
        cost={sectionCost.total}
        theme={theme}
      />
      {classDef.mastery.map((node, i) => (
        <div key={node.skills[0]} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0" }}>
          <SkillIcon iconId={node.iconId} iconUrl={node.iconUrl} name={node.skills[0]} theme={theme} />
          <div style={{ flex: 1, minWidth: 0 }}>
            {node.skills.map((skillName) => (
              <div
                key={skillName}
                style={{ ...masteryNameStyle, color: theme.text }}
              >
                {skillName}
              </div>
            ))}
            <CostBadge cost={sectionCost.perSkill[i]} theme={theme} />
            <SkillProgressBar level={levels[i]} max={desiredLevels?.[i]} theme={theme} />
          </div>
          <LevelInput
            skillName={node.skills.join(", ")}
            value={levels[i]}
            desiredValue={desiredLevels?.[i]}
            onDesiredChange={onDesiredLevelChange ? (v) => onDesiredLevelChange(i, v) : undefined}
            onChange={(v) => onLevelChange(i, v)}
            theme={theme}
            inputStyle={inputStyle}
          />
        </div>
      ))}
    </div>
  );
}

// ── HEXA Stat Section ────────────────────────────────────────────────────────

// Shape comes from `.tool-check-item`; colors are inline because they're theme values.
const hexaStatRow: React.CSSProperties = { width: "100%", marginTop: 6, padding: "7px 10px" };
const hexaStatNote: React.CSSProperties = { margin: "0 0 2px", fontSize: "0.75rem", fontWeight: 600 };

/**
 * HEXA Stat nodes are rolled rather than leveled, so there's nothing to enter but whether
 * each one is finished: a done node drops out of the leveling guide. A node the character's
 * own HEXA Stat data already shows as finished is locked, since ticking it by hand couldn't
 * say anything the real data doesn't.
 */
export function HexaStatSection({
  done,
  fromCharacter,
  onChange,
  theme,
  sectionPanel,
}: {
  done: boolean[];
  fromCharacter: boolean[];
  onChange: (idx: number, done: boolean) => void;
  theme: AppTheme;
  sectionPanel: React.CSSProperties;
}) {
  return (
    <div className="fade-in panel-card" style={sectionPanel}>
      <SectionHeader title="HEXA Stat" theme={theme} />
      <p style={{ ...hexaStatNote, color: theme.muted }}>
        Rolled rather than leveled, so the tracker only records whether each node is finished.
      </p>
      {HEXA_STAT_SKILLS.map((skill, i) => {
        const locked = fromCharacter[i];
        return (
          <label
            key={skill.name}
            className="tool-check-item"
            style={{
              ...hexaStatRow,
              background: done[i] ? theme.accentSoft : theme.timerBg,
              border: `1px solid ${done[i] ? theme.accent : theme.border}`,
              color: done[i] ? theme.accentText : theme.text,
              cursor: locked ? "default" : "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={done[i]}
              disabled={locked}
              onChange={(e) => onChange(i, e.target.checked)}
              style={{ accentColor: theme.accent, cursor: locked ? "default" : "pointer", flexShrink: 0 }}
            />
            <SkillIcon iconId={skill.iconId} iconUrl={skill.iconUrl} name={skill.name} theme={theme} size={26} />
            <span style={{ flex: 1, minWidth: 0 }}>{skill.name}</span>
            {locked && (
              <span style={{ color: theme.muted, fontWeight: 600, flexShrink: 0 }}>From HEXA Stat</span>
            )}
          </label>
        );
      })}
    </div>
  );
}
