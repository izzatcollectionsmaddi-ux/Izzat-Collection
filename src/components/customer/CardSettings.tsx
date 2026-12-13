"use client";

import { useState } from "react";
import { Bell, Mail, Moon, Sun, UserX } from "lucide-react";
import { useTheme } from "@/components/ui/ThemeContext";
import { useTranslation } from "@/i18n/context";
import type { CustomerCardView } from "@/types/database";

export function CardSettings({
  cardView,
  onUpdated,
  onEnablePushRequested,
}: {
  cardView: CustomerCardView;
  onUpdated: (next: CustomerCardView) => void;
  onEnablePushRequested?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function updatePreferences(payload: Record<string, unknown>) {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/customers/card/${encodeURIComponent(cardView.card.qr_token)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as CustomerCardView;
        onUpdated(updated);
        setStatusMessage(t.saved);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePush() {
    if (!cardView.customer.push_enabled && onEnablePushRequested) {
      await onEnablePushRequested();
      return;
    }
    await updatePreferences({ pushEnabled: !cardView.customer.push_enabled });
  }

  async function handleToggleEmail() {
    await updatePreferences({ emailEnabled: !cardView.customer.email_enabled });
  }

  async function handleUnsubscribeAll() {
    await updatePreferences({ unsubscribeAll: true });
    setStatusMessage(t.unsubscribedTitle);
  }

  return (
    <section className="editorial-card space-y-5 p-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="editorial-kicker">{t.tabSettings}</p>
          <h2 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
            {t.cardSettingsTitle}
          </h2>
        </div>
        {statusMessage && (
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--text)]">
            {statusMessage}
          </span>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex min-h-[58px] items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
          <div className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-[var(--muted)]" />
            <span className="text-sm font-medium text-[var(--text)]">
              {t.pushNotificationsToggle}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cardView.customer.push_enabled}
            disabled={busy}
            onClick={handleTogglePush}
            className="relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] transition-colors"
            style={{
              backgroundColor: cardView.customer.push_enabled
                ? "var(--accent)"
                : "var(--surface)",
            }}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                cardView.customer.push_enabled
                  ? "translate-x-7"
                  : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex min-h-[58px] items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-[var(--muted)]" />
            <span className="text-sm font-medium text-[var(--text)]">
              {t.emailNotificationsToggle}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cardView.customer.email_enabled}
            disabled={busy}
            onClick={handleToggleEmail}
            className="relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] transition-colors"
            style={{
              backgroundColor: cardView.customer.email_enabled
                ? "var(--accent)"
                : "var(--surface)",
            }}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                cardView.customer.email_enabled
                  ? "translate-x-7"
                  : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex min-h-[58px] items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
          <div className="flex items-center gap-3">
            {theme === "dark" ? (
              <Moon className="h-4 w-4 text-[var(--gold)]" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--muted)]" />
            )}
            <span className="text-sm font-medium text-[var(--text)]">
              {t.appearanceLabel}
            </span>
          </div>
          <div className="flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
            {(["light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  theme === mode
                    ? "bg-[var(--text)] text-[var(--bg)]"
                    : "text-[var(--muted)]"
                }`}
              >
                {mode === "light" ? t.themeLight : t.themeDark}
              </button>
            ))}
          </div>
        </div>

        {(cardView.customer.push_enabled || cardView.customer.email_enabled) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleUnsubscribeAll}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] px-5 text-sm font-medium text-[var(--muted)] transition-colors hover:border-red-500/40 hover:text-red-500"
          >
            <UserX className="h-4 w-4" />
            <span>{t.unsubscribeAllButton}</span>
          </button>
        )}
      </div>
    </section>
  );
}
