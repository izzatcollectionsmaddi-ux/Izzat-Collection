"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/ui/AppHeader";
import { useTranslation } from "@/i18n/context";

export function LandingClient({
  isLoggedIn = false,
}: {
  isLoggedIn?: boolean;
}) {
  const { t } = useTranslation();
  const primaryHref = isLoggedIn ? "/owner/dashboard" : "/owner/login";
  const primaryLabel = isLoggedIn ? t.ownerLoggedInCta : t.ownerLoginButton;

  const steps = [
    { num: "01", title: t.step1Title, desc: t.step1Desc },
    { num: "02", title: t.step2Title, desc: t.step2Desc },
    { num: "03", title: t.step3Title, desc: t.step3Desc },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <AppHeader
        showOwnerLoginCta
        ownerLoginHref={primaryHref}
        ownerLoginLabel={primaryLabel}
      />

      <main className="mx-auto max-w-[1100px] px-5 pb-20 pt-14 sm:px-6 sm:pt-24">
        {/* Hero */}
        <section className="animate-editorial-in max-w-3xl space-y-7">
          <p className="editorial-kicker">{t.heroGreeting}</p>

          <h1
            className="font-editorial-display font-medium text-[var(--text)]"
            style={{ fontSize: "clamp(2.25rem, 6vw, 4.5rem)" }}
          >
            {t.heroTitle}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            {t.heroSubtitle}
          </p>

          <div className="pt-2">
            <Link
              href={primaryHref}
              className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] px-8 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Numbered 3-Step Strip */}
        <section
          aria-label="How it works"
          className="mt-16 border-t border-[var(--border)] pt-12 sm:mt-24 sm:pt-16"
        >
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            {steps.map((step, index) => (
              <div
                key={step.num}
                style={{ animationDelay: `${(index + 1) * 70}ms` }}
                className="animate-editorial-in space-y-3"
              >
                <span className="inline-block font-mono text-xs font-semibold tracking-[0.14em] text-[var(--accent-text)]">
                  {step.num}
                </span>
                <h2 className="font-editorial-display text-xl font-medium text-[var(--text)] sm:text-2xl">
                  {step.title}
                </h2>
                <p className="text-base leading-relaxed text-[var(--muted)]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
