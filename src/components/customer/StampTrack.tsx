"use client";

import { Gift } from "lucide-react";

export function StampTrack({
  stampCount,
  stampsRequired,
}: {
  stampCount: number;
  stampsRequired: number;
}) {
  const safeTotal = Math.max(1, stampsRequired);
  const clampedCount = Math.min(Math.max(0, stampCount), safeTotal);
  const steps = Array.from({ length: safeTotal }, (_, i) => i + 1);

  return (
    <div
      className="flex items-center justify-between gap-1"
      role="progressbar"
      aria-valuenow={clampedCount}
      aria-valuemin={0}
      aria-valuemax={safeTotal}
    >
      {steps.map((stepNum, idx) => {
        const filled = stepNum <= clampedCount;
        const isLast = stepNum === safeTotal;
        const nextConnectorFilled = stepNum < clampedCount;

        return (
          <div
            key={stepNum}
            className="relative flex flex-1 flex-col items-center"
          >
            {idx < steps.length - 1 && (
              <div
                aria-hidden="true"
                className="absolute left-1/2 top-6 h-[2px] w-full overflow-hidden rounded-full bg-[var(--border)] sm:top-7"
              >
                <div
                  className="h-full transition-all duration-500 ease-out"
                  style={{
                    width: nextConnectorFilled ? "100%" : "0%",
                    backgroundColor: "var(--accent)",
                  }}
                />
              </div>
            )}

            <div
              className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 sm:h-14 sm:w-14 ${
                filled && isLast
                  ? "animate-stamp-pop border border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-fg)]"
                  : filled
                    ? "animate-stamp-pop border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : isLast
                      ? "border border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--text)]"
                      : "border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--muted)]"
              }`}
            >
              {filled && !isLast ? (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="animate-tick-draw"
                >
                  <path
                    d="M5 12.5L9.5 17L19 7.5"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : isLast ? (
                <Gift className="h-5 w-5" />
              ) : (
                <span>{stepNum}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
