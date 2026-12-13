import { createAdminSupabaseClient } from "./supabase/admin";
import type { CustomerCardView } from "@/types/database";

export async function getCustomerCardViewByToken(
  token: string
): Promise<CustomerCardView | null> {
  if (!token || token.length < 12) {
    return null;
  }

  const admin = createAdminSupabaseClient();
  const { data: card, error } = await admin
    .from("cards")
    .select(
      `
      id,
      stamp_count,
      qr_token,
      completed_count,
      last_stamp_at,
      customer:customers!inner (
        id,
        name,
        email,
        phone,
        push_enabled,
        email_enabled,
        push_subscription,
        unsubscribe_token,
        preferred_language
      ),
      shop:shops!inner (
        id,
        name,
        slug,
        logo_url,
        reward_text,
        stamps_required,
        whatsapp_link,
        allow_self_registration,
        default_language
      )
    `
    )
    .eq("qr_token", token)
    .maybeSingle();

  if (error || !card) {
    return null;
  }

  const customerRaw = Array.isArray(card.customer)
    ? card.customer[0]
    : card.customer;
  const shopRaw = Array.isArray(card.shop) ? card.shop[0] : card.shop;

  if (!customerRaw || !shopRaw) {
    return null;
  }

  return {
    card: {
      id: card.id,
      stamp_count: card.stamp_count,
      qr_token: card.qr_token,
      completed_count: card.completed_count,
      last_stamp_at: card.last_stamp_at,
    },
    customer: {
      id: customerRaw.id,
      name: customerRaw.name,
      email: customerRaw.email,
      phone: customerRaw.phone,
      push_enabled: customerRaw.push_enabled,
      email_enabled: customerRaw.email_enabled,
      has_push_subscription: Boolean(customerRaw.push_subscription),
      unsubscribe_token: customerRaw.unsubscribe_token,
      preferred_language: customerRaw.preferred_language,
    },
    shop: shopRaw,
  };
}
