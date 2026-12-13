"use client";

import { useState } from "react";
import { Bell, Mail, Moon, Settings, Sun, UserX } from "lucide-react";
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
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Settings className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <h2 className="text-lg font-extrabold text-[var(--text-main)]">
            {t.cardSettingsTitle}
          </h2>
        </div>
        {statusMessage && (
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800 dark:bg-green-950 dark:text-green-300">
            {statusMessage}
          </span>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/60 px-4 py-3">
          <div className="flex items-center gap-3">
            <Bell className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <span className="text-base font-bold text-[var(--text-main)]">
              {t.pushNotificationsToggle}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cardView.customer.push_enabled}
            disabled={busy}
            onClick={handleTogglePush}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              cardView.customer.push_enabled
                ? "bg-green-600"
                : "bg-stone-300 dark:bg-stone-700"
            }`}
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

        <div className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/60 px-4 py-3">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <span className="text-base font-bold text-[var(--text-main)]">
              {t.emailNotificationsToggle}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cardView.customer.email_enabled}
            disabled={busy}
            onClick={handleToggleEmail}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              cardView.customer.email_enabled
                ? "bg-green-600"
                : "bg-stone-300 dark:bg-stone-700"
            }`}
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

        <div className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/60 px-4 py-3">
          <div className="flex items-center gap-3">
            {theme === "dark" ? (
              <Moon className="h-5 w-5 text-amber-400" />
            ) : (
              <Sun className="h-5 w-5 text-orange-600" />
            )}
            <span className="text-base font-bold text-[var(--text-main)]">
              {t.appearanceLabel}
            </span>
          </div>
          <div className="flex rounded-xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-1">
            {(["light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-extrabold transition ${
                  theme === mode
                    ? "bg-orange-600 text-white"
                    : "text-[var(--text-muted)]"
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
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-warm)] px-4 py-3 text-sm font-bold text-[var(--text-muted)] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
          >
            <UserX className="h-4 w-4" />
            <span>{t.unsubscribeAllButton}</span>
          </button>
        )}
      </div>
    </section>
  );
}
