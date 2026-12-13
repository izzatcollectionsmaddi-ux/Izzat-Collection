import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/sendEmail";
import {
  buildUnsubscribeUrl,
  renderAnnouncementEmail,
  renderReminderEmail,
} from "@/lib/email/templates";
import { getDailyEmailCap } from "@/lib/env";
import { formatDailyReminderCopy } from "@/lib/notifications/messages";
import { logNotification, sendWebPushToCustomer } from "@/lib/push/webPush";
import { buildCardUrl } from "@/lib/qr";
import { getIstDayBoundsUtc } from "@/lib/time";
import type { Customer, Shop } from "@/types/database";

const WEEKLY_LOOKBACK_HOURS = 162; // ~6.75 days so weekly cron catches same weekday reliably

async function countEmailsSentToday(admin: SupabaseClient): Promise<number> {
  const { startIso, endIso } = getIstDayBoundsUtc();
  const { count } = await admin
    .from("notification_log")
    .select("id", { count: "exact", head: true })
    .eq("channel", "email")
    .eq("status", "sent")
    .gte("sent_at", startIso)
    .lt("sent_at", endIso);
  return count ?? 0;
}

export async function runDailyRemindersCron(params: {
  admin: SupabaseClient;
  origin?: string;
  now?: Date;
  shopId?: string;
}): Promise<{
  eligibleCards: number;
  pushSent: number;
  emailSent: number;
  skippedAlreadyNotifiedToday: number;
  skippedWeeklyCadence: number;
  skippedEmailCap: number;
  expiredSubscriptionsRemoved: number;
}> {
  const { admin, origin, now = new Date(), shopId } = params;
  const { startIso, endIso } = getIstDayBoundsUtc(now);
  const weeklyCutoffIso = new Date(
    now.getTime() - WEEKLY_LOOKBACK_HOURS * 60 * 60 * 1000
  ).toISOString();

  // Fetch all cards with at least 1 stamp
  let cardsQuery = admin
    .from("cards")
    .select(
      `
      id,
      stamp_count,
      qr_token,
      customer:customers!inner (*),
      shop:shops!inner (*)
    `
    )
    .gte("stamp_count", 1);

  if (shopId) {
    cardsQuery = cardsQuery.eq("shop_id", shopId);
  }

  const { data: cardsRaw, error: cardsErr } = await cardsQuery;

  if (cardsErr || !cardsRaw) {
    throw new Error("Failed to query cards for daily reminders");
  }

  // Filter strictly to incomplete cards (1 .. stamps_required - 1)
  const incompleteCards = cardsRaw.filter((row) => {
    const shop = (Array.isArray(row.shop) ? row.shop[0] : row.shop) as Shop;
    return shop && row.stamp_count >= 1 && row.stamp_count < shop.stamps_required;
  });

  if (incompleteCards.length === 0) {
    return {
      eligibleCards: 0,
      pushSent: 0,
      emailSent: 0,
      skippedAlreadyNotifiedToday: 0,
      skippedWeeklyCadence: 0,
      skippedEmailCap: 0,
      expiredSubscriptionsRemoved: 0,
    };
  }

  // Gather customer IDs who already received a daily reminder today in IST
  // (do not let stamp/offer/test logs suppress today's scheduled reminder)
  const { data: todaysLogs } = await admin
    .from("notification_log")
    .select("customer_id")
    .eq("type", "reminder")
    .eq("status", "sent")
    .gte("sent_at", startIso)
    .lt("sent_at", endIso);

  const notifiedTodaySet = new Set(
    (todaysLogs ?? []).map((entry) => entry.customer_id as string)
  );

  // Gather customer IDs who already received a reminder email within the weekly window
  const { data: recentReminderEmails } = await admin
    .from("notification_log")
    .select("customer_id")
    .eq("type", "reminder")
    .eq("channel", "email")
    .eq("status", "sent")
    .gte("sent_at", weeklyCutoffIso);

  const recentWeeklyEmailSet = new Set(
    (recentReminderEmails ?? []).map((entry) => entry.customer_id as string)
  );

  let emailsSentToday = await countEmailsSentToday(admin);

  let pushSent = 0;
  let emailSent = 0;
  let skippedAlreadyNotifiedToday = 0;
  let skippedWeeklyCadence = 0;
  let skippedEmailCap = 0;
  let expiredSubscriptionsRemoved = 0;

  for (const row of incompleteCards) {
    const customer = (
      Array.isArray(row.customer) ? row.customer[0] : row.customer
    ) as Customer;
    const shop = (Array.isArray(row.shop) ? row.shop[0] : row.shop) as Shop;

    if (!customer || !shop) continue;

    if (notifiedTodaySet.has(customer.id)) {
      skippedAlreadyNotifiedToday += 1;
      continue;
    }

    const lang = "en" as const;
    const remainingPurchases = Math.max(
      1,
      shop.stamps_required - row.stamp_count
    );
    const cardUrl = buildCardUrl(row.qr_token, origin);

    let notifiedThisCustomer = false;

    // 1. Web Push (always daily because push is unlimited & free)
    if (customer.push_enabled && customer.push_subscription) {
      const copy = formatDailyReminderCopy({
        lang,
        shopName: shop.name,
        rewardText: shop.reward_text,
        remainingPurchases,
      });

      const pushResult = await sendWebPushToCustomer({
        admin,
        customer,
        type: "reminder",
        payload: {
          title: copy.title,
          body: copy.body,
          url: cardUrl,
          tag: `reminder-${shop.id}`,
        },
      });

      if (pushResult.status === "sent") {
        pushSent += 1;
        notifiedThisCustomer = true;
      } else if (pushResult.expired) {
        expiredSubscriptionsRemoved += 1;
      }
    }

    // 2. Email Reminder (respects daily vs weekly owner frequency + daily free cap)
    if (customer.email_enabled) {
      if (
        shop.reminder_email_frequency === "weekly" &&
        recentWeeklyEmailSet.has(customer.id)
      ) {
        skippedWeeklyCadence += 1;
      } else {
        const cap = getDailyEmailCap(shop.daily_email_cap);
        if (emailsSentToday >= cap) {
          skippedEmailCap += 1;
          await logNotification(admin, {
            customerId: customer.id,
            type: "reminder",
            channel: "email",
            status: "skipped",
            errorMessage: "Daily email cap reached",
          });
        } else {
          const unsubscribeUrl = buildUnsubscribeUrl(
            customer.unsubscribe_token,
            origin
          );
          const rendered = renderReminderEmail({
            lang,
            customerName: customer.name,
            shopName: shop.name,
            rewardText: shop.reward_text,
            stampCount: row.stamp_count,
            stampsRequired: shop.stamps_required,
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
            type: "reminder",
            channel: "email",
            status: emailRes.ok ? "sent" : "failed",
            errorMessage: emailRes.error ?? null,
          });

          if (emailRes.ok) {
            emailSent += 1;
            emailsSentToday += 1;
            notifiedThisCustomer = true;
          }
        }
      }
    }

    if (notifiedThisCustomer) {
      notifiedTodaySet.add(customer.id);
    }
  }

  return {
    eligibleCards: incompleteCards.length,
    pushSent,
    emailSent,
    skippedAlreadyNotifiedToday,
    skippedWeeklyCadence,
    skippedEmailCap,
    expiredSubscriptionsRemoved,
  };
}

