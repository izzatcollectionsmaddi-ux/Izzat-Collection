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
      color: { dark: "#1c1917", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, registrationUrl]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 shadow-2xl">
        <div className="no-print mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[var(--text-main)]">
            Shop Counter QR Poster
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-soft)] text-[var(--text-main)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-3xl border-2 border-dashed border-orange-500 bg-gradient-to-b from-orange-50 via-amber-50/40 to-white p-6 text-center text-stone-900">
          <p className="text-xs font-extrabold uppercase tracking-widest text-orange-600">
            Scan &amp; Win Free Gifts
          </p>
          <h3 className="mt-1 text-2xl font-extrabold">{shop.name}</h3>
          <p className="mt-2 inline-block rounded-full bg-amber-300 px-4 py-1 text-sm font-extrabold text-stone-950">
            🎁 Buy {shop.stamps_required} times → FREE {shop.reward_text}!
          </p>

          <div className="my-5 flex justify-center">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Shop join QR"
                className="h-56 w-56 rounded-2xl border border-stone-200 bg-white p-2 shadow-sm"
              />
            )}
          </div>

          <p className="text-sm font-semibold text-stone-700">
            Scan with phone camera to get your card in 15 seconds!
          </p>
          <p className="mt-1 break-all font-mono text-xs text-stone-500">
            {registrationUrl}
          </p>
        </div>

        <div className="no-print mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 text-sm font-extrabold text-white hover:bg-orange-700"
          >
            <Printer className="h-4 w-4" />
            <span>Print Poster</span>
          </button>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`${shop.slug}-counter-qr.png`}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-extrabold text-[var(--text-main)]"
            >
              <Download className="h-4 w-4" />
              <span>Save QR</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
