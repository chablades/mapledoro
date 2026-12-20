"use client";

import type { ThemePalette } from "../../../components/themes";
import { useThemePalette } from "../../../components/ThemeContext";
import { chartSeriesColor } from "../../../components/chartColors";
import { useLazyChart } from "../useLazyChart";
import type { PitchedBossDrop } from "./types";

function getLastNMonths(n: number): string[] {
  const months: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

function formatMonth(ym: string): string {
  const [y, m] = ym.split("-");
  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${MONTH_NAMES[parseInt(m, 10) - 1]} '${y.slice(2)}`;
}

/* ------------------------------------------------------------------ */
/*  Chart data                                                         */
/* ------------------------------------------------------------------ */

function buildMonthlyData(drops: PitchedBossDrop[], palette: ThemePalette) {
  const months = getLastNMonths(6);
  const labels = months.map(formatMonth);
  const charNames = Array.from(new Set(drops.map((d) => d.characterName)));

  const datasets = charNames.map((name) => {
    const color = chartSeriesColor(palette.colorMode, name);
    return {
      label: name,
      data: months.map(
        (month) => drops.filter((d) => d.characterName === name && d.date.startsWith(month)).length,
      ),
      borderColor: color,
      backgroundColor: color,
      tension: 0.25,
      pointRadius: 4,
      pointHoverRadius: 6,
      borderWidth: 2.5,
    };
  });

  return { labels, datasets };
}

function lineOptions(palette: ThemePalette) {
  return {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: { position: "bottom" as const, labels: { color: palette.muted, font: { size: 12, weight: 600 as const } } },
      tooltip: { mode: "index" as const, intersect: false },
    },
    scales: {
      x: { ticks: { color: palette.muted }, grid: { color: palette.border } },
      y: { beginAtZero: true, ticks: { color: palette.muted, stepSize: 1 }, grid: { color: palette.border } },
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

/** Per-item totals live in the Collection grid, so the only chart here is the one
 *  the grid can't show: how the drops are spread over time, per character. */
export default function PitchedBossCharts({
  drops,
}: {
  drops: PitchedBossDrop[];
}) {
  const Line = useLazyChart()?.Line;
  const palette = useThemePalette();
  if (!Line) return null;

  return (
    <div className="tool-panel fade-in panel-card">
      <h2 className="tool-panel-title">Monthly Drops by Character</h2>
      <Line data={buildMonthlyData(drops, palette)} options={lineOptions(palette)} />
    </div>
  );
}
