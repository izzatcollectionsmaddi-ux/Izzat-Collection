"use client";

import { useState } from "react";
import { Check, MessageCircle, Share2 } from "lucide-react";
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
    `Special offer from ${shop.name}.\nCollect ${shop.stamps_required} stamps and get a free ${shop.reward_text}. Ask us at the counter for your digital card.`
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
    <section className="editorial-card p-6 sm:p-8">
      <div className="mb-5">
        <p className="editorial-kicker">{t.whatsappTitle}</p>
        <h2 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
          {t.whatsappSubtitle}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {t.whatsappManualNote}
        </p>
      </div>

      {!safeSavedLink && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-xs text-[var(--muted)]">
          <span>{t.whatsappNoLinkWarning}</span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            {t.tabOwnerSettings}
          </button>
        </div>
      )}

      <div className="space-y-4">
        <textarea
          id="whatsapp-message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t.whatsappMessagePlaceholder}
          className="w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
        />

        {copiedToast && (
          <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--text)]">
            <Check className="h-4 w-4 text-[var(--accent)]" />
            <span>{t.whatsappCopiedToast}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!message.trim()}
            onClick={handleSendToSavedGroup}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{t.sendToWhatsappBtn}</span>
          </button>

          {safeSavedLink && (
            <button
              type="button"
              disabled={!message.trim()}
              onClick={handleShareViaWhatsApp}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[var(--border)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
            >
              <Share2 className="h-4 w-4" />
              <span>{t.shareViaWhatsappBtn}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
