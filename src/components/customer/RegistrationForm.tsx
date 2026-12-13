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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader
        title={shop.name}
        logoUrl={shop.logo_url}
        homeHref={`/s/${shop.slug}`}
      />

      <main className="mx-auto max-w-[540px] space-y-5 px-5 pb-16 pt-8">
        {existingToken && (
          <div className="editorial-card flex items-center justify-between gap-3 p-4">
            <p className="text-sm font-medium text-[var(--text)]">
              {t.welcomeBackBanner}
            </p>
            <Link
              href={`/c/${existingToken}`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{t.openSavedCard}</span>
            </Link>
          </div>
        )}

        <div className="animate-editorial-in editorial-card p-6 sm:p-8">
          <div className="flex items-center gap-4 border-b border-[var(--border)] pb-5">
            {shop.logo_url ? (
              <img
                src={shop.logo_url}
                alt={shop.name}
                className="h-14 w-14 shrink-0 rounded-full border border-[var(--border)] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]">
                <Store className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <p className="editorial-kicker">{t.joinLoyaltyTitle}</p>
              <h1 className="font-editorial-display truncate text-2xl font-medium text-[var(--text)]">
                {shop.name}
              </h1>
            </div>
          </div>

          <div className="my-5 inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-4 py-1.5 text-xs font-semibold text-[var(--gold-fg)]">
            <Gift className="h-3.5 w-3.5" />
            <span>
              {formatText(t.rewardVisualLine, {
                stamps: shop.stamps_required,
                reward: shop.reward_text,
              })}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1.5 block text-sm font-medium text-[var(--text)]"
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
                className="min-h-[50px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1.5 block text-sm font-medium text-[var(--text)]"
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
                className="min-h-[50px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
              <p className="mt-1 text-xs text-[var(--muted)]">{t.phoneHint}</p>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-sm font-medium text-[var(--text)]"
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
                className="min-h-[50px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text)]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[#D9663B]"
              />
              <span>{t.consentLabel}</span>
            </label>

            {error && (
              <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-500">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p>{duplicateEmail ? t.duplicateEmailMessage : error}</p>
                    {duplicateEmail && !recoverySent && (
                      <button
                        type="button"
                        onClick={handleSendMagicLink}
                        disabled={sendingRecovery}
                        className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>
                          {sendingRecovery ? t.loading : t.sendMagicLinkBtn}
                        </span>
                      </button>
                    )}
                    {recoverySent && (
                      <p className="mt-2 font-medium text-[var(--text)]">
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
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.registering}</span>
                </>
              ) : (
                <>
                  <span>{t.registerButton}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
