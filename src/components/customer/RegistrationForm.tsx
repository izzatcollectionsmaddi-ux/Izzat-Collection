"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Gift,
  Loader2,
  Mail,
  QrCode,
  Store,
} from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { formatText, useTranslation } from "@/i18n/context";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";
import type { PublicShop } from "@/types/database";

interface SavedCardRef {
  qrToken: string;
  shopSlug: string;
  shopName: string;
}

export function RegistrationForm({ shop }: { shop: PublicShop }) {
  const router = useRouter();
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [sendingRecovery, setSendingRecovery] = useState(false);

  const savedCardsRaw = useLocalStorageValue("shopcard_saved_cards", null);
  const existingToken = useMemo(() => {
    if (!savedCardsRaw) return null;
    try {
      const list = JSON.parse(savedCardsRaw) as SavedCardRef[];
      return list.find((item) => item.shopSlug === shop.slug)?.qrToken ?? null;
    } catch {
      return null;
    }
  }, [savedCardsRaw, shop.slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDuplicateEmail(false);
    setRecoverySent(false);
    setSubmitting(true);

    try {
      const res = await fetch("/api/customers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSlug: shop.slug,
          name,
          email,
          phone,
          consent,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409 && data.errorCode === "ALREADY_REGISTERED") {
          setDuplicateEmail(true);
        }
        setError(data.error || "Could not create card. Please check details.");
        return;
      }

      try {
        const raw = localStorage.getItem("shopcard_saved_cards");
        const existing: SavedCardRef[] = raw ? JSON.parse(raw) : [];
        const updated = [
          { qrToken: data.qrToken, shopSlug: shop.slug, shopName: shop.name },
          ...existing.filter((item) => item.shopSlug !== shop.slug),
        ].slice(0, 10);
        setLocalStorageItem("shopcard_saved_cards", JSON.stringify(updated));
      } catch {
        // Ignore storage failures
      }

      router.push(`/c/${data.qrToken}`);
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendMagicLink() {
    setSendingRecovery(true);
    setError(null);
    try {
      const res = await fetch("/api/customers/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, shopSlug: shop.slug }),
      });
      if (res.ok) {
        setRecoverySent(true);
      } else {
        const data = await res.json();
        setError(data.error || "Could not send card link.");
      }
    } catch {
      setError("Network error while sending link.");
    } finally {
      setSendingRecovery(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader
        title={shop.name}
        logoUrl={shop.logo_url}
        homeHref={`/s/${shop.slug}`}
      />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-16 pt-5">
        {existingToken && (
          <div className="flex items-center justify-between gap-3 rounded-3xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
            <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
              {t.welcomeBackBanner}
            </p>
            <Link
              href={`/c/${existingToken}`}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700"
            >
              <QrCode className="h-4 w-4" />
              <span>{t.openSavedCard}</span>
            </Link>
          </div>
        )}

        <div className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] shadow-xl shadow-orange-950/5">
          <div className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 px-6 py-6 text-white">
            <div className="flex items-center gap-4">
              {shop.logo_url ? (
                <img
                  src={shop.logo_url}
                  alt={shop.name}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/40 bg-white object-cover shadow-md"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 bg-white/20">
                  <Store className="h-8 w-8 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-100">
                  {t.joinLoyaltyTitle}
                </p>
                <h1 className="truncate text-2xl font-extrabold">
                  {shop.name}
                </h1>
              </div>
            </div>
          </div>

          <div className="mx-5 mt-5 flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 p-4 text-amber-950 dark:border-amber-600/60 dark:from-amber-950/60 dark:to-orange-950/40 dark:text-amber-100">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-sm">
              <Gift className="h-6 w-6" />
            </div>
            <p className="text-base font-extrabold leading-snug">
              {formatText(t.rewardVisualLine, {
                stamps: shop.stamps_required,
                reward: shop.reward_text,
              })}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
              >
                {t.fullNameLabel}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.fullNamePlaceholder}
                className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 py-3 text-base text-[var(--text-main)] outline-none transition focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
              >
                {t.phoneLabel}
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.phonePlaceholder}
                className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 py-3 text-base text-[var(--text-main)] outline-none transition focus:border-orange-500"
              />
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                {t.phoneHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-base font-bold text-[var(--text-main)]"
              >
                {t.emailLabel}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 py-3 text-base text-[var(--text-main)] outline-none transition focus:border-orange-500"
              />
            </div>

            <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/70 px-4 py-3 text-sm font-medium text-[var(--text-main)]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="h-5 w-5 shrink-0 rounded accent-orange-600"
              />
              <span>{t.consentLabel}</span>
            </label>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p>{duplicateEmail ? t.duplicateEmailMessage : error}</p>
                    {duplicateEmail && !recoverySent && (
                      <button
                        type="button"
                        onClick={handleSendMagicLink}
                        disabled={sendingRecovery}
                        className="mt-3 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60"
                      >
                        <Mail className="h-4 w-4" />
                        <span>
                          {sendingRecovery ? t.loading : t.sendMagicLinkBtn}
                        </span>
                      </button>
                    )}
                    {recoverySent && (
                      <p className="mt-2 font-bold text-green-700 dark:text-green-300">
                        {t.magicLinkSent}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-4 text-lg font-extrabold text-white shadow-lg shadow-orange-600/25 transition hover:from-orange-600 hover:to-red-700 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>{t.registering}</span>
                </>
              ) : (
                <>
                  <span>{t.registerButton}</span>
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
