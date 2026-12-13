"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Moon, ShoppingBag, Sun } from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { useTheme } from "./ThemeContext";

export function AppHeader({
  rightSlot,
  title,
  logoUrl,
  homeHref = "/",
}: {
  rightSlot?: React.ReactNode;
  title?: string;
  logoUrl?: string | null;
  homeHref?: string;
}) {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-warm)] bg-[var(--bg-card)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
        <Link
          href={homeHref}
          className="flex min-w-0 items-center gap-2.5 text-[var(--text-main)]"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={title || t.appName}
              className="h-10 w-10 shrink-0 rounded-2xl border border-[var(--border-warm)] object-cover shadow-xs"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm shadow-orange-500/25">
              <ShoppingBag className="h-5 w-5" />
            </span>
          )}
          <span className="truncate text-lg font-extrabold tracking-tight">
            {title || t.appName}
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t.themeLight : t.themeDark}
            className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-card)] text-[var(--text-main)] transition hover:bg-[var(--bg-soft)]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-stone-600" />
            )}
          </button>

          {rightSlot}
        </div>
      </div>
    </header>
  );
}
