"use client";

import { useState } from "react";
import {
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
            className={`inline-block h-3 w-3 rounded-full border ${
              filled
                ? isLast
                  ? "border-amber-500 bg-amber-400"
                  : "border-green-600 bg-green-500"
                : "border-stone-300 bg-transparent dark:border-stone-600"
            }`}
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
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] =
    useState<OwnerCustomerRow | null>(null);

  // Edit / Delete / Share states inside Customer Detail modal
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [sendingCardEmail, setSendingCardEmail] = useState(false);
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

  function handleShareWhatsApp() {
    if (!selectedCustomer) return;
    const digits = selectedCustomer.phone.replace(/\D/g, "");
    const cardUrl = getCardShareUrl(selectedCustomer.qr_token);
    const msg = `Hi ${selectedCustomer.name}! Here is your ${shop.name} loyalty card. Collect ${shop.stamps_required} stamps for a FREE ${shop.reward_text}!\n\nOpen your card: ${cardUrl}`;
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
    <section className="space-y-4">
      {onNewCustomerClick && (
        <button
          type="button"
          onClick={onNewCustomerClick}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-orange-600/20 transition hover:from-orange-600 hover:to-red-700"
        >
          <UserPlus className="h-5 w-5" />
          <span>{t.newCustomerCardButton}</span>
        </button>
      )}

      {/* Search + Sort + Download Bar */}
      <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-4 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchCustomersPlaceholder}
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-app)] py-2.5 pl-12 pr-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label={t.sortByLabel}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as CustomerSortKey)}
            className="min-h-[44px] rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)] px-3.5 text-sm font-bold text-[var(--text-main)] outline-none focus:border-orange-500"
          >
            <option value="last_visit">{t.sortLastVisit}</option>
            <option value="most_stamps">{t.sortMostStamps}</option>
            <option value="most_rewards">{t.sortMostRewards}</option>
            <option value="name_asc">{t.sortNameAsc}</option>
          </select>

          <a
            href={csvUrl}
            download
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-main)] transition hover:bg-[var(--bg-soft)]"
          >
            <Download className="h-4 w-4 text-orange-600" />
            <span>{t.exportCsvButton}</span>
          </a>
        </div>
      </div>

      {loading && customers.length === 0 ? (
        <CardRowSkeleton count={4} />
      ) : customers.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[var(--border-warm)] bg-[var(--bg-card)] px-6 py-12 text-center">
          <Users className="mx-auto mb-3 h-12 w-12 text-orange-400" />
          <p className="text-lg font-extrabold text-[var(--text-main)]">
            {t.noCustomersTitle}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--text-muted)]">
            {t.noCustomersDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {customers.map((c) => {
            const isFull = c.stamp_count >= stampsRequired;
            return (
              <div
                key={c.card_id}
                className={`rounded-3xl border-2 bg-[var(--bg-card)] p-4 shadow-xs transition ${
                  isFull
                    ? "border-amber-400 bg-gradient-to-r from-amber-50/60 to-white dark:border-amber-600 dark:from-amber-950/30 dark:to-stone-900"
                    : "border-[var(--border-warm)]"
                }`}
              >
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
                  className="flex cursor-pointer items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-base font-extrabold text-[var(--text-main)]">
                        {c.name}
                      </p>
                      {isFull && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950">
                          <Gift className="h-3.5 w-3.5" />
                          {t.readyToRedeem}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-medium text-[var(--text-muted)]">
                      {c.phone}
                    </p>

                    <div className="flex items-center gap-2.5 pt-0.5">
                      <MiniStampDots
                        count={c.stamp_count}
                        total={stampsRequired}
                      />
                      <span className="text-xs font-extrabold text-[var(--text-muted)]">
                        {c.stamp_count}/{stampsRequired}
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
                </div>

                {isFull && (
                  <button
                    type="button"
                    disabled={resettingId === c.card_id}
                    onClick={() => handleReset(c.card_id)}
                    className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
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
            );
          })}
        </div>
      )}

      {/* Customer Detail / Edit / Delete / Share Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-2xl sm:rounded-3xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                  {t.customerDetailsTitle}
                </p>
                <h3 className="text-xl font-extrabold text-[var(--text-main)]">
                  {selectedCustomer.name}
                </h3>
                <p className="text-sm text-[var(--text-muted)]">
                  {selectedCustomer.phone} • {selectedCustomer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label={t.close}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-soft)] text-[var(--text-main)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-main)]">
                    {t.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-3.5 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-main)]">
                    {t.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-3.5 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-main)]">
                    {t.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-3.5 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
                  />
                </div>

                {editError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                    {editError}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={editBusy}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-orange-600 px-4 text-sm font-extrabold text-white"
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
                    className="min-h-[48px] flex-1 rounded-2xl border border-[var(--border-warm)] px-4 text-sm font-bold text-[var(--text-main)]"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            ) : confirmDelete ? (
              <div className="space-y-4 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
                <p className="text-base font-extrabold text-red-900 dark:text-red-200">
                  {t.confirmDeleteCustomerTitle}
                </p>
                <p className="text-sm text-red-800 dark:text-red-300">
                  {formatText(t.confirmDeleteCustomerDesc, {
                    name: selectedCustomer.name,
                  })}
                </p>
                {editError && (
                  <p className="text-xs font-bold text-red-700">{editError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={handleConfirmDelete}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-red-600 px-4 text-sm font-extrabold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {deleteBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{t.deleteCustomerButton}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[48px] flex-1 rounded-2xl border border-stone-300 bg-white px-4 text-sm font-bold text-stone-800"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-[var(--bg-soft)] p-4">
                  <StampTrack
                    stampCount={selectedCustomer.stamp_count}
                    stampsRequired={stampsRequired}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-2xl border border-[var(--border-warm)] p-3">
                    <p className="text-xs font-bold text-[var(--text-muted)]">
                      {t.freeGiftsLabel}
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-[var(--text-main)]">
                      {selectedCustomer.completed_count}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-warm)] p-3">
                    <p className="text-xs font-bold text-[var(--text-muted)]">
                      {t.lastVisitLabel}
                    </p>
                    <p className="mt-1 text-xs font-bold text-[var(--text-main)]">
                      {selectedCustomer.last_stamp_at
                        ? formatIstDateTime(
                            selectedCustomer.last_stamp_at,
                            lang
                          )
                        : t.neverVisited}
                    </p>
                  </div>
                </div>

                {selectedCustomer.stamp_count >= stampsRequired && (
                  <button
                    type="button"
                    disabled={resettingId === selectedCustomer.card_id}
                    onClick={() => handleReset(selectedCustomer.card_id)}
                    className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 text-base font-extrabold text-white shadow-md"
                  >
                    {resettingId === selectedCustomer.card_id ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-5 w-5" />
                    )}
                    <span>{t.resetButton}</span>
                  </button>
                )}

                {cardEmailStatus && (
                  <p className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-center text-xs font-bold text-green-800">
                    {cardEmailStatus}
                  </p>
                )}

                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={sendingCardEmail}
                      onClick={handleSendCardEmail}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-orange-600 px-3 text-xs font-extrabold text-white hover:bg-orange-700 disabled:opacity-60"
                    >
                      {sendingCardEmail ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mail className="h-4 w-4" />
                      )}
                      <span>{t.sendCardByEmailButton}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-green-600 px-3 text-xs font-extrabold text-white hover:bg-green-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{t.sendToWhatsappBtn}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)] px-4 text-xs font-extrabold text-[var(--text-main)]"
                  >
                    {copiedCardLink ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4 text-orange-600" />
                    )}
                    <span>
                      {copiedCardLink ? t.copied : t.copyCardLinkButton}
                    </span>
                  </button>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] text-xs font-extrabold text-[var(--text-main)] hover:bg-[var(--bg-soft)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t.editCustomerButton}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-red-200 text-xs font-extrabold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"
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
