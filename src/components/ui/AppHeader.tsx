"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Moon, Sparkles, Sun, Zap } from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { BRAND_EMBLEM_PATH } from "@/lib/brand";
import { MagneticButton } from "./CinematicCursor";
import { useMotionPreferences } from "./MotionContext";
import { useTheme } from "./ThemeContext";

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
  const { isLite, toggleLiteMode } = useMotionPreferences();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link
          href={homeHref}
          className="flex min-h-[48px] min-w-0 items-center gap-2 text-[var(--text)] transition-opacity hover:opacity-85 sm:gap-2.5"
        >
          <img
            src={logoUrl || BRAND_EMBLEM_PATH}
            alt={title || t.appName}
            className="h-8 w-8 shrink-0 rounded-full border border-[var(--gold)]/30 object-cover sm:h-9 sm:w-9"
          />
          <span className="truncate font-editorial-display text-lg font-normal tracking-tight sm:text-2xl">
            {title || t.appName}
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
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
              className={`inline-flex h-10 items-center rounded-full px-2.5 text-xs font-semibold tracking-wide transition-colors sm:px-3 ${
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
              className={`inline-flex h-10 items-center rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
                lang === "te"
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              తెలుగు
            </button>
          </div>

          {/* Reduce Motion / Lite Mode Toggle */}
          <button
            type="button"
            onClick={toggleLiteMode}
            aria-pressed={isLite}
            aria-label={isLite ? t.liteModeLabel : t.motionOnLabel}
            title={isLite ? t.liteModeLabel : t.motionOnLabel}
            className={`inline-flex h-12 min-w-[48px] items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors sm:px-3.5 ${
              isLite
                ? "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
                : "border-[var(--gold)]/40 bg-[var(--gold-soft)] text-[var(--gold-text)]"
            }`}
          >
            {isLite ? (
              <Zap className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isLite ? t.liteModeLabel : t.motionOnLabel}
            </span>
          </button>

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
              <MagneticButton
                href={ownerLoginHref}
                className="hidden h-12 items-center justify-center rounded-full border border-[var(--gold)]/40 bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--surface-raised)] sm:inline-flex"
              >
                {ownerLoginLabel || t.ownerLoginButton}
              </MagneticButton>
            ) : null)}
        </div>
      </div>
    </header>
  );
}
