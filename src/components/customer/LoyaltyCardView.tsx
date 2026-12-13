"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Gift,
  RefreshCw,
  Settings,
  Sparkles,
  Tag,
  Ticket,
  WifiOff,
} from "lucide-react";
import QRCode from "qrcode";
import { AppHeader } from "@/components/ui/AppHeader";
import { formatText, useTranslation } from "@/i18n/context";
import { BRAND_EMBLEM_PATH } from "@/lib/brand";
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
      color: { dark: "#1C1916", light: "#FFFFFF" },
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

  // Keep Home Screen / suspended browser tabs synced with live server card state
  useEffect(() => {
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void fetch(`/api/customers/card/${encodeURIComponent(token)}`, {
          cache: "no-store",
        })
          .then((res) => (res.ok ? (res.json() as Promise<CustomerCardView>) : null))
          .then((fresh) => {
            if (fresh) setLiveCardView(fresh);
          })
          .catch(() => {});
      }
    };
    window.addEventListener("focus", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return () => {
      window.removeEventListener("focus", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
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
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <AppHeader />
        <main className="mx-auto max-w-[1100px] px-5 py-16 text-center">
          <div className="editorial-card mx-auto max-w-md p-8">
            <Ticket className="mx-auto mb-3 h-10 w-10 text-[var(--muted)]" />
            <h1 className="font-editorial-display text-2xl font-medium text-[var(--text)]">
              Card not found
            </h1>
            <p className="mt-2 text-base text-[var(--muted)]">
              This card link may be expired or incorrect. Ask the shop to resend
              your link.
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

  const seenOffersKey = `shopcard_seen_offers_${shop.id}`;
  const seenOffersRaw = useLocalStorageValue(seenOffersKey, "[]");
  const seenOfferIds = useMemo(() => {
    if (!seenOffersRaw) return new Set<string>();
    try {
      const parsed = JSON.parse(seenOffersRaw);
      return Array.isArray(parsed) ? new Set<string>(parsed) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  }, [seenOffersRaw]);

  const unreadOffersCount = useMemo(
    () => offers.filter((offer) => !seenOfferIds.has(offer.id)).length,
    [offers, seenOfferIds]
  );

  const markOffersAsSeen = useCallback(() => {
    if (offers.length === 0) return;
    const merged = Array.from(
      new Set([...seenOfferIds, ...offers.map((offer) => offer.id)])
    ).slice(-50);
    setLocalStorageItem(seenOffersKey, JSON.stringify(merged));
  }, [offers, seenOfferIds, seenOffersKey]);

  const handleSelectTab = (tab: CardTab) => {
    setActiveTab(tab);
    if (tab === "offers") {
      markOffersAsSeen();
    }
  };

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

  const headlineMessage = isUnlocked
    ? t.rewardUnlockedTitle
    : remaining === 1
      ? formatText(t.purchasesLeftSingular, { reward: shop.reward_text })
      : formatText(t.purchasesLeftPlural, {
          count: remaining,
          reward: shop.reward_text,
        });

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-28 text-[var(--text)]">
      <AppHeader
        title={shop.name}
        logoUrl={shop.logo_url}
        homeHref={`/c/${card.qr_token}`}
      />

      <main className="mx-auto max-w-[600px] space-y-6 px-4 pt-6 sm:px-6 sm:pt-10">
        {isOffline && (
          <div className="flex items-center gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--text)]">
            <WifiOff className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {activeTab === "card" && (
          <div className="animate-editorial-in space-y-6">
            <section className="editorial-card overflow-hidden">
              <div className="space-y-5 p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <img
                      src={shop.logo_url || BRAND_EMBLEM_PATH}
                      alt={shop.name}
                      className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="editorial-kicker">{t.loyaltyCardLabel}</p>
                      <p className="truncate text-base font-semibold text-[var(--text)]">
                        {shop.name}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                    aria-label={t.refreshCard}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                    />
                    <span>{t.refreshCard}</span>
                  </button>
                </div>

                <div className="space-y-3 pt-1">
                  {isUnlocked && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1 text-xs font-semibold text-[var(--gold-fg)]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{shop.reward_text}</span>
                    </span>
                  )}

                  <h1 className="font-editorial-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-4xl">
                    {headlineMessage}
                  </h1>

                  {isUnlocked ? (
                    <p className="text-base text-[var(--muted)]">
                      {formatText(t.rewardUnlockedSubtitle, {
                        reward: shop.reward_text,
                      })}
                    </p>
                  ) : (
                    <p className="text-sm text-[var(--muted)]">
                      {customer.name} · {t.totalRewardsEarned}:{" "}
                      {card.completed_count}
                    </p>
                  )}
                </div>

                <div className="pt-2">
                  <StampTrack
                    stampCount={card.stamp_count}
                    stampsRequired={stampsRequired}
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                    <span className="editorial-kicker">
                      {t.stampsProgressLabel}
                    </span>
                    <span className="font-mono font-semibold text-[var(--text)]">
                      {card.stamp_count}/{stampsRequired}
                    </span>
                  </div>
                  <div className="h-[4px] w-full overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${progressPercent}%`,
                        backgroundColor: isUnlocked
                          ? "var(--gold)"
                          : "var(--accent)",
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="ticket-divider" />

              <div className="p-6 sm:p-8">
                <div className="rounded-[18px] border border-[#1C1916]/12 bg-white p-6 text-center text-[#1C1916]">
                  <p className="text-sm font-semibold text-[#1C1916]">
                    {t.showQrInstruction}
                  </p>

                  <div className="my-4 inline-block rounded-[14px] border border-[#1C1916]/10 bg-white p-2">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Customer loyalty QR code"
                        className="h-52 w-52"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center text-sm text-[#6F675E]">
                        {t.loading}
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={onCopyToken}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#1C1916]/12 bg-[#F7F3EC] px-4 font-mono text-xs font-medium text-[#1C1916] hover:border-[#1C1916]/30"
                    >
                      <span>
                        {t.qrTokenLabel}: {card.qr_token.slice(0, 12)}…
                      </span>
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-[#D9663B]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#6F675E]" />
                      )}
                    </button>
                  </div>
                </div>

                <p className="mt-4 text-center text-xs text-[var(--muted)]">
                  {t.cardUpdatedOfflineNotice}
                </p>
              </div>
            </section>

            <InstallAndPushPrompt
              cardView={cardView}
              enablePush={enablePush}
              enablingPush={enabling}
              pushError={pushError}
            />
          </div>
        )}

        {activeTab === "offers" && (
          <section className="animate-editorial-in space-y-4">
            <div>
              <p className="editorial-kicker">{shop.name}</p>
              <h2 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
                {t.tabOffers}
              </h2>
            </div>

            {offers.length === 0 ? (
              <div className="editorial-card px-6 py-12 text-center">
                <Gift className="mx-auto mb-3 h-9 w-9 text-[var(--gold)]" />
                <p className="font-editorial-display text-lg font-medium text-[var(--text)]">
                  {t.noCustomerOffersTitle}
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t.noCustomerOffersDesc}
                </p>
              </div>
            ) : (
              offers.map((offer) => (
                <article
                  key={offer.id}
                  className="editorial-card space-y-2 p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial-display text-lg font-medium text-[var(--text)]">
                      {offer.title}
                    </h3>
                    <span className="text-xs text-[var(--muted)]">
                      {formatIstDateTime(offer.created_at, lang)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-base leading-relaxed text-[var(--muted)]">
                    {offer.message}
                  </p>
                </article>
              ))
            )}
          </section>
        )}

        {activeTab === "settings" && (
          <div className="animate-editorial-in">
            <CardSettings
              cardView={cardView}
              onUpdated={setLiveCardView}
              onEnablePushRequested={enablePush}
              enablingPush={enabling}
              pushError={pushError}
            />
          </div>
        )}
      </main>

      <nav
        aria-label="Card Navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-[600px] grid-cols-3 gap-1 px-3 py-2">
          {(
            [
              { id: "card", label: t.tabCard, icon: Ticket, badge: 0 },
              {
                id: "offers",
                label: t.tabOffers,
                icon: Tag,
                badge: unreadOffersCount,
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
                onClick={() => handleSelectTab(item.id)}
                className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? "text-[var(--accent-text)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                <div className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-[var(--accent-fg)]">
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
