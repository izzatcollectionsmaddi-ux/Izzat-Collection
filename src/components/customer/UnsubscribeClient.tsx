"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellOff, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function UnsubscribeClient({ token }: { token: string }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<
    "loading" | "unsubscribed" | "resubscribed" | "invalid"
  >(token && token.length >= 12 ? "loading" : "invalid");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token || token.length < 12) return;
    let cancelled = false;
    fetch("/api/customers/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, mode: "email" }),
    })
      .then((res) => {
        if (!cancelled) {
          setStatus(res.ok ? "unsubscribed" : "invalid");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleAction(mode: "all" | "resubscribe") {
    setBusy(true);
    try {
      const res = await fetch("/api/customers/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, mode }),
      });
      if (res.ok) {
        setStatus(mode === "resubscribe" ? "resubscribed" : "unsubscribed");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader />

      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-8 text-center shadow-sm">
          {status === "loading" && (
            <div className="space-y-3 py-4">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-orange-600" />
              <p className="text-base text-[var(--text-muted)]">{t.loading}</p>
            </div>
          )}

          {status === "invalid" && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                Link Not Valid
              </h1>
              <p className="text-base text-[var(--text-muted)]">
                This link is missing or expired. You can also turn alerts off
                from your card Settings.
              </p>
              <Link
                href="/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-orange-600 px-6 py-3 text-base font-bold text-white"
              >
                {t.backHome}
              </Link>
            </div>
          )}

          {status === "unsubscribed" && (
            <div className="space-y-4">
              <BellOff className="mx-auto h-12 w-12 text-stone-400" />
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                {t.unsubscribedTitle}
              </h1>
              <p className="text-base text-[var(--text-muted)]">
                {t.unsubscribedDesc}
              </p>
              <div className="flex flex-col gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("all")}
                  className="min-h-[48px] rounded-2xl border border-[var(--border-warm)] px-4 py-3 text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-soft)] disabled:opacity-60"
                >
                  {t.unsubscribeAllButton}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("resubscribe")}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.resubscribeButton}</span>
                </button>
              </div>
            </div>
          )}

          {status === "resubscribed" && (
            <div className="space-y-4">
              <CheckCircle2 className="mx-auto h-12 w-12 text-green-600 dark:text-green-400" />
              <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                {t.resubscribedMessage}
              </h1>
              <Link
                href="/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-orange-600 px-6 py-3 text-base font-bold text-white"
              >
                {t.backHome}
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
