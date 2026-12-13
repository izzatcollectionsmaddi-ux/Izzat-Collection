"use client";

import React, { createContext, useContext, useEffect } from "react";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";
import { en } from "./en";
import { te } from "./te";
import type { TranslationDictionary } from "./types";

export type UiLanguage = "en" | "te";

const STORAGE_KEY = "shopcard_lang";

interface LanguageContextValue {
  lang: UiLanguage;
  setLang: (lang: UiLanguage) => void;
  toggleLang: () => void;
  t: TranslationDictionary;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: en,
});

export function formatText(
  template: string,
  vars: Record<string, string | number>
): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template
  );
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const stored = useLocalStorageValue(STORAGE_KEY, "en");
  const lang: UiLanguage = stored === "te" ? "te" : "en";
  const t = lang === "te" ? te : en;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  const setLang = (next: UiLanguage) => {
    setLocalStorageItem(STORAGE_KEY, next);
  };

  const toggleLang = () => {
    setLang(lang === "en" ? "te" : "en");
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  return useContext(LanguageContext);
}
