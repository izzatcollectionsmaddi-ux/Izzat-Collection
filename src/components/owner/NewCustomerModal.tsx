"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  X,
} from "lucide-react";
import QRCode from "qrcode";
import { StampTrack } from "@/components/customer/StampTrack";
import { formatText, useTranslation } from "@/i18n/context";
import type { OwnerCustomerRow, Shop } from "@/types/database";

type WizardStep = 1 | 2 | 3;

function isValidIndianPhoneInput(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits);
  }
  return false;
}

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

  const [step, setStep] = useState<WizardStep>(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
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
  }, [cardUrl, createdCustomer]);

  function resetForm() {
    setStep(1);
    setName("");
    setPhone("");
    setEmail("");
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

  function handleNextStep() {
    setError(null);
    if (step === 1) {
      if (name.trim().length < 2) {
        setError("Enter at least 2 characters for the customer's name.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!isValidIndianPhoneInput(phone)) {
        setError("Enter a valid 10-digit Indian mobile number (+91).");
        return;
      }
      setStep(3);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 3) {
      handleNextStep();
      return;
    }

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
        if (data.errorCode === "DUPLICATE_PHONE") {
          setStep(2);
        }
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
    const message = `Hi ${createdCustomer.name}! Here is your ${shop.name} loyalty card. Collect ${shop.stamps_required} stamps for a free ${shop.reward_text}.\n\nOpen your card: ${cardUrl}`;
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

  const progressWidth = `${Math.round((step / 3) * 100)}%`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-customer-dialog-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-editorial-in editorial-card max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-b-none p-6 sm:rounded-[20px] sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="editorial-kicker">
              {createdCustomer
                ? shop.name
                : formatText(t.stepProgressLabel, { step })}
            </p>
            <h2
              id="new-customer-dialog-title"
              className="font-editorial-display text-2xl font-medium text-[var(--text)]"
            >
              {createdCustomer
                ? t.cardCreatedSuccessTitle
                : step === 1
                  ? t.stepNameHeading
                  : step === 2
                    ? t.stepPhoneHeading
                    : t.stepEmailHeading}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!createdCustomer ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Minimal Progress Bar */}
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-[var(--border)]">
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: progressWidth,
                  backgroundColor: "var(--accent)",
                }}
              />
            </div>

            {step === 1 && (
              <div className="animate-editorial-in space-y-2">
                <label
                  htmlFor="new-cust-name"
                  className="block text-sm font-medium text-[var(--text)]"
                >
                  {t.fullNameLabel}
                </label>
                <input
                  id="new-cust-name"
                  type="text"
                  autoFocus
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.fullNamePlaceholder}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}

            {step === 2 && (
              <div className="animate-editorial-in space-y-2">
                <label
                  htmlFor="new-cust-phone"
                  className="block text-sm font-medium text-[var(--text)]"
                >
                  {t.phoneLabel}
                </label>
                <input
                  id="new-cust-phone"
                  type="tel"
                  autoFocus
                  required
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none focus:border-[var(--accent)]"
                />
                <p className="text-xs text-[var(--muted)]">{t.phoneHint}</p>
              </div>
            )}

            {step === 3 && (
              <div className="animate-editorial-in space-y-2">
                <label
                  htmlFor="new-cust-email"
                  className="block text-sm font-medium text-[var(--text)]"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="new-cust-email"
                  type="email"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none focus:border-[var(--accent)]"
                />
                <p className="text-xs text-[var(--muted)]">
                  {name} · {phone}
                </p>
              </div>
            )}

            {error && (
              <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                {error}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep((prev) => (prev === 3 ? 2 : 1));
                  }}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{t.backButton}</span>
                </button>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>{t.nextButton}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting
                      ? t.creatingCustomerCard
                      : t.createCustomerCardSubmit}
                  </span>
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="animate-editorial-in space-y-5">
            <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface-subtle)] p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-editorial-display truncate text-lg font-medium text-[var(--text)]">
                    {createdCustomer.name}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {createdCustomer.phone} · {createdCustomer.email}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text)]">
                  0/{shop.stamps_required}
                </span>
              </div>

              <StampTrack
                stampCount={0}
                stampsRequired={shop.stamps_required}
              />

              <div className="mt-5 flex justify-center rounded-[16px] bg-white p-4">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Customer QR"
                    className="h-44 w-44"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-[#6F675E]">
                    {t.loading}
                  </div>
                )}
              </div>
            </div>

            {emailSent && (
              <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--text)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                <span>{t.cardEmailSent}</span>
              </div>
            )}

            {emailError && (
              <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
                {emailError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={sendingEmail || emailSent}
                onClick={handleSendEmail}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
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

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copied ? t.copied : t.copyLink}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[48px] rounded-full px-4 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
              >
                + Add another
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[48px] rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)]"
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
