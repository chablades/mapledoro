"use client";

import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { STATUS, statusText } from "./statusColors";
import WarningIcon from "./WarningIcon";
import { theme } from "./themes";

function modalPanelStyle(): CSSProperties {
  return {
    width: "min(420px, 100%)",
    borderRadius: "14px",
    border: `1px solid ${theme.border}`,
    background: theme.panel,
    color: theme.text,
    padding: "1rem",
    boxShadow: "0 16px 48px rgba(0,0,0,0.24)",
    display: "grid",
    gap: "0.75rem",
  };
}

function cancelButtonStyle(): CSSProperties {
  return {
    border: `1px solid ${theme.border}`,
    borderRadius: "10px",
    background: theme.bg,
    color: theme.text,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.86rem",
    padding: "0.5rem 0.75rem",
    cursor: "pointer",
  };
}

function confirmButtonStyle(danger: boolean): CSSProperties {
  return {
    border: `1px solid ${danger ? STATUS.danger.fill : theme.accent}`,
    borderRadius: "10px",
    background: danger ? STATUS.danger.fill : theme.accent,
    color: danger ? STATUS.danger.on : theme.accentOn,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.86rem",
    padding: "0.5rem 0.8rem",
    cursor: "pointer",
  };
}

interface ConfirmModalProps {
  title: string;
  description: string;
  /** Optional standalone callout below the description for a consequence worth calling out
   *  on its own line (e.g. data loss) rather than folding into the plain description text. */
  warning?: string;
  confirmLabel: string;
  confirmDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  title,
  description,
  warning,
  confirmLabel,
  confirmDanger = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.42)",
        display: "grid",
        placeItems: "center",
        zIndex: 60,
        padding: "1rem",
      }}
    >
      <div style={modalPanelStyle()}>
        <p style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
          {title}
        </p>
        <p style={{ margin: 0, color: theme.muted, fontSize: "0.86rem", fontWeight: 700 }}>
          {description}
        </p>
        {warning && (
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: "0.4rem", color: statusText("warning"), fontSize: "0.86rem", fontWeight: 800 }}>
            <WarningIcon color={statusText("warning")} />
            {warning}
          </p>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.55rem" }}>
          <button
            type="button"
            onClick={onCancel}
            style={cancelButtonStyle()}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={confirmButtonStyle(confirmDanger)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
