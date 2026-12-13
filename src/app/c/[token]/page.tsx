import type { Metadata } from "next";
import {
  LoyaltyCardView,
  type PublicOfferItem,
} from "@/components/customer/LoyaltyCardView";
import { getCustomerCardViewByToken } from "@/lib/cards";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const view = isSupabaseConfigured()
    ? await getCustomerCardViewByToken(token)
    : null;
  return {
    title: view ? `${view.shop.name} Loyalty Card` : "Loyalty Card",
    manifest: `/api/manifest/${encodeURIComponent(token)}`,
  };
}

export default async function CustomerCardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const configured = isSupabaseConfigured();
  const initialCardView = configured
    ? await getCustomerCardViewByToken(token)
    : null;

  let initialAnnouncements: PublicOfferItem[] = [];
  if (configured && initialCardView?.shop?.id) {
    try {
      const admin = createAdminSupabaseClient();
      const { data } = await admin
        .from("announcements")
        .select("id, title, message, created_at")
        .eq("shop_id", initialCardView.shop.id)
        .order("created_at", { ascending: false })
        .limit(20);
      initialAnnouncements = (data as PublicOfferItem[]) ?? [];
    } catch {
      initialAnnouncements = [];
    }
  }

  return (
    <LoyaltyCardView
      initialCardView={initialCardView}
      initialAnnouncements={initialAnnouncements}
      token={token}
      vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
    />
  );
}
