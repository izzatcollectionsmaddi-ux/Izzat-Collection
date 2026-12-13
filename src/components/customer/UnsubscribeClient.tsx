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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader />

      <main className="mx-auto flex max-w-[1100px] items-center justify-center px-5 py-16">
        <div className="editorial-card w-full max-w-[440px] p-8 text-center">
          {status === "loading" && (
            <div className="space-y-3 py-4">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--accent)]" />
              <p className="text-base text-[var(--muted)]">{t.loading}</p>
            </div>
          )}

          {status === "invalid" && (
            <div className="space-y-4">
              <h1 className="font-editorial-display text-2xl font-medium">
                Link not valid
              </h1>
              <p className="text-base text-[var(--muted)]">
                This link is missing or expired. You can also turn alerts off
                from your card Settings.
              </p>
              <Link
                href="/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--accent)] px-7 text-sm font-semibold text-[var(--accent-fg)]"
              >
                {t.backHome}
              </Link>
            </div>
          )}

          {status === "unsubscribed" && (
            <div className="space-y-5">
              <BellOff className="mx-auto h-10 w-10 text-[var(--muted)]" />
              <h1 className="font-editorial-display text-2xl font-medium">
                {t.unsubscribedTitle}
              </h1>
              <p className="text-base text-[var(--muted)]">
                {t.unsubscribedDesc}
              </p>
              <div className="flex flex-col gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("all")}
                  className="min-h-[48px] rounded-full border border-[var(--border)] px-5 text-sm font-semibold text-[var(--text)] hover:border-[var(--border-strong)] disabled:opacity-60"
                >
                  {t.unsubscribeAllButton}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("resubscribe")}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.resubscribeButton}</span>
                </button>
              </div>
            </div>
          )}

          {status === "resubscribed" && (
            <div className="space-y-5">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--accent)]" />
              <h1 className="font-editorial-display text-2xl font-medium">
                {t.resubscribedMessage}
              </h1>
              <Link
                href="/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)]"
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
