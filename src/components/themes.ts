/** The real color values of one accent theme in one color mode. Components don't
 *  read these: they style with `theme`, whose values are CSS variables, so the
 *  browser picks the colors. Only code that draws to a canvas (the charts) needs
 *  real values, through `useThemePalette()`. */
export interface ThemePalette {
  name: string;
  colorMode: ColorMode;
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  /** Brand color. A fill and border color only — never a text color. See `accentText`. */
  accent: string;
  accentSoft: string;
  /** Accent-colored *text*, tuned per color mode. Use wherever accent is the ink. */
  accentText: string;
  /** Text/icon color that sits on top of an `accent` fill. Derived, never authored. */
  accentOn: string;
  timerBg: string;
  badge: string;
  badgeText: string;
}

export type ColorMode = "light" | "dark";

/** localStorage key for the saved color mode. */
export const COLOR_MODE_STORAGE = "mapledoro-color-mode";
/** What the server renders, and what a visitor with nothing saved gets. */
export const DEFAULT_COLOR_MODE: ColorMode = "light";

export function isColorMode(raw: string | null | undefined): raw is ColorMode {
  return raw === "light" || raw === "dark";
}

interface ColorModeBase {
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  timerBg: string;
  badge: string;
  badgeText: string;
}

interface AccentTheme {
  name: string;
  accent: string;
  light: { accentSoft: string; accentText: string };
  dark: { accentSoft: string; accentText: string };
}

const LIGHT_BASE: ColorModeBase = {
  bg: "#faf8f5",
  panel: "#ffffff",
  border: "#ede8e0",
  text: "#1c1814",
  muted: "#7a6f66",
  timerBg: "#faf8f5",
  badge: "#f0e8e0",
  badgeText: "#7a5a40",
};

const DARK_BASE: ColorModeBase = {
  bg: "#101014",
  panel: "#1a1a22",
  border: "#2a2a34",
  text: "#e0ddd8",
  muted: "#88828d",
  timerBg: "#141418",
  badge: "#242428",
  badgeText: "#928a92",
};

const COLOR_MODE_BASES: Record<ColorMode, ColorModeBase> = {
  light: LIGHT_BASE,
  dark: DARK_BASE,
};

// Every `accentText` here clears 4.5:1 against its own `accentSoft` and against
// every surface in its color mode (bg, panel, timerBg). Values were slid
// in OKLCH (hue and chroma preserved, lightness adjusted) until they fit; don't
// round them to cleaner hex. `accent` is exempt: it is a fill, and `accentOn`
// supplies the ink that sits on it. `accent` can never itself be readable text in
// both modes: a fill white text can sit on needs relative luminance <= 0.183,
// while readable text on #101014 needs >= 0.199, and the windows don't overlap.
// When adding an accent, also avoid the ~0.183-0.218 luminance dead zone where
// neither white nor ACCENT_INK clears 4.5:1 on the fill (`cha` was moved out of
// it); bright accents like Ludibrium and Juno correctly take dark ink, not white.
export const ACCENT_THEMES = {
  aranya: {
    name: "Aranya",
    accent: "#882233",
    light: { accentSoft: "#f6e8ec", accentText: "#6e1828" },
    dark: { accentSoft: "#200c10", accentText: "#d65c6b" },
  },
  momijigaoka: {
    name: "Momijigaoka",
    accent: "#cd3900",
    light: { accentSoft: "#fdeee6", accentText: "#bf4303" },
    dark: { accentSoft: "#281204", accentText: "#f08040" },
  },
  default: {
    name: "Default",
    accent: "#bc4c0a",
    light: { accentSoft: "#fdf0ea", accentText: "#b94b12" },
    dark: { accentSoft: "#2a1a0e", accentText: "#e89a50" },
  },
  ludibrium: {
    name: "Ludibrium",
    accent: "#856d00",
    light: { accentSoft: "#fdf6e0", accentText: "#816f00" },
    dark: { accentSoft: "#241e00", accentText: "#f0d830" },
  },
  juno: {
    name: "Juno",
    accent: "#647700",
    light: { accentSoft: "#f4f7e0", accentText: "#6a7500" },
    dark: { accentSoft: "#1c2200", accentText: "#e8f030" },
  },
  sleepywood: {
    name: "Sleepywood",
    accent: "#157220",
    light: { accentSoft: "#e6f4e8", accentText: "#0e5a18" },
    dark: { accentSoft: "#0a200c", accentText: "#3ab848" },
  },
  onyxapple: {
    name: "Onyx Apple",
    accent: "#3366FF",
    light: { accentSoft: "#e8eeff", accentText: "#2850cc" },
    dark: { accentSoft: "#0c1430", accentText: "#6090ff" },
  },
  arcaneriver: {
    name: "Arcane River",
    accent: "#2530A0",
    light: { accentSoft: "#e8e9f4", accentText: "#1c2480" },
    dark: { accentSoft: "#0a0c28", accentText: "#8088e8" },
  },
  cha: {
    name: "Cha",
    // Darkened from #6677bb: the original sat in the luminance band where
    // neither white nor ink cleared 4.5:1 as a fill.
    accent: "#6171b5",
    light: { accentSoft: "#eef0f8", accentText: "#4c5a9a" },
    dark: { accentSoft: "#141828", accentText: "#8e9cd8" },
  },
  esfera: {
    name: "Esfera",
    accent: "#7a65a0",
    light: { accentSoft: "#f2eef8", accentText: "#785fa5" },
    dark: { accentSoft: "#1c1628", accentText: "#b8a0e0" },
  },
  elluel: {
    name: "Elluel",
    accent: "#a95374",
    light: { accentSoft: "#f8ecf0", accentText: "#a05370" },
    dark: { accentSoft: "#281020", accentText: "#f0b8d0" },
  },
  yuki: {
    name: "Yuki",
    accent: "#ba4864",
    light: { accentSoft: "#fceef2", accentText: "#b84060" },
    dark: { accentSoft: "#301020", accentText: "#f080a0" },
  },
} satisfies Record<string, AccentTheme>;

