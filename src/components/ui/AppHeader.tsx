"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { useTheme } from "./ThemeContext";

function EditorialMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="5"
        width="20"
        height="16"
        rx="4"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <rect
        x="6"
        y="7"
        width="20"
        height="16"
        rx="4"
        fill="var(--surface)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="20" cy="15" r="3" fill="var(--accent)" />
    </svg>
  );
}

export function AppHeader({
  rightSlot,
  title,
  logoUrl,
  homeHref = "/",
  showOwnerLoginCta = false,
  ownerLoginHref = "/owner/login",
  ownerLoginLabel,
}: {
  rightSlot?: React.ReactNode;
  title?: string;
  logoUrl?: string | null;
  homeHref?: string;
  showOwnerLoginCta?: boolean;
  ownerLoginHref?: string;
  ownerLoginLabel?: string;
}) {
  const { lang, setLang, t } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          href={homeHref}
          className="flex min-h-[48px] min-w-0 items-center gap-2.5 text-[var(--text)] transition-opacity hover:opacity-85"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={title || t.appName}
              className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
            />
          ) : (
            <EditorialMark />
          )}
          <span className="truncate font-editorial-display text-lg font-semibold tracking-tight sm:text-xl">
            {title || t.appName}
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* Language Switcher: EN / తెలుగు */}
          <div
            role="group"
            aria-label="Language"
            className="inline-flex h-12 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`inline-flex h-10 items-center rounded-full px-3 text-xs font-semibold tracking-wide transition-colors ${
                lang === "en"
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("te")}
              aria-pressed={lang === "te"}
              className={`inline-flex h-10 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                lang === "te"
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              తెలుగు
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t.themeLight : t.themeDark}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[var(--gold)]" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--text)]" />
            )}
          </button>

          {/* Optional Owner Login / Custom Right Pill */}
          {rightSlot ??
            (showOwnerLoginCta ? (
              <Link
                href={ownerLoginHref}
                className="hidden h-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex"
              >
                {ownerLoginLabel || t.ownerLoginButton}
              </Link>
            ) : null)}
        </div>
      </div>
    </header>
  );
}
