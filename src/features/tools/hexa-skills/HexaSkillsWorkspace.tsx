"use client";

import { useId, useState, useMemo } from "react";
import { ProgressBar } from "../../../components/ProgressBar";
import { ToolHeader } from "../../../components/ToolHeader";
import { CHARACTER_DROPDOWN_HEIGHT, CharacterSyncPanel } from "../../../components/CharacterSyncPanel";
import {
  COMMON_SKILLS,
  commonSkillsFor,
  getClassGroups,
  getClassesInGroup,
  type HexaClassDef,
  type HexaSkillDef,
} from "./hexa-classes";
import {
  useHexaSkillsState,
  type SkillCostSummary,
  type SkillLevels,
  type TotalCosts,
} from "./useHexaSkillsState";
import { COMMON_COSTS, getCostRange } from "./hexa-costs";
import { SkillSection, MasterySection, HexaStatSection } from "./hexa-ui";
import { GuideView, FdBreakdownView } from "./hexa-fd-ui";
import { hasFdData, computeGuide, computeFdBreakdown } from "./hexa-fd";
import { fmtNum } from "./hexa-format";
import { PanelDivider } from "../shared-ui";
import { SegmentedToggle } from "../../../components/SegmentedToggle";
import { ConfirmButton } from "../../../components/ConfirmButton";
import { ItemIcon } from "../../../components/ResourceImage";
import { erdaLinkClassKey } from "../erda-link/erda-link-data";
import { ErdaLinkSummary, ErdaLinkTracker } from "../erda-link/ErdaLinkTracker";
import { theme } from "../../../components/themes";

type HexaTab = "overview" | "guide" | "fd";
const TAB_LABELS: Record<HexaTab, string> = { overview: "Overview", guide: "Leveling Guide", fd: "FD Breakdown" };
const HEXA_TABS: readonly HexaTab[] = ["overview", "guide", "fd"];

// Item ids (manifests/v269/item.json): Sol Erda, Sol Erda Fragment
const SOL_ERDA_ITEM_ID = "05066300";
const SOL_ERDA_FRAGMENT_ITEM_ID = "04009613";

const checkboxLabelStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "5px",
  fontSize: "0.75rem",
  fontWeight: 700,
  cursor: "pointer",
  userSelect: "none",
};

// ── Class Selector ───────────────────────────────────────────────────────────

