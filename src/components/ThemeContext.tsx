"use client";

import { createContext, use, useEffect, type ReactNode } from "react";
import {
  COLOR_MODE_STORAGE, DEFAULT_COLOR_MODE, DEFAULT_THEME_KEY, THEME_KEY_STORAGE, composeTheme, isColorMode, isThemeKey,
  type ColorMode, type ThemeKey, type ThemePalette,
} from "./themes";
import { usePersistedSetting } from "./usePersistedSetting";
import { useMounted } from "../lib/useMounted";

interface ThemeContextType {
  themeKey: ThemeKey;
  setThemeKey: (key: ThemeKey) => void;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeKey, setThemeKey] = usePersistedSetting(THEME_KEY_STORAGE, isThemeKey, DEFAULT_THEME_KEY);
  const [colorMode, setColorMode] = usePersistedSetting(COLOR_MODE_STORAGE, isColorMode, DEFAULT_COLOR_MODE);
  const mounted = useMounted();

  // The attributes on <html> pick which of THEME_CSS's variables apply. Changing them is the
  // whole theme switch. THEME_INIT_SCRIPT has already set the saved pair by the time this
  // runs, and until hydration finishes the two values above are still the defaults, so
  // writing them then would flash the default theme over the saved one.
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.dataset.theme = themeKey;
    document.documentElement.dataset.mode = colorMode;
  }, [mounted, themeKey, colorMode]);

  const value = { themeKey, setThemeKey, colorMode, setColorMode };

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const context = use(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

/** The current theme's real color values, for drawing to a canvas (charts), which
 *  can't resolve CSS variables. Everything else styles with `theme` from themes.ts. */
export function useThemePalette(): ThemePalette {
  const { themeKey, colorMode } = useTheme();
  return composeTheme(themeKey, colorMode);
}
