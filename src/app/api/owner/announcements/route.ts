import { NextResponse } from "next/server";
import { getDailyEmailCap } from "@/lib/env";
import { sendShopAnnouncement } from "@/lib/notifications/service";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { getIstDayBoundsUtc } from "@/lib/time";

export async function GET() {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const { startIso, endIso } = getIstDayBoundsUtc();

  const [announcementsRes, customersRes] = await Promise.all([
    admin
      .from("announcements")
      .select("*")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(25),
    admin
      .from("customers")
      .select("id, push_enabled, push_subscription, email_enabled")
      .eq("shop_id", shop.id),
  ]);

  const customers = customersRes.data ?? [];
  const customerIds = customers.map((c) => c.id as string);

  let emailsSentToday = 0;
  if (customerIds.length > 0) {
    const { count } = await admin
      .from("notification_log")
      .select("id", { count: "exact", head: true })
      .in("customer_id", customerIds)
      .eq("channel", "email")
      .eq("status", "sent")
      .gte("sent_at", startIso)
      .lt("sent_at", endIso);
    emailsSentToday = count ?? 0;
  }

  return NextResponse.json({
    announcements: announcementsRes.data ?? [],
    reach: {
      pushSubscribers: customers.filter(
        (c) => c.push_enabled && Boolean(c.push_subscription)
      ).length,
      emailSubscribers: customers.filter((c) => c.email_enabled).length,
      emailsSentToday,
      dailyEmailCap: getDailyEmailCap(shop.daily_email_cap),
    },
  });
}

export async function POST(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;

  let body: {
    title?: string;
    message?: string;
    sendEmailChannel?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const title = body.title?.trim() ?? "";
  const message = body.message?.trim() ?? "";
  const sendEmailChannel = body.sendEmailChannel !== false;

  if (title.length < 2 || title.length > 120) {
    return NextResponse.json(
      { error: "Title must be between 2 and 120 characters." },
      { status: 400 }
    );
  }
  if (message.length < 4 || message.length > 2000) {
    return NextResponse.json(
      { error: "Message must be between 4 and 2000 characters." },
      { status: 400 }
    );
  }

  try {
    const origin = new URL(request.url).origin;
    const summary = await sendShopAnnouncement({
      admin,
      shop,
      title,
      message,
      sendEmailChannel,
      origin,
    });

    return NextResponse.json({ ok: true, ...summary }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to send announcement",
      },
      { status: 500 }
    );
  }
}
