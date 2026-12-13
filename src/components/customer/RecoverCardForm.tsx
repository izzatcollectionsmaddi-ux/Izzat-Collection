"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function RecoverCardForm({
  shopSlug,
  initialError,
}: {
  shopSlug?: string;
  initialError?: string;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError === "expired"
      ? "That link expired. Enter your email to receive a new one."
      : initialError === "not_found"
        ? "We could not find that card."
        : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await fetch("/api/customers/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, shopSlug }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send card link.");
        return;
      }
      setSent(true);
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader />

      <main className="mx-auto flex max-w-[1100px] items-center justify-center px-5 py-12 sm:py-20">
        <div className="animate-editorial-in editorial-card w-full max-w-[440px] p-7 sm:p-10">
          <div className="mb-8 space-y-2">
            <p className="editorial-kicker">{t.loyaltyCardLabel}</p>
            <h1 className="font-editorial-display text-3xl font-medium text-[var(--text)]">
              {t.recoverTitle}
            </h1>
            <p className="text-base text-[var(--muted)]">{t.recoverSubtitle}</p>
          </div>

          {sent ? (
            <div className="space-y-5 rounded-[20px] border border-[var(--border)] bg-[var(--surface-subtle)] p-6 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--accent)]" />
              <p className="text-base font-medium text-[var(--text)]">
                {t.recoverSuccess}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)]"
              >
                Try another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="recover-email"
                  className="mb-2 block text-sm font-medium text-[var(--text)]"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="recover-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {error && (
                <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-500">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                <span>{sending ? t.loading : t.recoverSubmit}</span>
              </button>
            </form>
          )}

          <div className="mt-7 border-t border-[var(--border)] pt-5 text-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-[var(--muted)] hover:text-[var(--text)]"
            >
              {t.backHome}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
