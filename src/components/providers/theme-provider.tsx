"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { DEFAULT_THEME_CONFIG, type ThemeConfig } from "@/lib/types";

interface ThemeContextValue {
  theme: ThemeConfig;
  setTheme: (next: ThemeConfig) => void;
  updateTheme: (patch: Partial<ThemeConfig>) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME_CONFIG,
  setTheme: () => {},
  updateTheme: () => {},
});

const STORAGE_KEY = "tc_theme_pref_v1";

function applyThemeToDom(theme: ThemeConfig) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.setAttribute("data-theme", theme.preset);
  if (theme.preset === "personal") {
    html.setAttribute("data-personal-base", theme.personalBase);
    html.style.setProperty("--tc-seal", theme.personalAccent || "#8c9680");
    html.style.setProperty("--tc-accent", theme.personalAccent || "#8c9680");
  } else {
    html.removeAttribute("data-personal-base");
    html.style.removeProperty("--tc-seal");
    html.style.removeProperty("--tc-accent");
  }
  const grain = Math.max(0, Math.min(0.08, theme.grainIntensity ?? 0.02));
  html.style.setProperty("--tc-grain-opacity", String(grain));
}

export function ThemeProvider({
  children,
  initialTheme,
}: {
  children: React.ReactNode;
  initialTheme?: ThemeConfig | null;
}) {
  const [theme, setThemeState] = useState<ThemeConfig>(
    initialTheme ?? DEFAULT_THEME_CONFIG
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (initialTheme) {
        applyThemeToDom(initialTheme);
        return;
      }
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<ThemeConfig>;
          const merged = { ...DEFAULT_THEME_CONFIG, ...parsed };
          setThemeState(merged);
          applyThemeToDom(merged);
          return;
        }
      } catch {
        // ignore storage errors
      }
      applyThemeToDom(DEFAULT_THEME_CONFIG);
    });
    return () => {
      cancelled = true;
    };
  }, [initialTheme]);

  const setTheme = useCallback((next: ThemeConfig) => {
    setThemeState(next);
    applyThemeToDom(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const updateTheme = useCallback(
    (patch: Partial<ThemeConfig>) => {
      setThemeState((prev) => {
        const next = { ...prev, ...patch };
        applyThemeToDom(next);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, updateTheme }}>
      {children}
      <div aria-hidden="true" className="film-grain" />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
