"use client";

import { domAnimation, LazyMotion, m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Home,
  Loader2,
  LogOut,
  QrCode,
  ScanLine,
  Settings,
  Tag,
  UserPlus,
  Users,
} from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useMotionPreferences } from "@/components/ui/MotionContext";
import { RouteTransition } from "@/components/ui/RouteTransition";
import { StatsSkeleton } from "@/components/ui/Skeletons";
import { useTranslation } from "@/i18n/context";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  OwnerCustomerRow,
  OwnerDashboardStats,
  Shop,
} from "@/types/database";
import { AnnouncementsSection } from "./AnnouncementsSection";
import {
  CustomerListSection,
  type CustomerSortKey,
} from "./CustomerListSection";
import { NewCustomerModal } from "./NewCustomerModal";
import { QrScannerModal } from "./QrScannerModal";
import { ShopSetupForm } from "./ShopSetupForm";
import { ShopSharePosterModal } from "./ShopSharePosterModal";
import { WhatsAppShareSection } from "./WhatsAppShareSection";

type DashboardTab = "home" | "customers" | "offers" | "settings";

function AnimatedCounter({ value, isLite }: { value: number; isLite: boolean }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (isLite) {
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    if (from === value) return;

    let rafId = 0;
    const duration = 480;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = value;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, isLite]);

  return <>{isLite ? value : displayValue}</>;
}