function ClassSelector({
  selectedClassName,
  onClassChange,
  disabled,
}: {
  selectedClassName: string | null;
  onClassChange: (name: string | null) => void;
  disabled?: boolean;
}) {
  const uid = useId();
  const groups = getClassGroups();

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: "0.75rem",
        flexWrap: "wrap",
      }}
    >
      <label
        htmlFor={uid}
        className="section-label"
        style={{ color: theme.muted, marginBottom: 0 }}
      >
        Class
      </label>
      <select
        id={uid}
        className="tool-select"
        value={selectedClassName ?? ""}
        onChange={(e) => onClassChange(e.target.value || null)}
        disabled={disabled}
        style={{
          flex: 1,
          maxWidth: "280px",
          // Matches the character picker beside it, which sizes to its avatar.
          height: CHARACTER_DROPDOWN_HEIGHT,
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <option value="">Select a class…</option>
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {getClassesInGroup(group).map((c) => (
              <option key={c.className} value={c.className}>
                {c.className}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

// ── Summary Stat ────────────────────────────────────────────────────────────

/** Label and sub-caption left, the one number that matters right, on a tint.
 *  Not a bordered box: a card inside a card is always wrong. */
function ResourceRow({
  label,
  iconId,
  value,
  max,
}: {
  label: string;
  iconId: string;
  value: number;
  max: number;
}) {
  const accumulated = max - value;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        background: theme.timerBg,
        borderRadius: "10px",
        padding: "10px 14px",
      }}
    >
      <ItemIcon id={iconId} size={28} alt="" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.82rem", fontWeight: 700, color: theme.muted }}>
          {label} remaining
        </div>
        <div style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
          {fmtNum(accumulated)} / {fmtNum(max)} accumulated
        </div>
      </div>
      <span style={{ fontSize: "1.15rem", fontWeight: 800, color: theme.accentText }}>
        {fmtNum(value)}
      </span>
    </div>
  );
}

// ── Summary Panel ────────────────────────────────────────────────────────────

function SummaryPanel({
  grand,
  maxGrand,
  progressPct,
  includeJanus,
  onIncludeJanusChange,
  onReset,
}: {
  grand: SkillCostSummary;
  maxGrand: SkillCostSummary;
  progressPct: number;
  includeJanus: boolean;
  onIncludeJanusChange: (v: boolean) => void;
  onReset: () => void;
}) {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
          flexWrap: "wrap",
          gap: "6px",
        }}
      >
        <h2 className="tool-panel-title" style={{ margin: 0 }}>
          Overall Progress
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <label
            style={{ ...checkboxLabelStyle, color: theme.muted }}
          >
            <input
              type="checkbox"
              checked={includeJanus}
              onChange={(e) => onIncludeJanusChange(e.target.checked)}
              style={{ accentColor: theme.accent, cursor: "pointer" }}
            />
            Include Janus in Total?
          </label>
          <ConfirmButton
            label="Reset"
            title="Reset skill levels?"
            message="This sets every HEXA skill's current level back to its minimum. Your selected class and desired levels stay."
            onConfirm={onReset}
          />
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "0.5rem",
          marginBottom: "12px",
        }}
      >
        <ResourceRow
          label="Sol Erda"
          iconId={SOL_ERDA_ITEM_ID}
          value={grand.solErda}
          max={maxGrand.solErda}
        />
        <ResourceRow
          label="Sol Erda Fragments"
          iconId={SOL_ERDA_FRAGMENT_ITEM_ID}
          value={grand.fragments}
          max={maxGrand.fragments}
        />
      </div>

      <ProgressBar pct={progressPct} label="Overall HEXA skill progress" />
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: "4px",
          fontSize: "0.75rem",
          fontWeight: 700,
          color: theme.muted,
        }}
      >
        {progressPct.toFixed(1)}% Complete
      </div>
    </>
  );
}

// ── Empty State ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <section
      className="tool-panel fade-in panel-card"
      style={{
        textAlign: "center",
        padding: "3rem 1.5rem",
      }}
    >
      <h2 className="tool-panel-title">
        Select a class above to start tracking your HEXA skills.
      </h2>
      <p style={{ fontSize: "0.82rem", color: theme.muted, fontWeight: 600, margin: 0 }}>
        Choose a character to auto-fill your class, or pick one manually.
      </p>
    </section>
  );
}

// ── Main Workspace ───────────────────────────────────────────────────────────

type HexaCosts = ReturnType<typeof useHexaSkillsState>["costs"];

/** Grand totals with Sol Janus taken back out, for players who skip it. */
function costsWithoutJanus(costs: HexaCosts, desiredCommon: number[]) {
  // Found by name: COMMON_SKILLS' order is data, and an index would silently
  // start subtracting Sol Hecate if the list were ever reordered.
  const janusIdx = COMMON_SKILLS.findIndex((s) => s.name === "Sol Janus");
  const janusCost = costs.common.perSkill[janusIdx];
  const janusMaxCost = getCostRange(COMMON_COSTS, 0, desiredCommon[janusIdx]);
  const grand = {
    solErda: costs.grand.solErda - janusCost.solErda,
    fragments: costs.grand.fragments - janusCost.fragments,
  };
  const maxGrand = {
    solErda: costs.maxGrand.solErda - janusMaxCost.solErda,
    fragments: costs.maxGrand.fragments - janusMaxCost.fragments,
  };
  const spent = { solErda: maxGrand.solErda - grand.solErda, fragments: maxGrand.fragments - grand.fragments };
  const progressPct = maxGrand.fragments > 0 ? Math.min(100, (spent.fragments / maxGrand.fragments) * 100) : 0;
  return { grand, maxGrand, progressPct };
}

