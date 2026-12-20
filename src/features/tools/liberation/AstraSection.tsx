"use client";

import { useId } from "react";
import { replaceZeroOnDigit } from "../numberInputHandlers";
import { ProgressBar } from "../../../components/ProgressBar";
import { CharacterSyncPanel } from "../../../components/CharacterSyncPanel";
import {
  ASTRA_BOSSES,
  ASTRA_MISSIONS,
  ASTRA_DAILY_QUESTS,
  ASTRA_TOTAL_TRACES,
  ASTRA_TOTAL_FRAGMENTS,
  ASTRA_TRANSFER_COLUMNS,
  ASTRA_TRANSFER_STAR_LABELS,
  MAX_TRACES_CAPACITY,
} from "./astra-data";
import {
  useAstraState,
  type AstraCalcResult,
  getAstraSelection,
} from "./useAstraState";
import { formatLongDate } from "../date";
import { PanelDivider, ToolNumberInput } from "../shared-ui";
import { dataTableTd, dataTableTh } from "../shared-styles";
import { formatMeso } from "../format";
import { ItemIcon } from "../../../components/ResourceImage";
import { ConfirmButton } from "../../../components/ConfirmButton";
import { BossCard } from "./BossCard";
import { ResultsPanel, type ResultRow } from "./ResultsPanel";
import { CLEARED_HINT } from "./copy";
import { theme } from "../../../components/themes";

// -- Voucher Input ------------------------------------------------------------

function VoucherInput({
  activeDiff,
  vouchersKept,
  onVouchersKeptChange,
}: {
  activeDiff: { voucherCount: number; voucherValue: number };
  vouchersKept: number;
  onVouchersKeptChange: (count: number) => void;
}) {
  const uid = useId();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <label htmlFor={uid} style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>Vouchers</label>
      <ToolNumberInput
        id={uid}
        min={0}
        max={activeDiff.voucherCount}
        integer
        value={vouchersKept}
        onKeyDown={replaceZeroOnDigit}
        onCommit={onVouchersKeptChange}
        style={{ width: "48px", textAlign: "center", padding: "4px 6px", fontSize: "0.75rem", cursor: "text" }}
      />
      <span style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted }}>
        / {activeDiff.voucherCount} ({activeDiff.voucherValue} frags ea.)
      </span>
    </div>
  );
}

// -- Config Section -----------------------------------------------------------

