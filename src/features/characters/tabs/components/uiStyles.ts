import type { CSSProperties } from "react";
import { statusText } from "../../../../components/statusColors";
import { theme } from "../../../../components/themes";

export function panelCardStyle(padding: string): CSSProperties {
  return {
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: "18px",
    padding,
    boxShadow: "0 12px 36px rgba(0,0,0,0.08)",
  };
}

export function titleStyle(): CSSProperties {
  return {
    fontFamily: "var(--font-heading)",
    fontSize: "1.8rem",
    lineHeight: 1.15,
    margin: 0,
    marginBottom: "0.45rem",
  };
}

export function subtitleStyle(): CSSProperties {
  return { color: theme.muted, fontSize: "0.95rem", fontWeight: 600, margin: 0 };
}

export function primaryButtonStyle(padding = "0.65rem 0.9rem"): CSSProperties {
  return {
    border: "none",
    borderRadius: "10px",
    background: theme.accent,
    color: theme.accentOn,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.9rem",
    padding,
    cursor: "pointer",
  };
}

export function secondaryButtonStyle(padding = "0.65rem 0.9rem"): CSSProperties {
  return {
    border: `1px solid ${theme.border}`,
    borderRadius: "10px",
    background: theme.bg,
    color: theme.text,
    fontFamily: "inherit",
    fontWeight: 700,
    fontSize: "0.9rem",
    padding,
    cursor: "pointer",
  };
}

export function dangerButtonStyle(padding = "0.28rem 0.62rem"): CSSProperties {
  const red = statusText("danger");
  return {
    border: `1px solid ${red}`,
    borderRadius: "999px",
    background: theme.bg,
    color: red,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.78rem",
    padding,
    width: "fit-content",
    cursor: "pointer",
  };
}

export function successButtonStyle(padding = "0.28rem 0.62rem"): CSSProperties {
  const green = statusText("success");
  return {
    border: `1px solid ${green}`,
    borderRadius: "999px",
    background: theme.bg,
    color: green,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: "0.78rem",
    padding,
    width: "fit-content",
    cursor: "pointer",
  };
}
