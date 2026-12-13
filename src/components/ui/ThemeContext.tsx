"use client";

import React, { createContext, useContext, useEffect } from "react";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "shopcard_theme";

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggleTheme: () => {},
  setTheme: () => {},
});

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const stored = useLocalStorageValue(STORAGE_KEY, null);

  // Light theme is always the default; dark mode stays an explicit user option.
  const theme: ThemeMode = stored === "dark" ? "dark" : "light";

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  const setTheme = (next: ThemeMode) => {
    applyThemeClass(next);
    setLocalStorageItem(STORAGE_KEY, next);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
