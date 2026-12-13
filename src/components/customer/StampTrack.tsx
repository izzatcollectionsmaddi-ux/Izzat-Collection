"use client";

import { Check, Gift } from "lucide-react";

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
                className={`absolute left-1/2 top-6 h-1.5 w-full rounded-full transition-colors ${
                  nextConnectorFilled
                    ? "bg-green-500"
                    : "bg-stone-200 dark:bg-stone-700"
                }`}
              />
            )}

            <div
              className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-base font-extrabold transition-all sm:h-14 sm:w-14 ${
                filled && isLast
                  ? "scale-105 border-2 border-amber-300 bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow-lg shadow-amber-500/35"
                  : filled
                    ? "border-2 border-green-600 bg-green-600 text-white shadow-md shadow-green-600/25"
                    : isLast
                      ? "border-2 border-amber-400 bg-gradient-to-br from-amber-100 to-yellow-100 text-amber-600 shadow-xs dark:border-amber-500 dark:from-amber-950/70 dark:to-yellow-950/50 dark:text-amber-300"
                      : "border-2 border-dashed border-stone-300 bg-[var(--bg-card)] text-stone-500 dark:border-stone-600 dark:text-stone-400"
              }`}
            >
              {filled && !isLast ? (
                <Check className="h-6 w-6 stroke-[3]" />
              ) : isLast ? (
                <Gift className="h-6 w-6" />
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