function AstraConfigSection({
  missionIdx,
  currentTraces,
  currentFragments,
  startDate,
  onMissionIdxChange,
  onCurrentTracesChange,
  onCurrentFragmentsChange,
  onStartDateChange,
}: {
  missionIdx: number;
  currentTraces: number;
  currentFragments: number;
  startDate: string;
  onMissionIdxChange: (v: number) => void;
  onCurrentTracesChange: (v: number) => void;
  onCurrentFragmentsChange: (v: number) => void;
  onStartDateChange: (v: string) => void;
}) {
  const uid = useId();
  const fieldLabel: React.CSSProperties = { color: theme.muted };

  return (
    <section className="tool-panel fade-in panel-card">
      <h2 className="tool-panel-title">Starting Point</h2>
      <div className="tool-control-row">
        <div style={{ flex: "1 1 180px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-mission`} style={fieldLabel}>Current Mission</label>
          <select
            id={`${uid}-mission`}
            className="tool-select"
            value={missionIdx}
            onChange={(e) => {
              onMissionIdxChange(Number(e.target.value));
              onCurrentTracesChange(0);
              onCurrentFragmentsChange(0);
            }}
            style={{ width: "100%" }}
          >
            {ASTRA_MISSIONS.map((m, i) => (
              <option key={m.label} value={i}>
                {m.label} ({m.tracesRequired} traces / {m.fragmentsRequired.toLocaleString()} frags)
              </option>
            ))}
          </select>
        </div>

        <div style={{ flex: "0 1 130px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-traces`} style={fieldLabel}>Current Traces</label>
          <ToolNumberInput
            id={`${uid}-traces`}
            min={0}
            max={MAX_TRACES_CAPACITY}
            integer
            value={currentTraces}
            onKeyDown={replaceZeroOnDigit}
            onCommit={onCurrentTracesChange}
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ flex: "0 1 165px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-frags`} style={fieldLabel}>Current Fragments</label>
          <ToolNumberInput
            id={`${uid}-frags`}
            min={0}
            integer
            value={currentFragments}
            onKeyDown={replaceZeroOnDigit}
            onCommit={onCurrentFragmentsChange}
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ flex: "0 1 160px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-start`} style={fieldLabel}>Start Date (UTC)</label>
          <input
            id={`${uid}-start`}
            className="tool-input"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>
      </div>
    </section>
  );
}

// -- Daily Quests Section -----------------------------------------------------

function AstraDailyQuestSection({
  dailyQuestId,
  daysPerWeek,
  futureQuestDate,
  futureQuestId,
  onDailyQuestIdChange,
  onDaysPerWeekChange,
  onFutureQuestDateChange,
  onFutureQuestIdChange,
}: {
  dailyQuestId: string;
  daysPerWeek: number;
  futureQuestDate: string;
  futureQuestId: string;
  onDailyQuestIdChange: (v: string) => void;
  onDaysPerWeekChange: (v: number) => void;
  onFutureQuestDateChange: (v: string) => void;
  onFutureQuestIdChange: (v: string) => void;
}) {
  const uid = useId();
  const fieldLabel: React.CSSProperties = { color: theme.muted };

  return (
    <section className="tool-panel fade-in panel-card">
      <h2 className="tool-panel-title">Daily Quests (Erion&apos;s Fragments)</h2>
      <div className="tool-control-row">
        <div style={{ flex: "1 1 250px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-quest`} style={fieldLabel}>Highest Daily Quest</label>
          <select
            id={`${uid}-quest`}
            className="tool-select"
            value={dailyQuestId}
            onChange={(e) => onDailyQuestIdChange(e.target.value)}
            style={{ width: "100%" }}
          >
            {ASTRA_DAILY_QUESTS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label} ({q.fragments} frags / day)
              </option>
            ))}
          </select>
        </div>

        <div style={{ flex: "0 1 100px" }}>
          <label className="tool-field-label" htmlFor={`${uid}-days`} style={fieldLabel}>Days / Week</label>
          <ToolNumberInput
            id={`${uid}-days`}
            min={0}
            max={7}
            integer
            value={daysPerWeek}
            onKeyDown={replaceZeroOnDigit}
            onCommit={onDaysPerWeekChange}
            style={{ width: "100%" }}
          />
        </div>
      </div>

      <div style={{ marginTop: "1rem", paddingTop: "0.75rem", borderTop: `1px solid ${theme.border}` }}>
        <h3 style={{ fontSize: "0.75rem", fontWeight: 700, color: theme.muted, margin: "0 0 6px" }}>
          Future Quest Upgrade (optional)
        </h3>
        <div className="tool-control-row">
          <div style={{ flex: "0 1 160px" }}>
            <label className="tool-field-label" htmlFor={`${uid}-upgrade-date`} style={fieldLabel}>Upgrade Date</label>
            <input
              id={`${uid}-upgrade-date`}
              className="tool-input"
              type="date"
              value={futureQuestDate}
              onChange={(e) => onFutureQuestDateChange(e.target.value)}
              style={{ width: "100%" }}
            />
          </div>
          <div style={{ flex: "1 1 250px" }}>
            <label className="tool-field-label" htmlFor={`${uid}-new-quest`} style={fieldLabel}>New Quest</label>
            <select
              id={`${uid}-new-quest`}
              className="tool-select"
              value={futureQuestId}
              onChange={(e) => onFutureQuestIdChange(e.target.value)}
              style={{ width: "100%" }}
            >
              <option value="">(none)</option>
              {ASTRA_DAILY_QUESTS.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label} ({q.fragments} frags / day)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </section>
  );
}

// -- Progress -----------------------------------------------------------------

function AstraProgressSection({
  tracesCompleted,
  fragmentsCompleted,
  missionIdx,
}: {
  tracesCompleted: number;
  fragmentsCompleted: number;
  missionIdx: number;
}) {
  const tracesPct = Math.min(100, (tracesCompleted / ASTRA_TOTAL_TRACES) * 100);
  const fragsPct = Math.min(100, (fragmentsCompleted / ASTRA_TOTAL_FRAGMENTS) * 100);

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "8px" }}>
        <h2 className="tool-panel-title" style={{ margin: 0 }}>Traces Progress</h2>
        <div style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.accentText }}>
          {tracesCompleted.toLocaleString()} / {ASTRA_TOTAL_TRACES.toLocaleString()}
        </div>
      </div>
      <ProgressBar pct={tracesPct} label="Astra fierce battle traces progress" />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px", fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>
        <span>Mission {missionIdx + 1} of {ASTRA_MISSIONS.length}</span>
        <span>{tracesPct.toFixed(1)}%</span>
      </div>

      <div style={{ marginTop: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "8px" }}>
          <h2 className="tool-panel-title" style={{ margin: 0 }}>Fragments Progress</h2>
          <div style={{ fontSize: "0.75rem", fontWeight: 800, color: theme.accentText }}>
            {fragmentsCompleted.toLocaleString()} / {ASTRA_TOTAL_FRAGMENTS.toLocaleString()}
          </div>
        </div>
        <ProgressBar pct={fragsPct} label="Astra Erion's fragments progress" />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px", fontSize: "0.75rem", fontWeight: 700, color: theme.muted }}>
          <span>{fragsPct.toFixed(1)}%</span>
        </div>
      </div>
    </>
  );
}

