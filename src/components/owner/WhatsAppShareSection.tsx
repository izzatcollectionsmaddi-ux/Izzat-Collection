"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Info,
  MessageCircle,
  Share2,
} from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { validateWhatsAppLink } from "@/lib/validation";
import type { Shop } from "@/types/database";

export function WhatsAppShareSection({
  shop,
  onOpenSettings,
}: {
  shop: Shop;
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();

  const [message, setMessage] = useState(
    `🎁 Special offer from ${shop.name}!\nCollect ${shop.stamps_required} stamps and get a FREE ${shop.reward_text}. Ask us at the counter for your digital card!`
  );
  const [copiedToast, setCopiedToast] = useState(false);

  const linkValidation = validateWhatsAppLink(shop.whatsapp_link);
  const safeSavedLink =
    linkValidation.valid && linkValidation.normalized
      ? linkValidation.normalized
      : null;

  async function handleSendToSavedGroup() {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 3500);
    } catch {
      // Clipboard may fail on insecure origins; still open WhatsApp
    }

    if (safeSavedLink) {
      window.open(safeSavedLink, "_blank", "noopener,noreferrer");
    } else {
      handleShareViaWhatsApp();
    }
  }

  function handleShareViaWhatsApp() {
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm">
      <div className="mb-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-main)]">
          <MessageCircle className="h-5 w-5 text-green-600" />
          <span>{t.whatsappTitle}</span>
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.whatsappSubtitle}
        </p>
      </div>

      <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50/80 p-3.5 text-xs font-semibold leading-relaxed text-green-950 dark:border-green-900/60 dark:bg-green-950/30 dark:text-green-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
        <span>{t.whatsappManualNote}</span>
      </div>

      {!safeSavedLink && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t.whatsappNoLinkWarning}</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] shrink-0 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-white hover:bg-amber-600"
          >
            {t.tabOwnerSettings}
          </button>
        </div>
      )}

      <div className="space-y-3">
        <textarea
          id="whatsapp-message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t.whatsappMessagePlaceholder}
          className="w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] p-4 text-base text-[var(--text-main)] outline-none focus:border-green-600"
        />

        {copiedToast && (
          <div className="flex items-center gap-2 rounded-2xl border border-green-300 bg-green-50 px-4 py-3 text-sm font-bold text-green-900 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200">
            <Check className="h-4 w-4" />
            <span>{t.whatsappCopiedToast}</span>
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={!message.trim()}
            onClick={handleSendToSavedGroup}
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-green-600 px-5 text-base font-extrabold text-white shadow-md shadow-green-600/20 transition hover:bg-green-700 disabled:opacity-50"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{t.sendToWhatsappBtn}</span>
          </button>

          {safeSavedLink && (
            <button
              type="button"
              disabled={!message.trim()}
              onClick={handleShareViaWhatsApp}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-extrabold text-[var(--text-main)] transition hover:bg-[var(--bg-soft)]"
            >
              <Share2 className="h-4 w-4 text-green-600" />
              <span>{t.shareViaWhatsappBtn}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
