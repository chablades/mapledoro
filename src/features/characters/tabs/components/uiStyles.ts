import type { CSSProperties } from "react";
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

export const titleStyle: CSSProperties = {
  fontFamily: "var(--font-heading)",
  fontSize: "1.8rem",
  lineHeight: 1.15,
  margin: 0,
  marginBottom: "0.45rem",
};

export const subtitleStyle: CSSProperties = { color: theme.muted, fontSize: "0.95rem", fontWeight: 600, margin: 0 };

