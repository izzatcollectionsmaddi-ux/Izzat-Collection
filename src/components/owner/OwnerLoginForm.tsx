"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function OwnerLoginForm({
  supabaseReady,
  authError,
}: {
  supabaseReady: boolean;
  authError?: string | null;
}) {
  const router = useRouter();
  const { t } = useTranslation();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(
    authError === "auth_failed"
      ? "That reset link expired. Enter your email to get a fresh one."
      : null
  );

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseReady) {
      setError("Store database environment variables are not configured yet.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Incorrect email or password.");
        return;
      }

      router.push("/owner/dashboard");
      router.refresh();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseReady) {
      setError("Store database environment variables are not configured yet.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/owner/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send reset email.");
        return;
      }
      setResetSent(true);
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader />

      <main className="mx-auto flex max-w-[1100px] items-center justify-center px-5 py-12 sm:py-20">
        <div className="animate-editorial-in editorial-card w-full max-w-[440px] p-7 sm:p-10">
          <div className="mb-8 space-y-2">
            <p className="editorial-kicker">{t.heroGreeting}</p>
            <h1 className="font-editorial-display text-3xl font-medium text-[var(--text)]">
              {mode === "forgot" ? t.forgotPasswordTitle : t.ownerLoginTitle}
            </h1>
            <p className="text-base text-[var(--muted)]">
              {mode === "forgot"
                ? t.forgotPasswordSubtitle
                : t.ownerLoginSubtitle}
            </p>
          </div>

          {mode === "forgot" && resetSent ? (
            <div className="space-y-5 rounded-[20px] border border-[var(--border)] bg-[var(--surface-subtle)] p-6 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--accent-text)]" />
              <p className="text-base font-medium text-[var(--text)]">
                {t.resetLinkSent}
              </p>
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  setMode("login");
                  setError(null);
                }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
              >
                {t.backToLogin}
              </button>
            </div>
          ) : mode === "forgot" ? (
            <form onSubmit={handleForgotSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-2 block text-sm font-medium text-[var(--text)]"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourshop.com"
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none transition-colors focus:border-[var(--accent)]"
                />
              </div>

              {error && (
                <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? t.loading : t.sendResetLinkButton}</span>
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className="min-h-[44px] px-4 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                >
                  {t.backToLogin}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="owner-email"
                  className="mb-2 block text-sm font-medium text-[var(--text)]"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="owner-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourshop.com"
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none transition-colors focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="owner-password"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    {t.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                    }}
                    className="text-xs font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)]"
                  >
                    {t.forgotPasswordLink}
                  </button>
                </div>
                <input
                  id="owner-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none transition-colors focus:border-[var(--accent)]"
                />
              </div>

              {error && (
                <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                <span>{submitting ? t.signingIn : t.signInButton}</span>
              </button>
            </form>
          )}

          <div className="mt-7 border-t border-[var(--border)] pt-5 text-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              {t.backHome}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
