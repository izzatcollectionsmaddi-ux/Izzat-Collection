"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Mail, Ticket } from "lucide-react";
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
      ? "That link expired. Enter your email to get a new one."
      : initialError === "not_found"
        ? "We couldn't find that card."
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
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader />

      <main className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-xl shadow-orange-950/5 sm:p-8">
          <div className="mb-5 flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm">
              <Ticket className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                {t.recoverTitle}
              </h1>
            </div>
          </div>

          <p className="mb-6 text-base leading-relaxed text-[var(--text-muted)]">
            {t.recoverSubtitle}
          </p>

          {sent ? (
            <div className="rounded-3xl border border-green-200 bg-green-50 p-5 text-center dark:border-green-900/60 dark:bg-green-950/40">
              <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-green-600 dark:text-green-400" />
              <p className="text-base font-bold text-green-900 dark:text-green-200">
                {t.recoverSuccess}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-4 min-h-[44px] text-sm font-bold text-orange-600 underline dark:text-orange-400"
              >
                Try another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="recover-email"
                  className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
                >
                  {t.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-stone-400" />
                  <input
                    id="recover-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] py-3 pl-12 pr-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 py-3.5 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowRight className="h-5 w-5" />
                )}
                <span>{sending ? t.loading : t.recoverButton}</span>
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-[var(--border-warm)] pt-4 text-center">
            <Link
              href={shopSlug ? `/s/${shopSlug}` : "/"}
              className="text-sm font-bold text-[var(--text-muted)] hover:text-orange-600"
            >
              {t.backHome}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
