"use client";

export function CardRowSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="h-4 w-36 rounded-lg bg-orange-100 dark:bg-stone-800" />
              <div className="h-3.5 w-28 rounded-lg bg-stone-100 dark:bg-stone-800" />
            </div>
            <div className="h-7 w-16 rounded-full bg-amber-100 dark:bg-stone-800" />
          </div>
          <div className="mt-3 flex gap-1.5">
            {[1, 2, 3, 4, 5].map((dot) => (
              <div
                key={dot}
                className="h-3 w-3 rounded-full bg-stone-200 dark:bg-stone-800"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-2.5" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="animate-pulse rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-4"
        >
          <div className="h-3 w-16 rounded bg-stone-200 dark:bg-stone-800" />
          <div className="mt-3 h-7 w-10 rounded-lg bg-orange-100 dark:bg-stone-800" />
        </div>
      ))}
    </div>
  );
}