const SKILL_NODE_GROUPS = ["origin", "ascent", "skill3"] as const;
const SKILL_NODE_LABELS = { origin: "Origin", ascent: "Ascent", skill3: "3rd Node" } as const;

/** Origin, Ascent and the 3rd node, shaped as one section's rows. */
function skillNodeRows(classDef: HexaClassDef, levels: SkillLevels, desired: SkillLevels, costs: TotalCosts) {
  const rows = SKILL_NODE_GROUPS.flatMap((group) => {
    const skill: HexaSkillDef | null = classDef[group];
    return skill ? [{ group, skill }] : [];
  });
  const perSkill = rows.map((r) => costs[r.group].total);
  const total = perSkill.reduce(
    (acc, c) => ({ solErda: acc.solErda + c.solErda, fragments: acc.fragments + c.fragments }),
    { solErda: 0, fragments: 0 },
  );
  return {
    groups: rows.map((r) => r.group),
    skills: rows.map((r) => r.skill),
    labels: rows.map((r) => SKILL_NODE_LABELS[r.group]),
    levels: rows.map((r) => levels[r.group]),
    desired: rows.map((r) => desired[r.group]),
    minLevels: rows.map((r) => (r.group === "origin" ? 1 : 0)),
    cost: { perSkill, total },
  };
}

