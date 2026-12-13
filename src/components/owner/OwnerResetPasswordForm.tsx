"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function OwnerResetPasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const { t } = useTranslation();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/owner/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update password.");
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/owner/dashboard");
        router.refresh();
      }, 900);
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader homeHref="/owner/dashboard" />

      <main className="mx-auto flex max-w-[1100px] items-center justify-center px-5 py-12 sm:py-20">
        <div className="animate-editorial-in editorial-card w-full max-w-[440px] p-7 sm:p-10">
          <div className="mb-8 space-y-2">
            <p className="editorial-kicker">{t.heroGreeting}</p>
            <h1 className="font-editorial-display text-3xl font-medium text-[var(--text)]">
              {t.changePasswordTitle}
            </h1>
            {email && (
              <p className="text-sm text-[var(--muted)]">{email}</p>
            )}
          </div>

          {done ? (
            <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface-subtle)] p-6 text-center">
              <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-[var(--accent-text)]" />
              <p className="font-medium text-[var(--text)]">{t.passwordUpdated}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="reset-pass"
                  className="mb-2 block text-sm font-medium text-[var(--text)]"
                >
                  {t.newPasswordLabel}
                </label>
                <input
                  id="reset-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm"
                  className="mb-2 block text-sm font-medium text-[var(--text)]"
                >
                  {t.confirmPasswordLabel}
                </label>
                <input
                  id="reset-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {error && (
                <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.updatePasswordButton}</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
