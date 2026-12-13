"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Home,
  KeyRound,
  Loader2,
  LogOut,
  QrCode,
  ScanLine,
  Settings,
  Stamp,
  Store,
  Tag,
  UserPlus,
  Users,
} from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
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

export function OwnerDashboardClient({
  initialShop,
  ownerEmail,
}: {
  initialShop: Shop | null;
  ownerEmail: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();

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

  // Change password state inside Settings tab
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

  return (
    <div className="min-h-screen bg-[var(--bg-app)] pb-28">
      <AppHeader
        title={shop?.name || t.dashboardTitle}
        logoUrl={shop?.logo_url}
        homeHref="/owner/dashboard"
        rightSlot={
          <button
            type="button"
            onClick={handleSignOut}
            aria-label={t.signOut}
            className="inline-flex h-[42px] items-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-card)] px-3 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-soft)]"
          >
            <LogOut className="h-4 w-4 text-orange-600" />
            <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        }
      />

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        {!shop ? (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
              Signed in as {ownerEmail}. Fill in your shop details below to
              start creating customer cards!
            </div>
            <ShopSetupForm existingShop={null} onSaved={setShop} />
          </div>
        ) : (
          <>
            {activeTab === "home" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] shadow-md shadow-orange-950/5">
                  <div className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 p-5 text-white">
                    <div className="flex items-center gap-3.5">
                      {shop.logo_url ? (
                        <img
                          src={shop.logo_url}
                          alt={shop.name}
                          className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white/40 bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 bg-white/20">
                          <Store className="h-7 w-7" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h1 className="truncate text-xl font-extrabold">
                          {shop.name}
                        </h1>
                        <p className="mt-0.5 text-sm font-bold text-amber-200">
                          🎁 {shop.stamps_required} stamps → FREE{" "}
                          {shop.reward_text}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 p-5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setScannerOpen(true)}
                        className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-5 py-3.5 text-lg font-extrabold text-white shadow-lg shadow-orange-600/25 transition hover:from-orange-600 hover:to-red-700"
                      >
                        <ScanLine className="h-6 w-6" />
                        <span>{t.scanCustomerCta}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewCustomerOpen(true)}
                        className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-orange-500 bg-[var(--bg-soft)] px-5 py-3.5 text-base font-extrabold text-orange-700 transition hover:bg-orange-100 dark:text-orange-300"
                      >
                        <UserPlus className="h-5 w-5" />
                        <span>{t.newCustomerCardButton}</span>
                      </button>
                    </div>

                    {shop.allow_self_registration && (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={handleCopyRegistrationLink}
                          className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)] px-2 py-2 text-center text-xs font-extrabold text-[var(--text-main)]"
                        >
                          {copiedLink ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4 text-orange-600" />
                          )}
                          <span className="leading-tight">
                            {copiedLink ? t.copied : t.copyLink}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPosterOpen(true)}
                          className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)] px-2 py-2 text-center text-xs font-extrabold text-[var(--text-main)]"
                        >
                          <QrCode className="h-4 w-4 text-orange-600" />
                          <span className="leading-tight">{t.viewPoster}</span>
                        </button>

                        <Link
                          href={`/s/${shop.slug}`}
                          target="_blank"
                          className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)] px-2 py-2 text-center text-xs font-extrabold text-[var(--text-main)]"
                        >
                          <ExternalLink className="h-4 w-4 text-orange-600" />
                          <span className="leading-tight">
                            {t.openRegistrationPage}
                          </span>
                        </Link>
                      </div>
                    )}
                  </div>
                </section>

                {!hasLoadedOnce ? (
                  <StatsSkeleton />
                ) : (
                  <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
                    {[
                      {
                        label: t.statTotalCustomers,
                        value: stats.total_customers,
                        icon: Users,
                        bg: "bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-300",
                      },
                      {
                        label: t.statStampsToday,
                        value: stats.stamps_today,
                        icon: Stamp,
                        bg: "bg-green-100 text-green-600 dark:bg-green-950 dark:text-green-300",
                      },
                      {
                        label: t.statRewardsRedeemed,
                        value: stats.rewards_redeemed,
                        icon: Gift,
                        bg: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-300",
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-3.5 shadow-xs sm:p-5"
                      >
                        <div
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${card.bg}`}
                        >
                          <card.icon className="h-5 w-5" />
                        </div>
                        <p className="mt-2.5 text-2xl font-black text-[var(--text-main)] sm:text-3xl">
                          {card.value}
                        </p>
                        <p className="mt-0.5 text-xs font-bold leading-tight text-[var(--text-muted)] sm:text-sm">
                          {card.label}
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
              </div>
            )}

            {activeTab === "customers" && (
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
            )}

            {activeTab === "offers" && (
              <div className="space-y-5">
                <AnnouncementsSection shop={shop} />
                <WhatsAppShareSection
                  shop={shop}
                  onOpenSettings={() => setActiveTab("settings")}
                />
              </div>
            )}

            {activeTab === "settings" && (
              <div className="space-y-5">
                <ShopSetupForm existingShop={shop} onSaved={setShop} />

                {/* Account, Change Password & Logout */}
                <section className="space-y-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-5 w-5 text-orange-600" />
                      <div>
                        <h2 className="text-lg font-extrabold text-[var(--text-main)]">
                          {t.changePasswordTitle}
                        </h2>
                        <p className="text-xs font-semibold text-[var(--text-muted)]">
                          Signed in as {ownerEmail}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-extrabold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t.signOut}</span>
                    </button>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="change-pass"
                          className="mb-1 block text-xs font-bold text-[var(--text-main)]"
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
                          className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-3.5 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="change-pass-confirm"
                          className="mb-1 block text-xs font-bold text-[var(--text-main)]"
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
                          className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-3.5 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>

                    {passwordError && (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                        {passwordError}
                      </p>
                    )}

                    {passwordSaved && (
                      <div className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-xs font-bold text-green-800">
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                        <span>{t.passwordUpdated}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--bg-soft)] px-5 text-sm font-extrabold text-[var(--text-main)] ring-1 ring-[var(--border-warm)] hover:bg-orange-100/70 disabled:opacity-60"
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

            {/* Bottom Navigation Bar: Home | Customers | Scan (center) | Offers | Settings */}
            <nav
              aria-label="Shop Navigation"
              className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-warm)] bg-[var(--bg-card)]/95 backdrop-blur-md"
            >
              <div className="mx-auto grid max-w-2xl grid-cols-5 items-end gap-1 px-1.5 pb-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition ${
                    activeTab === "home"
                      ? "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <Home className="h-5 w-5" />
                  <span>{t.tabHome}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("customers")}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition ${
                    activeTab === "customers"
                      ? "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                      : "text-[var(--text-muted)]"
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
                    className="-mt-6 flex h-16 w-16 flex-col items-center justify-center rounded-full border-4 border-[var(--bg-app)] bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-xl shadow-orange-600/35 transition hover:from-orange-600 hover:to-red-700 active:scale-95"
                  >
                    <ScanLine className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-black leading-none">
                      {t.tabScan}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab("offers")}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition ${
                    activeTab === "offers"
                      ? "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <Tag className="h-5 w-5" />
                  <span>{t.tabOffers}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition ${
                    activeTab === "settings"
                      ? "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                      : "text-[var(--text-muted)]"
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
    </div>
  );
}
