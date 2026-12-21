"use client";

import { theme } from "../../../../components/themes";

// Shared by every editable-node-list section, meaning V Matrix, HEXA Matrix and the Scouter
// Simulator's HEXA tab. It renders a label, optionally with Clear and Max All controls above a
// divider. onMaxAll, onClear and btnStyle are all optional, since HexaMatrixSetupStep also uses
// this as a bare section header for Main Stat and Alternative Stats with no controls.
//
// `tight` drops the buttons' enlarged tap area (see `.section-btn` in globals.css), for the
// Simulator's denser layout, where it would squeeze the tiles.
export default function SectionLabel({ label, onMaxAll, onClear, tight }: {
  label: string;
  onMaxAll?: () => void;
  onClear?: () => void;
  tight?: boolean;
}) {
  const btnClass = tight ? "section-btn section-btn-tight" : "section-btn";
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "baseline",
      marginBottom: "0.45rem", paddingBottom: "0.25rem", borderBottom: `1px solid ${theme.border}`,
    }}>
      <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 800, color: theme.muted, letterSpacing: "0.05em", textTransform: "uppercase" }}>
        {label}
      </p>
      {(onMaxAll || onClear) && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          {onClear && <button type="button" className={btnClass} onClick={onClear}>Clear</button>}
          {onClear && onMaxAll && <span style={{ width: 1, alignSelf: "stretch", background: theme.border, flexShrink: 0 }} />}
          {onMaxAll && <button type="button" className={`${btnClass} section-btn-accent`} onClick={onMaxAll}>Max All</button>}
        </div>
      )}
    </div>
  );
}
