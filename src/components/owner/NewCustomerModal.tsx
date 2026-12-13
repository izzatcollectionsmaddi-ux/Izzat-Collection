"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  UserPlus,
  X,
} from "lucide-react";
import QRCode from "qrcode";
import { StampTrack } from "@/components/customer/StampTrack";
import { useTranslation } from "@/i18n/context";
import type { OwnerCustomerRow, Shop } from "@/types/database";

export function NewCustomerModal({
  open,
  shop,
  onClose,
  onCreated,
}: {
  open: boolean;
  shop: Shop;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createdCustomer, setCreatedCustomer] =
    useState<OwnerCustomerRow | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const cardUrl = createdCustomer
    ? `${
        typeof window !== "undefined" ? window.location.origin : ""
      }/c/${createdCustomer.qr_token}`
    : "";

  useEffect(() => {
    if (!createdCustomer || !cardUrl) return;
    let cancelled = false;
    QRCode.toDataURL(cardUrl, {
      width: 240,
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
  }, [cardUrl, createdCustomer]);

  function resetForm() {
    setName("");
    setEmail("");
    setPhone("");
    setError(null);
    setCreatedCustomer(null);
    setQrDataUrl(null);
    setEmailSent(false);
    setEmailError(null);
    setCopied(false);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/owner/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create customer card.");
        return;
      }
      setCreatedCustomer(data.customer as OwnerCustomerRow);
      onCreated();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendEmail() {
    if (!createdCustomer) return;
    setSendingEmail(true);
    setEmailError(null);
    try {
      const res = await fetch(
        `/api/owner/customers/${encodeURIComponent(
          createdCustomer.customer_id
        )}/send-card`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setEmailError(data.error || "Could not send email.");
        return;
      }
      setEmailSent(true);
    } catch {
      setEmailError("Network error while sending email.");
    } finally {
      setSendingEmail(false);
    }
  }

  function handleShareWhatsApp() {
    if (!createdCustomer) return;
    const digits = createdCustomer.phone.replace(/\D/g, "");
    const message = `Hi ${createdCustomer.name}! Here is your ${shop.name} loyalty card. Collect ${shop.stamps_required} stamps for a FREE ${shop.reward_text}!\n\nOpen your card: ${cardUrl}`;
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleCopyLink() {
    if (!cardUrl) return;
    try {
      await navigator.clipboard.writeText(cardUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserPlus className="h-5 w-5 text-orange-600" />
            <h2 className="text-lg font-extrabold text-[var(--text-main)]">
              {createdCustomer
                ? t.cardCreatedSuccessTitle
                : t.newCustomerModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-soft)] text-[var(--text-main)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!createdCustomer ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="new-cust-name"
                className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
              >
                {t.fullNameLabel}
              </label>
              <input
                id="new-cust-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.fullNamePlaceholder}
                className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="new-cust-email"
                className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
              >
                {t.emailLabel}
              </label>
              <input
                id="new-cust-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="new-cust-phone"
                className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
              >
                {t.phoneLabel}
              </label>
              <input
                id="new-cust-phone"
                type="tel"
                required
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.phonePlaceholder}
                className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
              />
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t.phoneHint}
              </p>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-5 text-base font-extrabold text-white shadow-md shadow-orange-600/20 hover:from-orange-600 hover:to-red-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>
                {submitting
                  ? t.creatingCustomerCard
                  : t.createCustomerCardSubmit}
              </span>
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="animate-pop-in rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                    {shop.name}
                  </p>
                  <h3 className="text-lg font-extrabold text-[var(--text-main)]">
                    {createdCustomer.name}
                  </h3>
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    {createdCustomer.phone} • {createdCustomer.email}
                  </p>
                </div>
                <span className="rounded-xl bg-amber-300 px-2.5 py-1 text-xs font-black text-stone-950">
                  0/{shop.stamps_required}
                </span>
              </div>

              <StampTrack
                stampCount={0}
                stampsRequired={shop.stamps_required}
              />

              <div className="mt-4 flex justify-center rounded-2xl bg-white p-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Customer QR"
                    className="h-44 w-44"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-stone-400">
                    {t.loading}
                  </div>
                )}
              </div>
            </div>

            {emailSent && (
              <div className="flex items-center gap-2 rounded-2xl border border-green-300 bg-green-50 px-4 py-3 text-sm font-bold text-green-900">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <span>{t.cardEmailSent}</span>
              </div>
            )}

            {emailError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-900">
                {emailError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={sendingEmail || emailSent}
                onClick={handleSendEmail}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 text-base font-extrabold text-white shadow-sm hover:bg-orange-700 disabled:opacity-60"
              >
                {sendingEmail ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                <span>
                  {sendingEmail
                    ? t.sendingCardEmail
                    : emailSent
                      ? t.cardEmailSent
                      : t.sendCardByEmailButton}
                </span>
              </button>

              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 text-base font-extrabold text-white shadow-sm hover:bg-green-700"
              >
                <MessageCircle className="h-5 w-5" />
                <span>{t.sendToWhatsappBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-extrabold text-[var(--text-main)] hover:bg-[var(--bg-soft)]"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4 text-orange-600" />
                )}
                <span>{copied ? t.copied : t.copyCardLinkButton}</span>
              </button>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[46px] flex-1 rounded-2xl bg-[var(--bg-soft)] px-4 text-sm font-extrabold text-[var(--text-main)]"
              >
                Add Another
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border-warm)] px-4 text-sm font-extrabold text-[var(--text-main)]"
              >
                {t.close}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
