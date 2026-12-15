"use client";

import { Gift, QrCode, Sparkles, Stamp } from "lucide-react";

/**
 * Lightweight 2D CSS/SVG scene illustration shown in Lite mode, reduced-motion,
 * or on low-memory devices while preserving the 5-chapter visual storytelling.
 */
export function LandingFallback2D({ sceneIndex }: { sceneIndex: number }) {
  if (sceneIndex === 0) {
    return (
      <div className="relative flex h-56 w-56 items-center justify-center sm:h-72 sm:w-72">
        <div
          className="h-44 w-44 rounded-full border-2 border-[var(--gold)]/70 shadow-[0_0_60px_rgba(255,178,85,0.28)] sm:h-56 sm:w-56"
        />
        <div className="absolute h-32 w-32 rounded-full border border-[var(--border-strong)]" />
        <Sparkles className="absolute h-7 w-7 text-[var(--gold)]" />
      </div>
    );
  }

  if (sceneIndex === 1) {
    return (
      <div className="relative flex h-56 w-64 items-center justify-center sm:h-64">
        <div className="absolute h-40 w-28 -rotate-12 -translate-x-10 rounded-[18px] border border-[var(--border)] bg-[var(--surface)]" />
        <div className="absolute h-40 w-28 rotate-12 translate-x-10 rounded-[18px] border border-[var(--border)] bg-[var(--surface)]" />
        <div className="relative flex h-44 w-32 flex-col justify-between rounded-[20px] border border-[var(--gold)]/55 bg-[var(--surface-raised)] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
          <div className="h-1.5 w-12 rounded-full bg-[var(--gold)]" />
          <div className="flex justify-between gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={`h-3.5 w-3.5 rounded-full ${
                  n <= 3 ? "bg-[var(--gold)]" : "border border-[var(--border-strong)]"
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--gold)]">
            ShopCard
          </span>
        </div>
      </div>
    );
  }

  if (sceneIndex === 2) {
    return (
      <div className="relative flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--gold)] text-[#0B0A0F] shadow-[0_0_20px_rgba(255,178,85,0.3)]"
          >
            <Stamp className="h-4 w-4" />
          </div>
        ))}
        <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]">
          <Gift className="h-5 w-5" />
        </div>
      </div>
    );
  }

  if (sceneIndex === 3) {
    return (
      <div className="relative flex h-56 w-36 flex-col items-center justify-center rounded-[24px] border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-xl">
        <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl bg-white text-[#121016]">
          <QrCode className="h-20 w-20" />
          <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-1/2 h-1 bg-[var(--gold)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-52 w-52 items-center justify-center">
      <div className="h-40 w-40 rounded-full border border-[var(--gold)]/55 bg-[radial-gradient(circle,rgba(255,178,85,0.18),transparent_68%)]" />
    </div>
  );
}