export type ThemeKey = keyof typeof ACCENT_THEMES;
export const THEME_KEYS = Object.keys(ACCENT_THEMES) as ThemeKey[];

/** localStorage key for the saved accent theme. */
export const THEME_KEY_STORAGE = "mapledoro-theme-key";
export const DEFAULT_THEME_KEY: ThemeKey = "default";

/** The one check a saved theme key passes through. Past it the key is typed, so nothing
 *  downstream re-checks. */
export function isThemeKey(raw: string | null | undefined): raw is ThemeKey {
  return raw != null && Object.hasOwn(ACCENT_THEMES, raw);
}

const ACCENT_INK = "#1c1814";

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** The readable ink for text sitting on a solid `fill`. White fails WCAG AA on a
 *  bright fill; near-black fails on a dark one. Pick per fill, not per color
 *  mode — a fill is the same hex in light and dark. */
export function inkOn(fill: string): string {
  const whiteContrast = 1.05 / (relativeLuminance(fill) + 0.05);
  return whiteContrast >= 4.5 ? "#ffffff" : ACCENT_INK;
}

/** A translucent version of a solid theme color, for state borders and tints.
 *  Replaces appending alpha hex digits to the color string, which silently
 *  produces garbage for any notation other than a 6-digit hex. */
export function alpha(color: string, opacity: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(opacity * 100)}%, transparent)`;
}

export function composeTheme(accentKey: ThemeKey, colorMode: ColorMode): ThemePalette {
  const accent: AccentTheme = ACCENT_THEMES[accentKey];
  const base = COLOR_MODE_BASES[colorMode];
  const modeAccent = accent[colorMode];

  return {
    name: accent.name,
    colorMode,
    ...base,
    accent: accent.accent,
    accentSoft: modeAccent.accentSoft,
    accentText: modeAccent.accentText,
    accentOn: inkOn(accent.accent),
  };
}

type ThemeToken = Exclude<keyof ThemePalette, "name" | "colorMode">;

/**
 * Every theme color, as a reference to the CSS variable that holds it. Import
 * this and use it wherever a color goes in a style (`color: theme.muted`). The
 * values never change: switching theme or color mode changes the variables
 * (`THEME_CSS`, selected by the attributes on `<html>`), not this object, so
 * nothing re-renders and the server's HTML is the same for every theme.
 *
 * Because each value is `var(--x)` and not a hex, it can't be concatenated with
 * alpha digits or parsed. Use `alpha()` for translucency and `lightDark()` for a
 * one-off color that differs by mode.
 */
export const theme: Record<ThemeToken, string> = {
  bg: "var(--bg)",
  panel: "var(--panel)",
  border: "var(--border)",
  text: "var(--text)",
  muted: "var(--muted)",
  accent: "var(--accent)",
  accentSoft: "var(--accent-soft)",
  accentText: "var(--accent-text)",
  accentOn: "var(--accent-on)",
  timerBg: "var(--timer-bg)",
  badge: "var(--badge)",
  badgeText: "var(--badge-text)",
};

/** A color that differs by color mode and isn't worth a theme token: the browser
 *  picks the side from the `color-scheme` that `THEME_CSS` sets. */
export function lightDark(light: string, dark: string): string {
  return `light-dark(${light}, ${dark})`;
}

/** `{ accentSoft: "#fff" }` as the declarations `--accent-soft:#fff`. */
export function cssVariables(tokens: Record<string, string>): string {
  return Object.entries(tokens)
    .map(([token, value]) => `--${token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
    .join(";");
}

const COLOR_MODES: ColorMode[] = ["light", "dark"];

/** Runs in `<head>`, before anything is painted: puts the visitor's saved theme and color mode
 *  on `<html>`, which the server always sends with the defaults. Reading them here instead of
 *  from a cookie on the server is what lets every page be built once and served from cache.
 *  It checks the saved values the same way `isThemeKey` and `isColorMode` do. */
export const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement,t=localStorage.getItem(${JSON.stringify(THEME_KEY_STORAGE)}),m=localStorage.getItem(${JSON.stringify(COLOR_MODE_STORAGE)});if(${JSON.stringify(THEME_KEYS)}.indexOf(t)>=0)d.dataset.theme=t;if(m==="light"||m==="dark")d.dataset.mode=m}catch(e){}})()`;

/** The stylesheet behind `theme`, rendered once in the root layout. `<html>`
 *  carries `data-theme` and `data-mode`, and these rules turn that pair into the
 *  variables. */
export const THEME_CSS = [
  ...COLOR_MODES.map((mode) => `:root[data-mode="${mode}"]{color-scheme:${mode};${cssVariables({ ...COLOR_MODE_BASES[mode] })}}`),
  ...THEME_KEYS.flatMap((key) => {
    const { accent, light, dark } = ACCENT_THEMES[key];
    return [
      `:root[data-theme="${key}"]{${cssVariables({ accent, accentOn: inkOn(accent) })}}`,
      `:root[data-theme="${key}"][data-mode="light"]{${cssVariables(light)}}`,
      `:root[data-theme="${key}"][data-mode="dark"]{${cssVariables(dark)}}`,
    ];
  }),
].join("\n");
