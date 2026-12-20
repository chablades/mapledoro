"use client";

import { createContext, use, useEffect, useMemo, type ReactNode } from "react";
import {
  COLOR_MODE_STORAGE, THEME_KEY_STORAGE, composeTheme, isColorMode, isThemeKey,
  type ColorMode, type ThemeKey, type ThemePalette,
} from "./themes";
import { usePersistedSetting } from "./usePersistedSetting";

interface ThemeContextType {
  themeKey: ThemeKey;
  setThemeKey: (key: ThemeKey) => void;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
  initialThemeKey: ThemeKey;
  initialColorMode: ColorMode;
}

export function ThemeProvider({ children, initialThemeKey, initialColorMode }: ThemeProviderProps) {
  const [themeKey, setThemeKey] = usePersistedSetting(THEME_KEY_STORAGE, isThemeKey, initialThemeKey);
  const [colorMode, setColorMode] = usePersistedSetting(COLOR_MODE_STORAGE, isColorMode, initialColorMode);

  // The attributes on <html> (first set server-side in layout.tsx) pick which
  // of THEME_CSS's variables apply. Changing them is the whole theme switch.
  useEffect(() => {
    document.documentElement.dataset.theme = themeKey;
    document.documentElement.dataset.mode = colorMode;
  }, [themeKey, colorMode]);

  const value = useMemo(
    () => ({ themeKey, setThemeKey, colorMode, setColorMode }),
    [themeKey, setThemeKey, colorMode, setColorMode],
  );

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