// -- Results ------------------------------------------------------------------

function AstraResultsSection({
  result,
}: {
  result: AstraCalcResult;
}) {
  const never = result.completionDate === "Never";
  const milestones: ResultRow[] = result.missionResults.map((m) => ({
    key: m.mission.label,
    label: m.mission.label,
    value: formatLongDate(m.completionDate),
    valueNote: `(${m.weeksFromStart}w)`,
  }));
  const breakdown: ResultRow[] = result.breakdown
    .filter((b) => b.tracesPerWeek > 0 || b.voucherFragmentsPerWeek > 0)
    .map((b) => ({
      key: b.bossName,
      label: b.bossName,
      value: `+${b.tracesPerWeek} traces`,
      valueNote: b.voucherFragmentsPerWeek > 0 ? `+${b.voucherFragmentsPerWeek} frags` : undefined,
    }));

  return (
    <ResultsPanel
      metrics={[
        { label: "Completion Date", value: never ? "Never" : formatLongDate(result.completionDate), danger: never },
        {
          label: "Weeks Remaining",
          value: result.weeksToComplete === Infinity ? "--" : String(result.weeksToComplete),
          danger: result.weeksToComplete === Infinity,
        },
        { label: "Traces Remaining", value: result.totalTracesNeeded.toLocaleString() },
        { label: "Fragments Remaining", value: result.totalFragmentsNeeded.toLocaleString() },
      ]}
      milestonesTitle="Mission Milestones"
      milestones={milestones}
      breakdownTitle="Weekly Income Breakdown"
      breakdown={breakdown}
      breakdownEmpty="Select bosses above to see your weekly income."
      totals={[
        { label: "Weekly Traces", value: result.weeklyTraces.toLocaleString() },
        { label: "Weekly Fragments (vouchers)", value: result.weeklyVoucherFragments.toLocaleString() },
        { label: "Weekly Fragments (dailies)", value: result.weeklyDailyFragments.toLocaleString() },
      ]}
    />
  );
}


// -- Transfer Costs -----------------------------------------------------------

/** Caveats the wiki attaches to the transfer tables. Kept as a list so the JSX
 *  below stays a table and nothing else. */
const TRANSFER_NOTES = [
  "Star force and eligible scroll stats carry over, but you cannot transfer into a stage whose star cap is below the item's star force (Stage 1: 15★, Stage 2: 20★, Stage 3: 30★).",
  "Transferring a non-shield secondary (medallion, rosary, book) into a Warrior, Mage or Shadower Astra shield costs a flat 1B instead.",
  "Terminus Defender is the only Warrior shield that can pass 20★, so every cost above that row assumes one.",
  "A Terminus Defender at 27★ or above is charged as a 26★ one.",
  "N/A marks star levels no transferable item reaches: the Mage and Shadower shields all cap at 20★.",
];

const TRANSFER_HEADER_CELL: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "4px",
};

const TRANSFER_ITEM_NAME: React.CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  textTransform: "none",
  letterSpacing: "normal",
};

