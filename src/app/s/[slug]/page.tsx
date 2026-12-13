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
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-4">
        <div className="max-w-md rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-lg font-extrabold text-[var(--text-main)]">
            Shop Not Ready Yet
          </h1>
          <p className="mt-2 text-base text-[var(--text-muted)]">
            Please finish connecting your store database settings before opening
            shop links.
          </p>
        </div>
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
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-4">
        <div className="max-w-md rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-6 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[var(--text-main)]">
            Shop Not Found
          </h1>
          <p className="mt-2 text-base text-[var(--text-muted)]">
            We couldn&apos;t find a shop for &ldquo;{slug}&rdquo;. Ask the shop
            owner for your loyalty card link.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-orange-600 px-6 text-base font-extrabold text-white"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  if (!shop.allow_self_registration) {
    return (
      <div className="min-h-screen bg-[var(--bg-app)]">
        <AppHeader title={shop.name} logoUrl={shop.logo_url} homeHref={`/s/${shop.slug}`} />
        <main className="mx-auto max-w-md px-4 py-14">
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-8 text-center shadow-lg shadow-orange-950/5">
            {shop.logo_url ? (
              <img
                src={shop.logo_url}
                alt={shop.name}
                className="mx-auto mb-4 h-16 w-16 rounded-2xl border border-[var(--border-warm)] object-cover"
              />
            ) : (
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 text-white">
                <Store className="h-8 w-8" />
              </div>
            )}
            <h1 className="text-xl font-extrabold text-[var(--text-main)]">
              {shop.name}
            </h1>
            <p className="mt-3 text-base font-semibold text-[var(--text-muted)]">
              Please ask the shop to create your card.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return <RegistrationForm shop={shop} />;
}
