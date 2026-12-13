"use client";

export function CardRowSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5">
              <div className="h-4 w-40 rounded-full bg-[var(--surface-subtle)]" />
              <div className="h-3.5 w-28 rounded-full bg-[var(--surface-subtle)]" />
            </div>
            <div className="h-8 w-20 rounded-full bg-[var(--surface-subtle)]" />
          </div>
          <div className="mt-4 flex gap-2">
            {[1, 2, 3, 4, 5].map((dot) => (
              <div
                key={dot}
                className="h-2.5 w-2.5 rounded-full bg-[var(--surface-subtle)]"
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="animate-pulse rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <div className="h-3 w-20 rounded-full bg-[var(--surface-subtle)]" />
          <div className="mt-4 h-9 w-16 rounded-full bg-[var(--surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}