export function OwnerDashboardClient({
  initialShop,
  ownerEmail,
}: {
  initialShop: Shop | null;
  ownerEmail: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { isLite } = useMotionPreferences();

  const [shop, setShop] = useState<Shop | null>(initialShop);
  const [activeTab, setActiveTab] = useState<DashboardTab>("home");
  const [customers, setCustomers] = useState<OwnerCustomerRow[]>([]);
  const [stats, setStats] = useState<OwnerDashboardStats>({
    total_customers: 0,
    stamps_today: 0,
    rewards_redeemed: 0,
    push_subscribers: 0,
    email_subscribers: 0,
    emails_sent_today: 0,
    daily_email_cap: initialShop?.daily_email_cap ?? 100,
  });
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<CustomerSortKey>("last_visit");
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const loadCustomers = useCallback(async () => {
    if (!shop) return;
    try {
      const res = await fetch(
        `/api/owner/customers?q=${encodeURIComponent(
          search
        )}&sort=${encodeURIComponent(sort)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers ?? []);
        if (data.stats) setStats(data.stats);
      }
    } finally {
      setHasLoadedOnce(true);
    }
  }, [search, shop, sort]);

  useEffect(() => {
    if (!shop) return;
    let cancelled = false;
    fetch(
      `/api/owner/customers?q=${encodeURIComponent(
        search
      )}&sort=${encodeURIComponent(sort)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setCustomers(data.customers ?? []);
          if (data.stats) setStats(data.stats);
          setHasLoadedOnce(true);
        }
      })
      .catch(() => {
        if (!cancelled) setHasLoadedOnce(true);
      });
    return () => {
      cancelled = true;
    };
  }, [search, shop, sort]);

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push("/owner/login");
    router.refresh();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    setPasswordBusy(true);
    try {
      const res = await fetch("/api/owner/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Could not update password.");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
    } catch {
      setPasswordError("No internet connection. Please try again.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleCopyRegistrationLink() {
    if (!shop) return;
    const url = `${window.location.origin}/s/${shop.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleResetCard(cardId: string) {
    const res = await fetch("/api/owner/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId }),
    });
    if (res.ok) {
      await loadCustomers();
    }
  }

  const desktopTabs: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof Home;
  }> = [
    { id: "home", label: t.tabHome, icon: Home },
    { id: "customers", label: t.tabCustomers, icon: Users },
    { id: "offers", label: t.tabOffers, icon: Tag },
    { id: "settings", label: t.tabOwnerSettings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-28 text-[var(--text)] md:pb-16">
      <AppHeader
        title={shop?.name || t.dashboardTitle}
        logoUrl={shop?.logo_url}
        homeHref="/owner/dashboard"
        rightSlot={
          <button
            type="button"
            onClick={handleSignOut}
            aria-label={t.signOut}
            className="inline-flex h-12 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
          >
            <LogOut className="h-4 w-4 text-[var(--muted)]" />
            <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        }
      />

      <RouteTransition>
        <main className="mx-auto max-w-[1100px] space-y-8 px-4 pt-6 sm:px-6 sm:pt-10">
        {!shop ? (
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="editorial-card p-5 text-sm text-[var(--muted)]">
              Signed in as <span className="font-medium text-[var(--text)]">{ownerEmail}</span>.
              Set up your shop details to begin issuing cards.
            </div>
            <ShopSetupForm existingShop={null} onSaved={setShop} />
          </div>
        ) : (
          <>
            {/* Desktop Horizontal Section Switcher */}
            <div className="no-print hidden items-center justify-between gap-4 border-b border-[var(--border)] pb-4 md:flex">
              <div className="flex items-center gap-2">
                {desktopTabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[var(--text)] text-[var(--bg)]"
                          : "border border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--text)]"
                      }`}
                    >
                      <tab.icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <ScanLine className="h-4 w-4" />
                <span>{t.scanCustomerCta}</span>
              </button>
            </div>

            {activeTab === "home" && (
              <LazyMotion features={domAnimation}>
                <m.div
                  initial={isLite ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28 }}
                  className="space-y-8"
                >
                {/* Editorial Shop Hero Card */}
                <section className="editorial-card p-6 sm:p-8">
                  <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                    <div className="space-y-3">
                      <p className="editorial-kicker">{t.heroGreeting}</p>
                      <h1 className="font-editorial-display text-3xl font-medium text-[var(--text)] sm:text-4xl">
                        {shop.name}
                      </h1>
                      <div className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-3.5 py-1 text-xs font-semibold text-[var(--gold-fg)]">
                        <Gift className="h-3.5 w-3.5" />
                        <span>
                          {shop.stamps_required} stamps → {shop.reward_text}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => setScannerOpen(true)}
                        className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] px-7 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        <ScanLine className="h-5 w-5" />
                        <span>{t.scanCustomerCta}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewCustomerOpen(true)}
                        className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                      >
                        <UserPlus className="h-4 w-4" />
                        <span>{t.newCustomerCardButton}</span>
                      </button>
                    </div>
                  </div>

                  {shop.allow_self_registration && (
                    <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[var(--border)] pt-5">
                      <button
                        type="button"
                        onClick={handleCopyRegistrationLink}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedLink ? t.copied : t.copyLink}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPosterOpen(true)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>{t.viewPoster}</span>
                      </button>

                      <Link
                        href={`/s/${shop.slug}`}
                        target="_blank"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t.openRegistrationPage}</span>
                      </Link>
                    </div>
                  )}
                </section>

                {/* Three Minimal Number Cards */}
                {!hasLoadedOnce ? (
                  <StatsSkeleton />
                ) : (
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {[
                      {
                        label: t.statTotalCustomers,
                        value: stats.total_customers,
                      },
                      {
                        label: t.statStampsToday,
                        value: stats.stamps_today,
                      },
                      {
                        label: t.statRewardsRedeemed,
                        value: stats.rewards_redeemed,
                        gold: true,
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="editorial-card flex flex-col justify-between p-6"
                      >
                        <p className="editorial-kicker">{card.label}</p>
                        <p
                          className="font-editorial-display mt-4 text-4xl font-normal tracking-tight tabular-nums sm:text-5xl"
                          style={
                            card.gold
                              ? { color: "var(--gold)" }
                              : { color: "var(--text)" }
                          }
                        >
                          <AnimatedCounter value={card.value} isLite={isLite} />
                        </p>
                      </div>
                    ))}
                  </section>
                )}

                <CustomerListSection
                  shop={shop}
                  customers={customers.slice(0, 5)}
                  loading={!hasLoadedOnce}
                  stampsRequired={shop.stamps_required}
                  search={search}
                  sort={sort}
                  onSearchChange={setSearch}
                  onSortChange={setSort}
                  onResetCard={handleResetCard}
                  onCustomersChanged={() => {
                    void loadCustomers();
                  }}
                />
                </m.div>
              </LazyMotion>
            )}

            {activeTab === "customers" && (
              <LazyMotion features={domAnimation}>
                <m.div
                  initial={isLite ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28 }}
                >
                  <CustomerListSection
                    shop={shop}
                    customers={customers}
                    loading={!hasLoadedOnce}
                    stampsRequired={shop.stamps_required}
                    search={search}
                    sort={sort}
                    onSearchChange={setSearch}
                    onSortChange={setSort}
                    onResetCard={handleResetCard}
                    onNewCustomerClick={() => setNewCustomerOpen(true)}
                    onCustomersChanged={() => {
                      void loadCustomers();
                    }}
                  />
                </m.div>
              </LazyMotion>
            )}

            {activeTab === "offers" && (
              <div className="animate-editorial-in space-y-6">
                <AnnouncementsSection shop={shop} />
                <WhatsAppShareSection
                  shop={shop}
                  onOpenSettings={() => setActiveTab("settings")}
                />
              </div>
            )}

            {activeTab === "settings" && (
              <div className="animate-editorial-in space-y-6">
                <ShopSetupForm existingShop={shop} onSaved={setShop} />

                <section className="editorial-card space-y-5 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="editorial-kicker">{ownerEmail}</p>
                      <h2 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
                        {t.changePasswordTitle}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-red-500/30 px-5 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t.signOut}</span>
                    </button>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="change-pass"
                          className="mb-1.5 block text-sm font-medium text-[var(--text)]"
                        >
                          {t.newPasswordLabel}
                        </label>
                        <input
                          id="change-pass"
                          type="password"
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 8 characters"
                          className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="change-pass-confirm"
                          className="mb-1.5 block text-sm font-medium text-[var(--text)]"
                        >
                          {t.confirmPasswordLabel}
                        </label>
                        <input
                          id="change-pass-confirm"
                          type="password"
                          required
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>

                    {passwordError && (
                      <p className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
                        {passwordError}
                      </p>
                    )}

                    {passwordSaved && (
                      <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-xs font-medium text-[var(--text)]">
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                        <span>{t.passwordUpdated}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
                    >
                      {passwordBusy && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      <span>{t.updatePasswordButton}</span>
                    </button>
                  </form>
                </section>
              </div>
            )}

            {/* Mobile Bottom Navigation Bar */}
            <nav
              aria-label="Shop Navigation"
              className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md md:hidden"
            >
              <div className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1 px-2 pb-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-colors ${
                    activeTab === "home"
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <Home className="h-5 w-5" />
                  <span>{t.tabHome}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("customers")}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-colors ${
                    activeTab === "customers"
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <Users className="h-5 w-5" />
                  <span>{t.tabCustomers}</span>
                </button>

                <div className="flex flex-col items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    aria-label={t.tabScan}
                    className="-mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-full border-4 border-[var(--bg)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_0_24px_rgba(255,178,85,0.35)] transition-transform active:scale-95"
                  >
                    <ScanLine className="h-5 w-5" />
                  </button>
                  <span className="mt-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    {t.tabScan}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab("offers")}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-colors ${
                    activeTab === "offers"
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <Tag className="h-5 w-5" />
                  <span>{t.tabOffers}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-colors ${
                    activeTab === "settings"
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <Settings className="h-5 w-5" />
                  <span>{t.tabOwnerSettings}</span>
                </button>
              </div>
            </nav>

            <NewCustomerModal
              open={newCustomerOpen}
              shop={shop}
              onClose={() => setNewCustomerOpen(false)}
              onCreated={() => {
                void loadCustomers();
              }}
            />

            <QrScannerModal
              open={scannerOpen}
              onClose={() => setScannerOpen(false)}
              onCardUpdated={() => {
                void loadCustomers();
              }}
            />

            <ShopSharePosterModal
              shop={shop}
              open={posterOpen}
              onClose={() => setPosterOpen(false)}
            />
          </>
        )}
      </main>
      </RouteTransition>
    </div>
  );
}
