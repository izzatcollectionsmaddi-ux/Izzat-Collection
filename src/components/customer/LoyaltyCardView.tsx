"use client";

import dynamic from "next/dynamic";
import {
  Check,
  Compass,
  Copy,
  Gift,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Tag,
  Ticket,
  WifiOff,
} from "lucide-react";
import QRCode from "qrcode";
import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useMotionPreferences } from "@/components/ui/MotionContext";
import { RouteTransition } from "@/components/ui/RouteTransition";
import { useTheme } from "@/components/ui/ThemeContext";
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

const LazyCard3DHero = dynamic(() => import("./Card3DHero"), {
  ssr: false,
});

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

class Card3DBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function subscribeOnlineStatus(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

type DeviceOrientationWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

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

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true
  );
  const [fetchOffline, setFetchOffline] = useState(false);
  const isOffline = !isOnline || fetchOffline;

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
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
      color: { dark: "#121016", light: "#FFFFFF" },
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
        setFetchOffline(false);
      }
    } catch {
      setFetchOffline(true);
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void fetch(`/api/customers/card/${encodeURIComponent(token)}`, {
          cache: "no-store",
        })
          .then((res) => (res.ok ? (res.json() as Promise<CustomerCardView>) : null))
          .then((fresh) => {
            if (fresh) {
              setLiveCardView(fresh);
              setFetchOffline(false);
            }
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
  const { theme, toggleTheme } = useTheme();
  const { isLite, webglSupported, reportSlowPerformance } = useMotionPreferences();
  const [activeTab, setActiveTab] = useState<CardTab>("card");
  const { card, customer, shop } = cardView;

  // Defer 3D stage mount until after interactive card + flat QR are usable
  const [mount3DHero, setMount3DHero] = useState(false);
  const [needsGyroPermission, setNeedsGyroPermission] = useState(() => {
    if (typeof window === "undefined") return false;
    const devOri = window.DeviceOrientationEvent as
      | DeviceOrientationWithPermission
      | undefined;
    return typeof devOri?.requestPermission === "function";
  });
  const [cssTilt, setCssTilt] = useState({ rx: 0, ry: 0 });
  const tiltRef = useRef({ x: 0, y: 0 });
  const plaqueRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isLite || !webglSupported || activeTab !== "card") return;
    let idleId: number | null = null;
    let timerId: number | null = null;

    const enable = () => setMount3DHero(true);
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(enable, { timeout: 600 });
    } else {
      timerId = window.setTimeout(enable, 320);
    }

    return () => {
      if (idleId !== null && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(idleId);
      }
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isLite, webglSupported, activeTab]);

  // Passive device orientation (Android Chrome & desktop/mobile sensors)
  useEffect(() => {
    if (isLite || needsGyroPermission || typeof window === "undefined") return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null && e.beta === null) return;
      const nx = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30));
      const ny = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30));
      tiltRef.current.x = nx;
      tiltRef.current.y = ny;
      setCssTilt({ rx: -ny * 4, ry: nx * 5 });
    };
    window.addEventListener("deviceorientation", handleOrientation, {
      passive: true,
    });
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, [isLite, needsGyroPermission]);

  async function handleEnableGyro() {
    if (typeof window === "undefined") return;
    const devOri = window.DeviceOrientationEvent as
      | DeviceOrientationWithPermission
      | undefined;
    if (typeof devOri?.requestPermission === "function") {
      try {
        const res = await devOri.requestPermission();
        if (res === "granted") {
          setNeedsGyroPermission(false);
        }
      } catch {
        setNeedsGyroPermission(false);
      }
    }
  }

  function handlePlaquePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (isLite) return;
    const rect = plaqueRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    tiltRef.current.x = Math.max(-1, Math.min(1, nx));
    tiltRef.current.y = Math.max(-1, Math.min(1, ny));
    setCssTilt({ rx: -ny * 4.5, ry: nx * 6 });
  }

  function handlePlaquePointerLeave() {
    tiltRef.current = { x: 0, y: 0 };
    setCssTilt({ rx: 0, ry: 0 });
  }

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
    ? formatText(t.cardCompleteHeadline, { reward: shop.reward_text })
    : remaining === 1
      ? formatText(t.purchasesLeftSingular, { reward: shop.reward_text })
      : formatText(t.purchasesLeftPlural, {
          count: remaining,
          reward: shop.reward_text,
        });

  const show3DCanvas = !isLite && webglSupported && mount3DHero;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-28 text-[var(--text)]">
      <AppHeader
        title={shop.name}
        logoUrl={shop.logo_url}
        homeHref={`/c/${card.qr_token}`}
      />

      <RouteTransition>
        <main className="mx-auto max-w-[600px] space-y-6 px-4 pt-6 sm:px-6 sm:pt-10">
          {isOffline && (
            <div className="flex items-center gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--text)]">
              <WifiOff className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              <span>{t.offlineBanner}</span>
            </div>
          )}

          {activeTab === "card" && (
            <div className="animate-editorial-in space-y-6">
              {/* Tilting Hero Loyalty Plaque (separated cleanly from flat QR ticket) */}
              <div
                ref={plaqueRef}
                onPointerMove={handlePlaquePointerMove}
                onPointerLeave={handlePlaquePointerLeave}
                style={
                  !isLite
                    ? {
                        transform: `perspective(1100px) rotateX(${cssTilt.rx}deg) rotateY(${cssTilt.ry}deg)`,
                        transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }
                    : undefined
                }
                className={`editorial-card relative overflow-hidden ${
                  isUnlocked
                    ? "border-[var(--gold)]/65 shadow-[0_0_48px_rgba(255,178,85,0.22)]"
                    : ""
                }`}
              >
                {/* Gold Shimmer wave when reward unlocked */}
                {isUnlocked && !isLite ? (
                  <div
                    aria-hidden="true"
                    className="animate-gold-shimmer pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-transparent via-[var(--gold)]/15 to-transparent"
                  />
                ) : null}

                <div className="relative z-10 space-y-5 p-6 sm:p-8">
                  {/* Card masthead with quick Sunlight Mode + Refresh */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <img
                        src={shop.logo_url || BRAND_EMBLEM_PATH}
                        alt={shop.name}
                        className="h-12 w-12 shrink-0 rounded-full border border-[var(--gold)]/35 object-cover"
                      />
                      <div className="min-w-0">
                        <p className="editorial-kicker text-[var(--gold-text)]">
                          {t.loyaltyCardLabel}
                        </p>
                        <p className="truncate text-base font-semibold text-[var(--text)]">
                          {shop.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Explicit sunlight-readable light mode option right on the card */}
                      <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label={
                          theme === "dark"
                            ? t.sunlightModeButton
                            : t.darkCinemaButton
                        }
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--gold)]/50"
                      >
                        {theme === "dark" ? (
                          <Sun className="h-3.5 w-3.5 text-[var(--gold)]" />
                        ) : (
                          <Moon className="h-3.5 w-3.5 text-[var(--text)]" />
                        )}
                        <span>
                          {theme === "dark"
                            ? t.sunlightModeButton
                            : t.darkCinemaButton}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing}
                        aria-label={t.refreshCard}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                        />
                        <span className="hidden sm:inline">{t.refreshCard}</span>
                      </button>
                    </div>
                  </div>

                  {/* Lazy-loaded 3D stage (mounts after idle; zero block on initial paint) */}
                  {show3DCanvas ? (
                    <div className="relative overflow-hidden rounded-[16px] border border-[var(--border)] bg-[#0E0C12]">
                      <Card3DBoundary>
                        <LazyCard3DHero
                          stampCount={card.stamp_count}
                          stampsRequired={stampsRequired}
                          isUnlocked={isUnlocked}
                          tiltRef={tiltRef}
                          onSlowPerformance={reportSlowPerformance}
                        />
                      </Card3DBoundary>
                      <div className="flex items-center justify-between border-t border-white/10 px-3 py-1.5 text-[11px] text-[#ABA49C]">
                        <span>{t.dragToTiltHint}</span>
                        {needsGyroPermission ? (
                          <button
                            type="button"
                            onClick={handleEnableGyro}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--gold)] hover:underline"
                          >
                            <Compass className="h-3 w-3" />
                            <span>{t.enableTiltButton}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-3 pt-1">
                    {isUnlocked && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1 text-xs font-semibold text-[var(--gold-fg)]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{shop.reward_text}</span>
                      </span>
                    )}

                    <h1 className="font-editorial-display text-3xl font-normal tracking-tight text-[var(--text)] sm:text-4xl">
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
              </div>

              {/* Strictly Flat, Undistorted High-Contrast QR Ticket Box */}
              <section
                aria-label={t.showQrInstruction}
                className="editorial-card p-6 sm:p-8"
              >
                <div className="rounded-[18px] border border-[#121016]/12 bg-white p-6 text-center text-[#121016] shadow-sm">
                  <p className="text-sm font-semibold text-[#121016]">
                    {t.showQrInstruction}
                  </p>

                  <div className="my-4 inline-block rounded-[14px] border border-[#121016]/10 bg-white p-2">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Customer loyalty QR code"
                        className="h-52 w-52"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center text-sm text-[#5A534C]">
                        {t.loading}
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={onCopyToken}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#121016]/15 bg-[#FAF7F2] px-4 font-mono text-xs font-semibold text-[#121016] hover:border-[#121016]/35"
                    >
                      <span>
                        {t.qrTokenLabel}: {card.qr_token.slice(0, 12)}…
                      </span>
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-[#8F4700]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#5A534C]" />
                      )}
                    </button>
                  </div>
                </div>

                <p className="mt-4 text-center text-xs text-[var(--muted)]">
                  {t.cardUpdatedOfflineNotice}
                </p>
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
                <h2 className="font-editorial-display mt-1 text-3xl font-normal text-[var(--text)]">
                  {t.tabOffers}
                </h2>
              </div>

              {offers.length === 0 ? (
                <div className="editorial-card px-6 py-12 text-center">
                  <Gift className="mx-auto mb-3 h-9 w-9 text-[var(--gold)]" />
                  <p className="font-editorial-display text-xl font-normal text-[var(--text)]">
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
                      <h3 className="font-editorial-display text-xl font-normal text-[var(--text)]">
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
      </RouteTransition>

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