export async function sendShopAnnouncement(params: {
  admin: SupabaseClient;
  shop: Shop;
  title: string;
  message: string;
  sendEmailChannel?: boolean;
  origin?: string;
}): Promise<{
  announcementId: string;
  pushSentCount: number;
  emailSentCount: number;
  expiredSubscriptionsRemoved: number;
  skippedEmailCap: number;
}> {
  const {
    admin,
    shop,
    title,
    message,
    sendEmailChannel = true,
    origin,
  } = params;

  const { data: announcement, error: insertError } = await admin
    .from("announcements")
    .insert({
      shop_id: shop.id,
      title,
      message,
      push_sent: false,
      email_sent: false,
      push_sent_count: 0,
      email_sent_count: 0,
    })
    .select("*")
    .single();

  if (insertError || !announcement) {
    throw new Error("Failed to create announcement");
  }

  const { data: cardsRaw, error: cardsErr } = await admin
    .from("cards")
    .select(
      `
      qr_token,
      customer:customers!inner (*)
    `
    )
    .eq("shop_id", shop.id);

  if (cardsErr) {
    throw new Error("Failed to load opted-in customers");
  }

  let emailsSentToday = sendEmailChannel
    ? await countEmailsSentToday(admin)
    : 0;
  const cap = getDailyEmailCap(shop.daily_email_cap);

  let pushSentCount = 0;
  let emailSentCount = 0;
  let expiredSubscriptionsRemoved = 0;
  let skippedEmailCap = 0;

  for (const row of cardsRaw ?? []) {
    const customer = (
      Array.isArray(row.customer) ? row.customer[0] : row.customer
    ) as Customer;
    if (!customer) continue;

    const cardUrl = buildCardUrl(row.qr_token, origin);

    if (customer.push_enabled && customer.push_subscription) {
      const pushRes = await sendWebPushToCustomer({
        admin,
        customer,
        type: "announcement",
        payload: {
          title: `${shop.name}: ${title}`,
          body: message,
          url: cardUrl,
          tag: `announcement-${announcement.id}`,
        },
      });
      if (pushRes.status === "sent") {
        pushSentCount += 1;
      } else if (pushRes.expired) {
        expiredSubscriptionsRemoved += 1;
      }
    }

    if (sendEmailChannel && customer.email_enabled) {
      if (emailsSentToday >= cap) {
        skippedEmailCap += 1;
        await logNotification(admin, {
          customerId: customer.id,
          type: "announcement",
          channel: "email",
          status: "skipped",
          errorMessage: "Daily email cap reached",
        });
      } else {
        const unsubscribeUrl = buildUnsubscribeUrl(
          customer.unsubscribe_token,
          origin
        );
        const lang = "en" as const;
        const rendered = renderAnnouncementEmail({
          lang,
          customerName: customer.name,
          shopName: shop.name,
          title,
          message,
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
          type: "announcement",
          channel: "email",
          status: emailRes.ok ? "sent" : "failed",
          errorMessage: emailRes.error ?? null,
        });

        if (emailRes.ok) {
          emailSentCount += 1;
          emailsSentToday += 1;
        }
      }
    }
  }

  await admin
    .from("announcements")
    .update({
      push_sent: pushSentCount > 0,
      email_sent: emailSentCount > 0,
      push_sent_count: pushSentCount,
      email_sent_count: emailSentCount,
    })
    .eq("id", announcement.id);

  return {
    announcementId: announcement.id,
    pushSentCount,
    emailSentCount,
    expiredSubscriptionsRemoved,
    skippedEmailCap,
  };
}
