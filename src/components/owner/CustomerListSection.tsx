"use client";

import { domAnimation, LazyMotion, m } from "framer-motion";
import { useState } from "react";
import {
  BellRing,
  Check,
  ChevronRight,
  Copy,
  Download,
  Gift,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { StampTrack } from "@/components/customer/StampTrack";
import { useMotionPreferences } from "@/components/ui/MotionContext";
import { CardRowSkeleton } from "@/components/ui/Skeletons";
import { formatText, useTranslation } from "@/i18n/context";
import { formatIstDateTime } from "@/lib/time";
import type { OwnerCustomerRow, Shop } from "@/types/database";

export type CustomerSortKey =
  | "last_visit"
  | "most_stamps"
  | "most_rewards"
  | "name_asc";

function MiniStampDots({
  count,
  total,
}: {
  count: number;
  total: number;
}) {
  const safeTotal = Math.max(1, Math.min(total, 10));
  return (
    <div
      className="flex items-center gap-1.5"
      aria-label={`${count} of ${total}`}
    >
      {Array.from({ length: safeTotal }).map((_, idx) => {
        const filled = idx < count;
        const isLast = idx === safeTotal - 1;
        return (
          <span
            key={idx}
            className="inline-block h-2.5 w-2.5 rounded-full transition-colors"
            style={{
              backgroundColor: filled
                ? isLast
                  ? "var(--gold)"
                  : "var(--accent)"
                : "transparent",
              border: filled
                ? `1px solid ${isLast ? "var(--gold)" : "var(--accent)"}`
                : "1px solid var(--border-strong)",
            }}
          />
        );
      })}
    </div>
  );
}

export function CustomerListSection({
  shop,
  customers,
  loading,
  stampsRequired,
  search,
  sort,
  onSearchChange,
  onSortChange,
  onResetCard,
  onNewCustomerClick,
  onCustomersChanged,
}: {
  shop: Shop;
  customers: OwnerCustomerRow[];
  loading?: boolean;
  stampsRequired: number;
  search: string;
  sort: CustomerSortKey;
  onSearchChange: (val: string) => void;
  onSortChange: (val: CustomerSortKey) => void;
  onResetCard: (cardId: string) => Promise<void>;
  onNewCustomerClick?: () => void;
  onCustomersChanged?: () => void;
}) {
  const { lang, t } = useTranslation();
  const { isLite } = useMotionPreferences();
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] =
    useState<OwnerCustomerRow | null>(null);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [sendingCardEmail, setSendingCardEmail] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [cardEmailStatus, setCardEmailStatus] = useState<string | null>(null);
  const [copiedCardLink, setCopiedCardLink] = useState(false);

  function openCustomerModal(customer: OwnerCustomerRow) {
    setSelectedCustomer(customer);
    setEditing(false);
    setEditName(customer.name);
    setEditEmail(customer.email);
    setEditPhone(customer.phone);
    setEditError(null);
    setConfirmDelete(false);
    setCardEmailStatus(null);
    setCopiedCardLink(false);
  }

  async function handleReset(cardId: string) {
    setResettingId(cardId);
    try {
      await onResetCard(cardId);
      setSelectedCustomer((prev) =>
        prev && prev.card_id === cardId
          ? {
              ...prev,
              stamp_count: 0,
              completed_count: prev.completed_count + 1,
            }
          : prev
      );
    } finally {
      setResettingId(null);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer) return;
    setEditBusy(true);
    setEditError(null);
    try {
      const res = await fetch(
        `/api/owner/customers/${encodeURIComponent(
          selectedCustomer.customer_id
        )}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editName,
            email: editEmail,
            phone: editPhone,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Could not update customer.");
        return;
      }
      setSelectedCustomer((prev) =>
        prev
          ? {
              ...prev,
              name: data.customer.name,
              email: data.customer.email,
              phone: data.customer.phone,
            }
          : null
      );
      setEditing(false);
      onCustomersChanged?.();
    } catch {
      setEditError("No internet connection. Please try again.");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!selectedCustomer) return;
    setDeleteBusy(true);
    setEditError(null);
    try {
      const res = await fetch(
        `/api/owner/customers/${encodeURIComponent(
          selectedCustomer.customer_id
        )}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setEditError(data.error || "Could not delete customer.");
        return;
      }
      setSelectedCustomer(null);
      onCustomersChanged?.();
    } catch {
      setEditError("No internet connection. Please try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  function getCardShareUrl(qrToken: string): string {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/c/${qrToken}`;
  }

  async function handleSendCardEmail() {
    if (!selectedCustomer) return;
    setSendingCardEmail(true);
    setCardEmailStatus(null);
    try {
      const res = await fetch(
        `/api/owner/customers/${encodeURIComponent(
          selectedCustomer.customer_id
        )}/send-card`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setCardEmailStatus(data.error || "Could not send email.");
      } else {
        setCardEmailStatus(t.cardEmailSent);
      }
    } catch {
      setCardEmailStatus("Network error while sending email.");
    } finally {
      setSendingCardEmail(false);
    }
  }

  async function handleSendTestPush() {
    if (!selectedCustomer) return;
    setTestingPush(true);
    setCardEmailStatus(null);
    try {
      const res = await fetch(
        `/api/owner/customers/${encodeURIComponent(
          selectedCustomer.customer_id
        )}/test-push`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCardEmailStatus(data.error || "Could not send phone alert.");
      } else {
        setCardEmailStatus("Test phone alert sent!");
      }
    } catch {
      setCardEmailStatus("Network error while sending phone alert.");
    } finally {
      setTestingPush(false);
    }
  }

  function handleShareWhatsApp() {
    if (!selectedCustomer) return;
    const digits = selectedCustomer.phone.replace(/\D/g, "");
    const cardUrl = getCardShareUrl(selectedCustomer.qr_token);
    const msg = `Hi ${selectedCustomer.name}! Here is your ${shop.name} loyalty card. Collect ${shop.stamps_required} stamps for a free ${shop.reward_text}.\n\nOpen your card: ${cardUrl}`;
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function handleCopyLink() {
    if (!selectedCustomer) return;
    try {
      await navigator.clipboard.writeText(
        getCardShareUrl(selectedCustomer.qr_token)
      );
      setCopiedCardLink(true);
      setTimeout(() => setCopiedCardLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  const csvUrl = `/api/owner/customers?format=csv&q=${encodeURIComponent(
    search
  )}&sort=${encodeURIComponent(sort)}`;

  return (
    <section className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="editorial-kicker">{t.tabCustomers}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={csvUrl}
            download
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Download className="h-4 w-4" />
            <span>{t.exportCsvButton}</span>
          </a>

          {onNewCustomerClick && (
            <button
              type="button"
              onClick={onNewCustomerClick}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.newCustomerCardButton}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search + Sort Bar */}
      <div className="editorial-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchCustomersPlaceholder}
            className="min-h-[48px] w-full rounded-full border border-[var(--border)] bg-[var(--bg)] py-2 pl-12 pr-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none focus:border-[var(--accent)]"
          />
        </div>

        <select
          aria-label={t.sortByLabel}
          value={sort}
          onChange={(e) => onSortChange(e.target.value as CustomerSortKey)}
          className="min-h-[48px] rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
        >
          <option value="last_visit">{t.sortLastVisit}</option>
          <option value="most_stamps">{t.sortMostStamps}</option>
          <option value="most_rewards">{t.sortMostRewards}</option>
          <option value="name_asc">{t.sortNameAsc}</option>
        </select>
      </div>

      {/* Customer Rows */}
      {loading && customers.length === 0 ? (
        <CardRowSkeleton count={4} />
      ) : customers.length === 0 ? (
        <div className="editorial-card border-dashed px-6 py-14 text-center">
          <Users className="mx-auto mb-3 h-9 w-9 text-[var(--muted)]" />
          <p className="font-editorial-display text-xl font-medium text-[var(--text)]">
            {t.noCustomersTitle}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[var(--muted)]">
            {t.noCustomersDesc}
          </p>
        </div>
      ) : (
        <LazyMotion features={domAnimation}>
          <div className="space-y-3">
            {customers.map((c, idx) => {
              const isFull = c.stamp_count >= stampsRequired;
              return (
                <m.div
                  key={c.card_id}
                  initial={isLite ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: isLite ? 0 : 0.25,
                    delay: isLite ? 0 : Math.min(idx * 0.035, 0.25),
                  }}
                  className="editorial-card p-5 transition-colors hover:border-[var(--border-strong)]"
                  style={
                    isFull
                      ? {
                          borderColor: "var(--gold)",
                        }
                      : undefined
                  }
                >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openCustomerModal(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openCustomerModal(c);
                      }
                    }}
                    className="flex flex-1 cursor-pointer items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="font-editorial-display truncate text-lg font-medium text-[var(--text)]">
                          {c.name}
                        </p>
                        {isFull && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold)] px-3 py-0.5 text-xs font-semibold text-[var(--gold-fg)]">
                            <Gift className="h-3.5 w-3.5" />
                            {t.readyToRedeem}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[var(--muted)]">{c.phone}</p>

                      <div className="flex items-center gap-3 pt-1">
                        <MiniStampDots
                          count={c.stamp_count}
                          total={stampsRequired}
                        />
                        <span className="font-mono text-xs text-[var(--muted)]">
                          {c.stamp_count}/{stampsRequired}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="h-5 w-5 shrink-0 text-[var(--muted)]" />
                  </div>

                  {isFull && (
                    <button
                      type="button"
                      disabled={resettingId === c.card_id}
                      onClick={() => handleReset(c.card_id)}
                      className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-5 text-sm font-semibold text-[var(--gold-fg)] transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {resettingId === c.card_id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                      <span>{t.resetButton}</span>
                    </button>
                  )}
                </div>
              </m.div>
            );
          })}
          </div>
        </LazyMotion>
      )}

      {/* Customer Detail / Edit / Delete / Share Modal */}
      {selectedCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="animate-editorial-in editorial-card max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-b-none p-6 sm:rounded-[20px] sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="editorial-kicker">{t.customerDetailsTitle}</p>
                <h3 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
                  {selectedCustomer.name}
                </h3>
                <p className="mt-0.5 text-sm text-[var(--muted)]">
                  {selectedCustomer.phone} · {selectedCustomer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label={t.close}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                    {t.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                    {t.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                    {t.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                {editError && (
                  <p className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
                    {editError}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={editBusy}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)]"
                  >
                    {editBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{t.save}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditError(null);
                    }}
                    className="min-h-[48px] flex-1 rounded-full border border-[var(--border)] px-5 text-sm font-semibold text-[var(--text)]"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            ) : confirmDelete ? (
              <div className="space-y-4 rounded-[20px] border border-red-500/40 bg-red-500/10 p-5">
                <p className="font-editorial-display text-lg font-medium text-[var(--text)]">
                  {t.confirmDeleteCustomerTitle}
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {formatText(t.confirmDeleteCustomerDesc, {
                    name: selectedCustomer.name,
                  })}
                </p>
                {editError && (
                  <p className="text-xs font-medium text-red-400">{editError}</p>
                )}
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={handleConfirmDelete}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {deleteBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{t.deleteCustomerButton}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[48px] flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)]"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
                  <StampTrack
                    stampCount={selectedCustomer.stamp_count}
                    stampsRequired={stampsRequired}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-[16px] border border-[var(--border)] p-3.5">
                    <p className="editorial-kicker">{t.freeGiftsLabel}</p>
                    <p className="font-editorial-display mt-1.5 text-2xl font-medium text-[var(--text)]">
                      {selectedCustomer.completed_count}
                    </p>
                  </div>
                  <div className="rounded-[16px] border border-[var(--border)] p-3.5">
                    <p className="editorial-kicker">{t.lastVisitLabel}</p>
                    <p className="mt-1.5 text-xs font-medium text-[var(--text)]">
                      {selectedCustomer.last_stamp_at
                        ? formatIstDateTime(
                            selectedCustomer.last_stamp_at,
                            lang
                          )
                        : t.neverVisited}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-xs">
                  <span className="text-[var(--muted)]">
                    Phone alerts:{" "}
                    <strong className="font-semibold text-[var(--text)]">
                      {selectedCustomer.push_enabled &&
                      selectedCustomer.has_push_subscription
                        ? "Active"
                        : "Off"}
                    </strong>
                  </span>
                  {selectedCustomer.push_enabled &&
                    selectedCustomer.has_push_subscription && (
                      <button
                        type="button"
                        disabled={testingPush}
                        onClick={handleSendTestPush}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)] disabled:opacity-60"
                      >
                        {testingPush ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <BellRing className="h-3 w-3 text-[var(--accent-text)]" />
                        )}
                        <span>{testingPush ? "Sending..." : "Test alert"}</span>
                      </button>
                    )}
                </div>

                {selectedCustomer.stamp_count >= stampsRequired && (
                  <button
                    type="button"
                    disabled={resettingId === selectedCustomer.card_id}
                    onClick={() => handleReset(selectedCustomer.card_id)}
                    className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-6 text-base font-semibold text-[var(--gold-fg)]"
                  >
                    {resettingId === selectedCustomer.card_id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCcw className="h-4 w-4" />
                    )}
                    <span>{t.resetButton}</span>
                  </button>
                )}

                {cardEmailStatus && (
                  <p className="mt-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-center text-xs font-medium text-[var(--text)]">
                    {cardEmailStatus}
                  </p>
                )}

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    disabled={sendingCardEmail}
                    onClick={handleSendCardEmail}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    {sendingCardEmail ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}
                    <span>{t.sendCardByEmailButton}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                    >
                      {copiedCardLink ? (
                        <Check className="h-4 w-4 text-[var(--accent)]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>{copiedCardLink ? t.copied : t.copyLink}</span>
                    </button>
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t.editCustomerButton}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border border-red-500/30 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.deleteCustomerButton}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