function AstraTransferSection() {
  const thStyle: React.CSSProperties = { ...dataTableTh(), textAlign: "center", verticalAlign: "bottom" };
  const tdStyle: React.CSSProperties = { ...dataTableTd(), textAlign: "center" };

  return (
    <section className="tool-panel fade-in panel-card">
      <h2 className="tool-panel-title">Secondary Transfer Costs</h2>
      <p style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted, margin: "0 0 1rem", lineHeight: 1.4 }}>
        Meso cost to transfer an existing secondary into its Astra counterpart, by the star force on the item you are transferring in.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
          <thead>
            <tr>
              <th scope="col" style={{ ...thStyle, textAlign: "left" }}>Star Force</th>
              {ASTRA_TRANSFER_COLUMNS.map((col) => (
                <th key={col.label} scope="col" style={thStyle}>
                  <span style={TRANSFER_HEADER_CELL}>
                    <ItemIcon id={col.itemId} size={28} alt="" />
                    <span style={{ color: theme.text }}>{col.label}</span>
                    <span style={TRANSFER_ITEM_NAME}>{col.itemName}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ASTRA_TRANSFER_STAR_LABELS.map((starLabel, row) => (
              <tr key={starLabel}>
                <th scope="row" style={{ ...tdStyle, textAlign: "left", color: theme.accentText }}>
                  {starLabel}
                </th>
                {ASTRA_TRANSFER_COLUMNS.map((col) => {
                  const cost = col.costs[row];
                  return (
                    <td key={col.label} style={cost === null ? { ...tdStyle, color: theme.muted } : tdStyle}>
                      {cost === null ? "N/A" : formatMeso(cost)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul style={{ margin: "1rem 0 0", paddingLeft: "1.1rem", fontSize: "0.75rem", fontWeight: 600, color: theme.muted, lineHeight: 1.5 }}>
        {TRANSFER_NOTES.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </section>
  );
}


// -- Main Component -----------------------------------------------------------

export default function AstraSection() {
  const state = useAstraState();

  if (!state.mounted) return null;

  return (
    <>
      {/* Character + mission progress share one panel to keep the page header
          area short. */}
      <div className="fade-in panel-card" style={{ background: theme.panel, border: `1px solid ${theme.border}`, padding: "1.25rem", marginBottom: "1.25rem" }}>
        <CharacterSyncPanel
          characters={state.characters}
          selectedCharName={state.selectedCharName}
          onCharChange={state.handleCharChange}
        />
        <PanelDivider />
        <AstraProgressSection
          tracesCompleted={state.tracesCompleted}
          fragmentsCompleted={state.fragmentsCompleted}
          missionIdx={state.missionIdx}
        />
      </div>

      <AstraConfigSection
        missionIdx={state.missionIdx}
        currentTraces={state.currentTraces}
        currentFragments={state.currentFragments}
        startDate={state.startDate}
        onMissionIdxChange={(missionIdx) => state.patch({ missionIdx })}
        onCurrentTracesChange={(currentTraces) => state.patch({ currentTraces })}
        onCurrentFragmentsChange={(currentFragments) => state.patch({ currentFragments })}
        onStartDateChange={(startDate) => state.patch({ startDate })}
      />

      <AstraDailyQuestSection
        dailyQuestId={state.dailyQuestId}
        daysPerWeek={state.daysPerWeek}
        futureQuestDate={state.futureQuestDate}
        futureQuestId={state.futureQuestId}
        onDailyQuestIdChange={(dailyQuestId) => state.patch({ dailyQuestId })}
        onDaysPerWeekChange={(daysPerWeek) => state.patch({ daysPerWeek })}
        onFutureQuestDateChange={(futureQuestDate) => state.patch({ futureQuestDate })}
        onFutureQuestIdChange={(futureQuestId) => state.patch({ futureQuestId })}
      />

      <section className="fade-in panel-card" style={{ background: theme.panel, border: `1px solid ${theme.border}`, padding: "1.25rem", marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
          <h2 className="tool-panel-title" style={{ margin: 0 }}>
            Boss Selection
          </h2>
          <div style={{ marginLeft: "auto" }}>
            <ConfirmButton
              label="Reset"
              title="Reset boss selection?"
              message="This clears the Astra bosses and difficulties you've selected. Your mission progress and current totals stay."
              onConfirm={state.resetBosses}
            />
          </div>
        </div>
        <p style={{ fontSize: "0.75rem", fontWeight: 600, color: theme.muted, margin: "0 0 1rem", lineHeight: 1.4 }}>
          {CLEARED_HINT} A ★ marks a difficulty that also drops boss vouchers.
        </p>

        <div className="tool-card-grid">
          {ASTRA_BOSSES.map((boss) => {
            const sel = getAstraSelection(state.selections, boss.name);
            const activeDiff = sel.difficultyIdx !== null ? boss.difficulties[sel.difficultyIdx] : null;
            const traces = activeDiff ? Math.floor(activeDiff.traces / sel.partySize) : 0;
            return (
              <BossCard
                key={boss.name}
                name={boss.name}
                icon={boss.icon}
                difficulties={boss.difficulties}
                maxParty={boss.maxParty}
                difficultyIdx={sel.difficultyIdx}
                partySize={sel.partySize}
                clearedThisWeek={sel.clearedThisWeek}
                traces={traces}
                resetLabel="week"
                onDifficultyChange={(difficultyIdx) => state.patchSelection(boss.name, { difficultyIdx, vouchersKept: 0 })}
                onPartySizeChange={(partySize) => state.patchSelection(boss.name, { partySize })}
                onClearedChange={(clearedThisWeek) => state.patchSelection(boss.name, { clearedThisWeek })}
              >
                {activeDiff?.hasVoucher && (
                  <VoucherInput
                    activeDiff={activeDiff}
                    vouchersKept={sel.vouchersKept}
                    onVouchersKeptChange={(vouchersKept) => state.patchSelection(boss.name, { vouchersKept })}
                  />
                )}
              </BossCard>
            );
          })}
        </div>
      </section>

      <AstraResultsSection
        result={state.result}
      />

      <AstraTransferSection />
    </>
  );
}
