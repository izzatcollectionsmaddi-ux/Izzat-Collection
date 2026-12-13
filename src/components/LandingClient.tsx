"use client";

import Link from "next/link";
import { ArrowRight, Store } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function LandingClient({
  isLoggedIn = false,
}: {
  isLoggedIn?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <AppHeader />

      <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-16">
        <div className="w-full rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-8 text-center shadow-xl shadow-orange-950/5">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-orange-500/25">
            <Store className="h-8 w-8" />
          </div>

          <p className="text-sm font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
            {t.heroGreeting}
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold text-[var(--text-main)]">
            {t.heroTitle}
          </h1>

          <Link
            href={isLoggedIn ? "/owner/dashboard" : "/owner/login"}
            className="mt-7 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-4 text-lg font-extrabold text-white shadow-lg shadow-orange-600/25 transition hover:from-orange-600 hover:to-red-700"
          >
            <span>{isLoggedIn ? t.ownerLoggedInCta : t.ownerLoginButton}</span>
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </main>
    </div>
  );
}
