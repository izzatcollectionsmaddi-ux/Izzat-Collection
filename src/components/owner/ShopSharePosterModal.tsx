"use client";

import { useEffect, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import QRCode from "qrcode";
import type { Shop } from "@/types/database";

export function ShopSharePosterModal({
  shop,
  open,
  onClose,
}: {
  shop: Shop;
  open: boolean;
  onClose: () => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const registrationUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/s/${shop.slug}`
      : `/s/${shop.slug}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(registrationUrl, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#1C1916", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, registrationUrl]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="editorial-card w-full max-w-md p-6 sm:p-8">
        <div className="no-print mb-5 flex items-center justify-between">
          <div>
            <p className="editorial-kicker">Counter poster</p>
            <h2 className="font-editorial-display text-xl font-medium text-[var(--text)]">
              {shop.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-[20px] border border-[#1C1916]/15 bg-[#F7F3EC] p-7 text-center text-[#1C1916]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F675E]">
            Scan to join
          </p>
          <h3 className="font-editorial-display mt-1 text-2xl font-medium">
            {shop.name}
          </h3>
          <p className="mt-3 inline-block rounded-full bg-[#D9A441] px-4 py-1 text-xs font-semibold text-[#1C1916]">
            Buy {shop.stamps_required} times · Free {shop.reward_text}
          </p>

          <div className="my-6 flex justify-center">
            {qrDataUrl && (
              <div className="rounded-[16px] border border-[#1C1916]/10 bg-white p-3">
                <img
                  src={qrDataUrl}
                  alt="Shop join QR"
                  className="h-52 w-52"
                />
              </div>
            )}
          </div>

          <p className="text-sm font-medium text-[#1C1916]">
            Scan with your camera to open your stamp card.
          </p>
          <p className="mt-1 break-all font-mono text-xs text-[#6F675E]">
            {registrationUrl}
          </p>
        </div>

        <div className="no-print mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)]"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`${shop.slug}-counter-qr.png`}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-semibold text-[var(--text)]"
            >
              <Download className="h-4 w-4" />
              <span>Save PNG</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
