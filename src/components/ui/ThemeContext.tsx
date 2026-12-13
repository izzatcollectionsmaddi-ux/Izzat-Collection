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

  // Route defaults:
  // - Customer card / join / recover views default to Light for outdoor sunlight readability.
  // - Owner dashboard & landing default to Dark (#1C1916), while honoring explicit manual toggle
  //   and prefers-color-scheme dark when unset.
  const routeDefault: ThemeMode = isCustomer ? "light" : "dark";
  const theme: ThemeMode =
    stored === "dark" || stored === "light"
      ? stored
      : systemScheme === "dark" && !isCustomer
        ? "dark"
        : routeDefault;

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
      <div
        className={
          isCustomer ? "surface-customer-default min-h-screen" : "surface-owner-default min-h-screen"
        }
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
