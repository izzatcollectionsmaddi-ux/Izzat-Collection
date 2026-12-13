"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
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
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader homeHref="/owner/dashboard" />

      <main className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-xl shadow-orange-950/5 sm:p-8">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600 text-white">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                Set New Password
              </h1>
              {email && (
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  {email}
                </p>
              )}
            </div>
          </div>

          {done ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center text-green-900">
              <CheckCircle2 className="mx-auto mb-2 h-9 w-9 text-green-600" />
              <p className="font-bold">{t.passwordUpdated}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-pass"
                  className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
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
                  className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm"
                  className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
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
                  className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                />
              </div>

              {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-900">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 text-base font-extrabold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-5 w-5 animate-spin" />}
                <span>{t.updatePasswordButton}</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
