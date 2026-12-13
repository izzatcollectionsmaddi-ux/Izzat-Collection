import Link from "next/link";
import { AlertTriangle, Store } from "lucide-react";
import { RegistrationForm } from "@/components/customer/RegistrationForm";
import { AppHeader } from "@/components/ui/AppHeader";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isValidSlug } from "@/lib/validation";
import type { PublicShop } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ShopRegistrationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const normalizedSlug = slug.trim().toLowerCase();

  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <AppHeader />
        <main className="mx-auto max-w-[1100px] px-5 py-16">
          <div className="editorial-card mx-auto max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-[var(--gold)]" />
            <h1 className="font-editorial-display text-2xl font-medium">
              Shop not ready yet
            </h1>
            <p className="mt-2 text-base text-[var(--muted)]">
              Please finish connecting store settings before opening shop links.
            </p>
          </div>
        </main>
      </div>
    );
  }

  let shop: PublicShop | null = null;
  if (isValidSlug(normalizedSlug)) {
    const admin = createAdminSupabaseClient();
    const { data } = await admin
      .from("shops")
      .select(
        "id, name, slug, logo_url, reward_text, stamps_required, whatsapp_link, default_language, allow_self_registration"
      )
      .eq("slug", normalizedSlug)
      .maybeSingle();
    shop = (data as PublicShop | null) ?? null;
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <AppHeader />
        <main className="mx-auto max-w-[1100px] px-5 py-16">
          <div className="editorial-card mx-auto max-w-md p-8 text-center">
            <h1 className="font-editorial-display text-2xl font-medium">
              Shop not found
            </h1>
            <p className="mt-2 text-base text-[var(--muted)]">
              We couldn&apos;t find a shop for &ldquo;{slug}&rdquo;. Ask the
              shop owner for your loyalty card link.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--accent)] px-7 text-sm font-semibold text-[var(--accent-fg)]"
            >
              Back to home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!shop.allow_self_registration) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <AppHeader
          title={shop.name}
          logoUrl={shop.logo_url}
          homeHref={`/s/${shop.slug}`}
        />
        <main className="mx-auto max-w-[1100px] px-5 py-16">
          <div className="editorial-card mx-auto max-w-md p-8 text-center">
            {shop.logo_url ? (
              <img
                src={shop.logo_url}
                alt={shop.name}
                className="mx-auto mb-5 h-16 w-16 rounded-full border border-[var(--border)] object-cover"
              />
            ) : (
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]">
                <Store className="h-7 w-7" />
              </div>
            )}
            <p className="editorial-kicker">Loyalty card</p>
            <h1 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
              {shop.name}
            </h1>
            <p className="mt-3 text-base text-[var(--muted)]">
              Please ask the shop to create your card.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return <RegistrationForm shop={shop} />;
}
