"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Store,
} from "lucide-react";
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
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader />

      <main className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-xl shadow-orange-950/5 sm:p-8">
          <div className="mb-5 flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
              {mode === "forgot" ? (
                <KeyRound className="h-7 w-7" />
              ) : (
                <Store className="h-7 w-7" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                {mode === "forgot"
                  ? t.forgotPasswordTitle
                  : t.ownerLoginTitle}
              </h1>
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                {t.tagline}
              </p>
            </div>
          </div>

          <p className="mb-6 text-base leading-relaxed text-[var(--text-muted)]">
            {mode === "forgot"
              ? t.forgotPasswordSubtitle
              : t.ownerLoginSubtitle}
          </p>

          {mode === "forgot" && resetSent ? (
            <div className="rounded-3xl border border-green-200 bg-green-50 p-6 text-center dark:border-green-900/60 dark:bg-green-950/40">
              <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-green-600 dark:text-green-400" />
              <p className="text-base font-bold text-green-900 dark:text-green-200">
                {t.resetLinkSent}
              </p>
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  setMode("login");
                  setError(null);
                }}
                className="mt-4 min-h-[44px] text-sm font-bold text-orange-600 underline dark:text-orange-400"
              >
                {t.backToLogin}
              </button>
            </div>
          ) : mode === "forgot" ? (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
                >
                  {t.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-stone-400" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourshop.com"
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
                disabled={submitting}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 py-3.5 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowRight className="h-5 w-5" />
                )}
                <span>{submitting ? t.loading : t.sendResetLinkButton}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="w-full py-2 text-center text-sm font-bold text-[var(--text-muted)] hover:text-orange-600"
              >
                {t.backToLogin}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="owner-email"
                  className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
                >
                  {t.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-stone-400" />
                  <input
                    id="owner-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourshop.com"
                    className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] py-3 pl-12 pr-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="owner-password"
                    className="block text-base font-bold text-[var(--text-main)]"
                  >
                    {t.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                    }}
                    className="text-xs font-extrabold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    {t.forgotPasswordLink}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-stone-400" />
                  <input
                    id="owner-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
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
                disabled={submitting}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-5 py-3.5 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:from-orange-600 hover:to-red-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowRight className="h-5 w-5" />
                )}
                <span>{submitting ? t.signingIn : t.signInButton}</span>
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-[var(--border-warm)] pt-4 text-center">
            <Link
              href="/"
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
