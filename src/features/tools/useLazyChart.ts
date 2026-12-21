"use client";

import { useEffect, useState } from "react";

// Module scope rather than inside the hook: the compiler can't yet lower dynamic
// import() expressions, and one in the hook body would leave the whole hook unoptimized.
async function loadCharts() {
  const [c, { Line, Bar }] = await Promise.all([import("chart.js"), import("react-chartjs-2")]);
  // chart.js only draws what has been registered, and its registry is global, so
  // this is the union of what every chart panel needs. Add to it when a new panel
  // needs another scale, element, or plugin.
  c.Chart.register(
    c.CategoryScale, c.LinearScale, c.PointElement, c.LineElement, c.BarElement,
    c.Tooltip, c.Legend, c.Filler,
  );
  return { Line, Bar };
}

/**
 * Loads chart.js and react-chartjs-2 the first time a chart panel renders.
 *
 * Together they are ~180 KB, and every panel that uses them is conditional
 * (nothing simulated yet, nothing tracked with income, no drops logged), so the
 * cost is only worth paying once the panel is actually on screen.
 *
 * Returns `null` until the modules land, and stays `null` if the chunk fails to
 * load, which renders the panel as nothing rather than breaking the page.
 */
export function useLazyChart(): Awaited<ReturnType<typeof loadCharts>> | null {
  const [charts, setCharts] = useState<Awaited<ReturnType<typeof loadCharts>> | null>(null);

  useEffect(() => {
    loadCharts()
      .then(setCharts)
      .catch(() => {
        // Chunk failed to load; leave `charts` null so the panel renders nothing.
      });
  }, []);

  return charts;
}
