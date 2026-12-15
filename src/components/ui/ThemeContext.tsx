"use client";

import { usePathname } from "next/navigation";
import React, { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";

export type ThemeMode = "light" | "dark";

const OWNER_STORAGE_KEY = "shopcard_theme_owner";
const CUSTOMER_STORAGE_KEY = "shopcard_theme_customer";

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggleTheme: () => {},
  setTheme: () => {},
});

function isCustomerSurfacePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/c/") ||
    pathname.startsWith("/s/") ||
    pathname.startsWith("/recover") ||
    pathname.startsWith("/unsubscribe")
  );
}

function subscribeColorScheme(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getColorSchemeSnapshot(): "light" | "dark" | "unknown" {
  if (typeof window === "undefined" || !window.matchMedia) return "unknown";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
    root.classList.remove("light");
  } else {
    root.classList.remove("dark");
    root.classList.add("light");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCustomer = isCustomerSurfacePath(pathname);
  const storageKey = isCustomer ? CUSTOMER_STORAGE_KEY : OWNER_STORAGE_KEY;

  const stored = useLocalStorageValue(storageKey, null);
  const systemScheme = useSyncExternalStore(
    subscribeColorScheme,
    getColorSchemeSnapshot,
    () => "unknown"
  );

  // Dark cinematic theme is default across the app; on the customer card
  // users can tap "Light mode" for direct sunlight readability.
  const theme: ThemeMode =
    stored === "dark" || stored === "light"
      ? stored
      : isCustomer && systemScheme === "light"
        ? "dark"
        : "dark";

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  const setTheme = (next: ThemeMode) => {
    applyThemeClass(next);
    setLocalStorageItem(storageKey, next);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <div className="surface-cinematic-default relative min-h-screen">
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