export default function HexaSkillsWorkspace() {
  const {
    mounted,
    characters,
    selectedCharName,
    handleCharChange,
    className,
    classDef,
    setClassName,
    levels,
    desiredLevels,
    setLevel,
    setDesiredLevel,
    resetAll,
    applyGuide,
    costs,
    erdaLevels,
    setErdaLevel,
    setErdaLevels,
    resetErdaLink,
    hexaStatDone,
    hexaStatFromCharacter,
    setHexaStatDone,
  } = useHexaSkillsState();

  // SHINE classes (Sia, Erel) have the Erda Link tree instead of a HEXA Matrix, so the
  // page becomes the Erda Link Tracker for them: same character and class pickers, and the
  // sheet-derived upgrade order in place of the HEXA sections.
  const erdaKey = classDef ? erdaLinkClassKey(classDef.className) : null;

  const [includeJanus, setIncludeJanus] = useState(true);
  const [tab, setTab] = useState<HexaTab>("overview");

  // Sol Janus and Sol Hecate plus this class's own 3rd Common Node.
  const commonSkills = useMemo(() => commonSkillsFor(className), [className]);

  const showFd = classDef != null && erdaKey == null && hasFdData(className);
  const activeTab: HexaTab = showFd ? tab : "overview";

  const guide = useMemo(
    () => (showFd ? computeGuide(className, classDef, levels, desiredLevels, hexaStatDone) : null),
    [showFd, className, classDef, levels, desiredLevels, hexaStatDone],
  );
  const breakdown = useMemo(
    () => (showFd ? computeFdBreakdown(className, classDef, levels, desiredLevels) : null),
    [showFd, className, classDef, levels, desiredLevels],
  );

  const adjusted = useMemo(
    () => (includeJanus ? costs : costsWithoutJanus(costs, desiredLevels.common)),
    [includeJanus, costs, desiredLevels.common],
  );

  // Null for the SHINE classes, whose page shows the Erda Link tree instead.
  const nodes = classDef && !erdaKey ? skillNodeRows(classDef, levels, desiredLevels, costs) : null;

  if (!mounted) return null;

  return (
    <div className="page-content">
      <div className="tool-container">
        <ToolHeader
          title="HEXA Skill Tracker"
          description="Sol Erda and Fragment cost to max your HEXA skills, per character."
        />

        {/* Character + class + cost summary share one panel to keep the page
            header area short. */}
        <div className="fade-in panel-card" style={{ background: theme.panel, border: `1px solid ${theme.border}`, padding: "1.25rem", marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem 2rem", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 320px" }}>
              <CharacterSyncPanel
                characters={characters}
                selectedCharName={selectedCharName}
                onCharChange={handleCharChange}
              />
            </div>

            <div style={{ flex: "1 1 280px" }}>
              <ClassSelector
                selectedClassName={className}
                onClassChange={setClassName}
                disabled={selectedCharName != null}
              />
            </div>
          </div>

          {classDef && (
            <>
              <PanelDivider />
              {erdaKey ? (
                <ErdaLinkSummary classKey={erdaKey} levels={erdaLevels} onReset={resetErdaLink} />
              ) : (
                <SummaryPanel
                  grand={adjusted.grand}
                  maxGrand={adjusted.maxGrand}
                  progressPct={adjusted.progressPct}
                  includeJanus={includeJanus}
                  onIncludeJanusChange={setIncludeJanus}
                  onReset={resetAll}
                />
              )}
            </>
          )}
        </div>

        {erdaKey && (
          <ErdaLinkTracker
            classKey={erdaKey}
            levels={erdaLevels}
            onLevel={setErdaLevel}
            onLevels={setErdaLevels}
          />
        )}

        {showFd && (
          <div className="fade-in">
            <SegmentedToggle
              options={HEXA_TABS}
              value={activeTab}
              labels={TAB_LABELS}
              ariaLabel="HEXA view"
              // flexWrap so the three labels stack instead of overflowing on narrow screens.
              trackStyle={{ marginBottom: "1.25rem", flexWrap: "wrap" }}
              onChange={setTab}
            />
          </div>
        )}

        {!classDef && <EmptyState />}

        {activeTab === "guide" && guide && (
          <GuideView guide={guide} onApply={applyGuide} />
        )}

        {activeTab === "fd" && breakdown && (
          <FdBreakdownView breakdown={breakdown} />
        )}

        {classDef && nodes && activeTab === "overview" && (
          <>
            {/* Skill nodes (Origin, Ascent, 3rd) + Common: three rows each */}
            <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
              <SkillSection
                title="Skill Nodes"
                skills={nodes.skills}
                rowLabels={nodes.labels}
                levels={nodes.levels}
                minLevels={nodes.minLevels}
                desiredLevels={nodes.desired}
                sectionCost={nodes.cost}
                onLevelChange={(i, v) => setLevel(nodes.groups[i], 0, v)}
                onDesiredLevelChange={(i, v) => setDesiredLevel(nodes.groups[i], 0, v)}
              />
              <SkillSection
                title="Common"
                skills={commonSkills}
                levels={levels.common}
                desiredLevels={desiredLevels.common}
                sectionCost={costs.common}
                onLevelChange={(i, v) => setLevel("common", i, v)}
                onDesiredLevelChange={(i, v) => setDesiredLevel("common", i, v)}
              />
            </div>

            {/* Mastery + Enhancement */}
            <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
              <MasterySection
                classDef={classDef}
                levels={levels.mastery}
                desiredLevels={desiredLevels.mastery}
                sectionCost={costs.mastery}
                onLevelChange={(i, v) => setLevel("mastery", i, v)}
                onDesiredLevelChange={(i, v) => setDesiredLevel("mastery", i, v)}
              />
              <SkillSection
                title={`Enhancement (${classDef.enhancement.length})`}
                skills={classDef.enhancement}
                levels={levels.enhancement}
                desiredLevels={desiredLevels.enhancement}
                sectionCost={costs.enhancement}
                onLevelChange={(i, v) => setLevel("enhancement", i, v)}
                onDesiredLevelChange={(i, v) => setDesiredLevel("enhancement", i, v)}
              />
            </div>

            <HexaStatSection
              done={hexaStatDone}
              fromCharacter={hexaStatFromCharacter}
              onChange={setHexaStatDone}
            />
          </>
        )}
      </div>
    </div>
  );
}
