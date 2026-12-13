import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/sendEmail";
import {
  buildUnsubscribeUrl,
  renderRewardUnlockedEmail,
} from "@/lib/email/templates";
import { getDailyEmailCap } from "@/lib/env";
import {
  formatRewardUnlockedCopy,
  formatStampAddedPush,
} from "@/lib/notifications/messages";
import {
  logNotification,
  sendWebPushToCustomer,
} from "@/lib/push/webPush";
import { buildCardUrl } from "@/lib/qr";
import { getIstDayBoundsUtc } from "@/lib/time";
import type { Customer, Shop } from "@/types/database";

export interface StampNotificationContext {
  admin: SupabaseClient;
  shop: Shop;
  customer: Customer;
  stampCount: number;
  stampsRequired: number;
  origin?: string;
}

export async function dispatchStampNotifications(
  ctx: StampNotificationContext
): Promise<{ pushSent: boolean; emailSent: boolean }> {
  const { admin, shop, customer, stampCount, stampsRequired, origin } = ctx;
  const lang = "en" as const;

  const { data: cardRow } = await admin
    .from("cards")
    .select("qr_token")
    .eq("customer_id", customer.id)
    .eq("shop_id", shop.id)
    .maybeSingle();

  const cardUrl = cardRow?.qr_token
    ? buildCardUrl(cardRow.qr_token, origin)
    : "/";

  const isUnlocked = stampCount >= stampsRequired;
  const type = isUnlocked ? "reward_unlocked" : "stamp_added";

  const copy = isUnlocked
    ? formatRewardUnlockedCopy({
        lang,
        shopName: shop.name,
        rewardText: shop.reward_text,
      })
    : formatStampAddedPush({
        lang,
        shopName: shop.name,
        stampCount,
        stampsRequired,
      });

  const pushRes = await sendWebPushToCustomer({
    admin,
    customer,
    type,
    payload: {
      title: copy.title,
      body: copy.body,
      url: cardUrl,
      tag: `${type}-${shop.id}`,
    },
  });

  let emailSent = false;

  // When reward is unlocked, also send instant email to opted-in customers
  if (isUnlocked && customer.email_enabled) {
    const { startIso, endIso } = getIstDayBoundsUtc();
    const { count: sentTodayCount } = await admin
      .from("notification_log")
      .select("id", { count: "exact", head: true })
      .eq("channel", "email")
      .eq("status", "sent")
      .gte("sent_at", startIso)
      .lt("sent_at", endIso);

    const cap = getDailyEmailCap(shop.daily_email_cap);
    if ((sentTodayCount ?? 0) >= cap) {
      await logNotification(admin, {
        customerId: customer.id,
        type: "reward_unlocked",
        channel: "email",
        status: "skipped",
        errorMessage: "Daily email cap reached",
      });
    } else {
      const unsubscribeUrl = buildUnsubscribeUrl(
        customer.unsubscribe_token,
        origin
      );
      const rendered = renderRewardUnlockedEmail({
        lang,
        customerName: customer.name,
        shopName: shop.name,
        rewardText: shop.reward_text,
        cardUrl,
        unsubscribeUrl,
      });

      const emailRes = await sendEmail({
        to: customer.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        unsubscribeUrl,
      });

      await logNotification(admin, {
        customerId: customer.id,
        type: "reward_unlocked",
        channel: "email",
        status: emailRes.ok ? "sent" : "failed",
        errorMessage: emailRes.error ?? null,
      });

      emailSent = emailRes.ok;
    }
  }

  return {
    pushSent: pushRes.status === "sent",
    emailSent,
  };
}
