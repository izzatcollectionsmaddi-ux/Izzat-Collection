"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Check,
  Copy,
  Gift,
  RefreshCw,
  Settings,
  Sparkles,
  Store,
  Tag,
  Ticket,
  WifiOff,
} from "lucide-react";
import QRCode from "qrcode";
import { AppHeader } from "@/components/ui/AppHeader";
import { formatText, useTranslation } from "@/i18n/context";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";
import { formatIstDateTime } from "@/lib/time";
import type { CustomerCardView } from "@/types/database";
import { CardSettings } from "./CardSettings";
import {
  InstallAndPushPrompt,
  useWebPushSubscriber,
} from "./InstallAndPushPrompt";
import { StampTrack } from "./StampTrack";

export interface PublicOfferItem {
  id: string;
  title: string;
  message: string;
  created_at: string;
}

type CardTab = "card" | "offers" | "settings";

interface LoyaltyCardViewProps {
  initialCardView: CustomerCardView | null;
  initialAnnouncements?: PublicOfferItem[];
  token: string;
  vapidPublicKey?: string | null;
}

export function LoyaltyCardView({
  initialCardView,
  initialAnnouncements = [],
  token,
  vapidPublicKey = null,
}: LoyaltyCardViewProps) {
  const [liveCardView, setLiveCardView] = useState<CustomerCardView | null>(
    initialCardView
  );
  const offlineRaw = useLocalStorageValue(`shopcard_offline_${token}`, null);
  const cachedCardView = useMemo(() => {
    if (!offlineRaw) return null;
    try {
      return JSON.parse(offlineRaw) as CustomerCardView;
    } catch {
      return null;
    }
  }, [offlineRaw]);
  const cardView = liveCardView ?? cachedCardView;

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!liveCardView) return;
    try {
      setLocalStorageItem(
        `shopcard_offline_${token}`,
        JSON.stringify(liveCardView)
      );
      const raw = localStorage.getItem("shopcard_saved_cards");
      const existing: Array<{
        qrToken: string;
        shopSlug: string;
        shopName: string;
      }> = raw ? JSON.parse(raw) : [];
      const updated = [
        {
          qrToken: liveCardView.card.qr_token,
          shopSlug: liveCardView.shop.slug,
          shopName: liveCardView.shop.name,
        },
        ...existing.filter((item) => item.shopSlug !== liveCardView.shop.slug),
      ].slice(0, 10);
      setLocalStorageItem("shopcard_saved_cards", JSON.stringify(updated));
    } catch {
      // Ignore storage access errors
    }
  }, [liveCardView, token]);

  useEffect(() => {
    const updateStatus = () => setIsOffline(!navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  useEffect(() => {
    if (!cardView) return;
    const qrPayload =
      typeof window !== "undefined"
        ? `${window.location.origin}/c/${cardView.card.qr_token}`
        : cardView.card.qr_token;

    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#1c1917", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [cardView]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/customers/card/${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const fresh = (await res.json()) as CustomerCardView;
        setLiveCardView(fresh);
        setIsOffline(false);
      }
    } catch {
      setIsOffline(true);
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  async function handleCopyToken() {
    if (!cardView) return;
    try {
      await navigator.clipboard.writeText(cardView.card.qr_token);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  if (!cardView) {
    return (
      <div className="min-h-screen bg-[var(--bg-app)]">
        <AppHeader />
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-8 shadow-sm">
            <Ticket className="mx-auto mb-3 h-12 w-12 text-orange-500" />
            <h1 className="text-xl font-extrabold text-[var(--text-main)]">
              Card Not Found
            </h1>
            <p className="mt-2 text-base text-[var(--text-muted)]">
              This card link may be old or incorrect. Find your card using your
              email.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <LoyaltyCardInner
      cardView={cardView}
      offers={initialAnnouncements}
      setLiveCardView={setLiveCardView}
      vapidPublicKey={vapidPublicKey}
      qrDataUrl={qrDataUrl}
      isOffline={isOffline}
      refreshing={refreshing}
      copiedCode={copiedCode}
      onRefresh={handleRefresh}
      onCopyToken={handleCopyToken}
    />
  );
}

function LoyaltyCardInner({
  cardView,
  offers,
  setLiveCardView,
  vapidPublicKey,
  qrDataUrl,
  isOffline,
  refreshing,
  copiedCode,
  onRefresh,
  onCopyToken,
}: {
  cardView: CustomerCardView;
  offers: PublicOfferItem[];
  setLiveCardView: (next: CustomerCardView) => void;
  vapidPublicKey: string | null;
  qrDataUrl: string | null;
  isOffline: boolean;
  refreshing: boolean;
  copiedCode: boolean;
  onRefresh: () => void;
  onCopyToken: () => void;
}) {
  const { lang, t } = useTranslation();
  const [activeTab, setActiveTab] = useState<CardTab>("card");
  const { card, customer, shop } = cardView;

  const stampsRequired = shop.stamps_required || 5;
  const remaining = Math.max(0, stampsRequired - card.stamp_count);
  const isUnlocked = card.stamp_count >= stampsRequired;
  const progressPercent = Math.min(
    100,
    Math.round((card.stamp_count / Math.max(1, stampsRequired)) * 100)
  );

  const { enablePush, enabling, pushError } = useWebPushSubscriber({
    cardView,
    vapidPublicKey,
    onUpdated: setLiveCardView,
  });

  return (
    <div className="min-h-screen bg-[var(--bg-app)] pb-24">
      <AppHeader
        title={shop.name}
        logoUrl={shop.logo_url}
        homeHref={`/c/${card.qr_token}`}
      />

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {isOffline && (
          <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {activeTab === "card" && (
          <>
            <InstallAndPushPrompt
              cardView={cardView}
              enablePush={enablePush}
              enablingPush={enabling}
              pushError={pushError}
            />

            {/* Store Coupon / Ticket Card */}
            <section className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] shadow-xl shadow-orange-950/10">
              {/* Top Coupon Header */}
              <div className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 px-5 py-5 text-white">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    {shop.logo_url ? (
                      <img
                        src={shop.logo_url}
                        alt={shop.name}
                        className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white/40 bg-white object-cover shadow-md"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 bg-white/20">
                        <Store className="h-7 w-7" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                        {t.loyaltyCardLabel}
                      </p>
                      <h1 className="truncate text-xl font-extrabold">
                        {shop.name}
                      </h1>
                    </div>
                  </div>

                  <div className="shrink-0 rounded-2xl bg-amber-400 px-3.5 py-2 text-center text-stone-950 shadow-sm">
                    <p className="text-base font-black leading-none">
                      {card.stamp_count}/{stampsRequired}
                    </p>
                  </div>
                </div>

                <p className="mt-3 rounded-2xl bg-black/15 px-3.5 py-2 text-sm font-bold text-white">
                  🎁{" "}
                  {formatText(t.cardHeadlineRule, {
                    stamps: stampsRequired,
                    reward: shop.reward_text,
                  })}
                </p>

                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-orange-100">
                  <span>{customer.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                    <Award className="h-3.5 w-3.5 text-amber-300" />
                    {t.totalRewardsEarned}: {card.completed_count}
                  </span>
                </div>
              </div>

              {/* Stamp Row */}
              <div className="space-y-5 p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                      {t.stampsProgressLabel}
                    </p>
                    <button
                      type="button"
                      onClick={onRefresh}
                      disabled={refreshing}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-bold text-orange-600 hover:bg-orange-100 disabled:opacity-60 dark:text-orange-400"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                      />
                      <span>{t.refreshCard}</span>
                    </button>
                  </div>
                  <StampTrack
                    stampCount={card.stamp_count}
                    stampsRequired={stampsRequired}
                  />
                </div>

                {isUnlocked ? (
                  <div className="relative overflow-hidden rounded-3xl border-2 border-amber-400 bg-gradient-to-br from-amber-100 via-yellow-50 to-orange-100 p-5 text-center shadow-md dark:border-amber-500 dark:from-amber-950/70 dark:via-orange-950/60 dark:to-rose-950/50">
                    {/* Confetti-style celebration dots */}
                    <span className="absolute left-4 top-3 h-2.5 w-2.5 rounded-full bg-orange-500" />
                    <span className="absolute right-6 top-4 h-3 w-3 rotate-45 rounded-xs bg-pink-500" />
                    <span className="absolute bottom-4 left-8 h-2.5 w-2.5 rounded-full bg-green-500" />
                    <span className="absolute bottom-3 right-8 h-3 w-3 rounded-full bg-amber-500" />

                    <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
                      <Sparkles className="h-7 w-7" />
                    </div>
                    <p className="text-lg font-extrabold text-stone-900 dark:text-amber-100">
                      🎉{" "}
                      {formatText(t.rewardUnlockedTitle, {
                        reward: shop.reward_text,
                      })}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-stone-700 dark:text-amber-200/90">
                      {t.rewardUnlockedSubtitle}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 rounded-2xl bg-[var(--bg-soft)] p-4">
                    <p className="text-center text-base font-extrabold text-[var(--text-main)]">
                      {remaining === 1
                        ? formatText(t.purchasesLeftSingular, {
                            reward: shop.reward_text,
                          })
                        : formatText(t.purchasesLeftPlural, {
                            count: remaining,
                            reward: shop.reward_text,
                          })}
                    </p>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-green-500 transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Coupon Tear Divider */}
              <div className="ticket-divider" />

              {/* Crisp White QR Ticket Box */}
              <div className="flex flex-col items-center p-5">
                <div className="w-full rounded-3xl border-2 border-stone-200 bg-white p-5 text-center text-stone-900 shadow-xs">
                  <p className="mb-3 text-base font-extrabold text-stone-900">
                    {t.showQrInstruction}
                  </p>

                  <div className="inline-block rounded-2xl border border-stone-200 bg-white p-2">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Customer Loyalty QR Code"
                        className="h-52 w-52"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center text-sm text-stone-400">
                        {t.loading}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onCopyToken}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 font-mono text-xs font-semibold text-stone-600 hover:bg-stone-200"
                  >
                    <span>
                      {t.qrTokenLabel}: {card.qr_token.slice(0, 12)}…
                    </span>
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <p className="mt-3 text-center text-xs font-medium text-[var(--text-muted)]">
                  {t.cardUpdatedOfflineNotice}
                </p>
              </div>
            </section>
          </>
        )}

        {activeTab === "offers" && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <Tag className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              <h2 className="text-lg font-extrabold text-[var(--text-main)]">
                {t.tabOffers} — {shop.name}
              </h2>
            </div>

            {offers.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-8 text-center shadow-sm">
                <Gift className="mx-auto mb-3 h-12 w-12 text-amber-500" />
                <p className="text-base font-extrabold text-[var(--text-main)]">
                  {t.noCustomerOffersTitle}
                </p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {t.noCustomerOffersDesc}
                </p>
              </div>
            ) : (
              offers.map((offer, idx) => (
                <article
                  key={offer.id}
                  className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] shadow-sm"
                >
                  <div
                    className={`flex items-center justify-between px-4 py-3 text-white ${
                      idx % 2 === 0
                        ? "bg-gradient-to-r from-orange-500 to-amber-500"
                        : "bg-gradient-to-r from-rose-500 to-orange-500"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-extrabold">
                      <Sparkles className="h-4 w-4" />
                      {offer.title}
                    </span>
                    <span className="text-[11px] font-bold opacity-90">
                      {formatIstDateTime(offer.created_at, lang)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line p-4 text-base leading-relaxed text-[var(--text-main)]">
                    {offer.message}
                  </p>
                </article>
              ))
            )}
          </section>
        )}

        {activeTab === "settings" && (
          <CardSettings
            cardView={cardView}
            onUpdated={setLiveCardView}
            onEnablePushRequested={enablePush}
          />
        )}
      </main>

      {/* Bottom Navigation Bar (3 Tabs: Card, Offers, Settings) */}
      <nav
        aria-label="Card Navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-warm)] bg-[var(--bg-card)]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-2 py-1.5">
          {(
            [
              { id: "card", label: t.tabCard, icon: Ticket, badge: 0 },
              {
                id: "offers",
                label: t.tabOffers,
                icon: Tag,
                badge: offers.length,
              },
              {
                id: "settings",
                label: t.tabSettings,
                icon: Settings,
                badge: 0,
              },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-extrabold transition ${
                  active
                    ? "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)]/60"
                }`}
              >
                <div className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
