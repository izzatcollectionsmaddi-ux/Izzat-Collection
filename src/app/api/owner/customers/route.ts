import { NextResponse } from "next/server";
import { buildCustomersCsv } from "@/lib/csv";
import { getDailyEmailCap } from "@/lib/env";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { getIstDayBoundsUtc } from "@/lib/time";
import { generateQrToken, generateUnsubscribeToken } from "@/lib/tokens";
import { validateCustomerFields } from "@/lib/validation";
import type { OwnerCustomerRow, OwnerDashboardStats } from "@/types/database";

type SortMode = "last_visit" | "most_stamps" | "most_rewards" | "name_asc";

export async function GET(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const sort = (url.searchParams.get("sort") ?? "last_visit") as SortMode;
  const format = url.searchParams.get("format");

  const { data: cardsData, error: cardsError } = await admin
    .from("cards")
    .select(
      `
      id,
      stamp_count,
      completed_count,
      last_stamp_at,
      qr_token,
      customer:customers!inner (
        id,
        name,
        email,
        phone,
        push_enabled,
        email_enabled,
        push_subscription,
        created_at
      )
    `
    )
    .eq("shop_id", shop.id);

  if (cardsError) {
    return NextResponse.json(
      { error: "Failed to load customers" },
      { status: 500 }
    );
  }

  const allRows: OwnerCustomerRow[] = (cardsData ?? []).map((item) => {
    const cu = Array.isArray(item.customer) ? item.customer[0] : item.customer;
    return {
      customer_id: cu.id,
      card_id: item.id,
      name: cu.name,
      email: cu.email,
      phone: cu.phone,
      stamp_count: item.stamp_count,
      completed_count: item.completed_count,
      last_stamp_at: item.last_stamp_at,
      created_at: cu.created_at,
      push_enabled: cu.push_enabled,
      email_enabled: cu.email_enabled,
      has_push_subscription: Boolean(cu.push_subscription),
      qr_token: item.qr_token,
    };
  });

  // Compute today's stats in IST
  const { startIso, endIso } = getIstDayBoundsUtc();
  const cardIds = allRows.map((r) => r.card_id);
  const customerIds = allRows.map((r) => r.customer_id);

  let stampsToday = 0;
  let totalRedemptions = 0;
  let emailsSentToday = 0;

  if (cardIds.length > 0) {
    const [stampsRes, redemptionsRes] = await Promise.all([
      admin
        .from("stamp_events")
        .select("id", { count: "exact", head: true })
        .in("card_id", cardIds)
        .gte("added_at", startIso)
        .lt("added_at", endIso),
      admin
        .from("redemptions")
        .select("id", { count: "exact", head: true })
        .in("card_id", cardIds),
    ]);
    stampsToday = stampsRes.count ?? 0;
    totalRedemptions = redemptionsRes.count ?? 0;
  }

  if (customerIds.length > 0) {
    const emailLogRes = await admin
      .from("notification_log")
      .select("id", { count: "exact", head: true })
      .in("customer_id", customerIds)
      .eq("channel", "email")
      .eq("status", "sent")
      .gte("sent_at", startIso)
      .lt("sent_at", endIso);
    emailsSentToday = emailLogRes.count ?? 0;
  }

  const stats: OwnerDashboardStats = {
    total_customers: allRows.length,
    stamps_today: stampsToday,
    rewards_redeemed:
      totalRedemptions > 0
        ? totalRedemptions
        : allRows.reduce((sum, r) => sum + r.completed_count, 0),
    push_subscribers: allRows.filter(
      (r) => r.push_enabled && r.has_push_subscription
    ).length,
    email_subscribers: allRows.filter((r) => r.email_enabled).length,
    emails_sent_today: emailsSentToday,
    daily_email_cap: getDailyEmailCap(shop.daily_email_cap),
  };

  let filtered = allRows;
  if (query) {
    filtered = allRows.filter(
      (r) =>
        r.name.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query) ||
        r.phone.toLowerCase().includes(query)
    );
  }

  filtered.sort((a, b) => {
    switch (sort) {
      case "most_stamps":
        if (b.stamp_count !== a.stamp_count) {
          return b.stamp_count - a.stamp_count;
        }
        return b.completed_count - a.completed_count;
      case "most_rewards":
        if (b.completed_count !== a.completed_count) {
          return b.completed_count - a.completed_count;
        }
        return b.stamp_count - a.stamp_count;
      case "name_asc":
        return a.name.localeCompare(b.name);
      case "last_visit":
      default: {
        const timeA = Date.parse(a.last_stamp_at ?? a.created_at) || 0;
        const timeB = Date.parse(b.last_stamp_at ?? b.created_at) || 0;
        return timeB - timeA;
      }
    }
  });

  if (format === "csv") {
    const csv = buildCustomersCsv(filtered);
    const filename = `${shop.slug}-customers.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  return NextResponse.json({
    customers: filtered,
    stats,
  });
}

export async function POST(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;

  let body: { name?: string; email?: string; phone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const validated = validateCustomerFields(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { name, email, phone } = validated;

  const [{ data: existingEmail }, { data: existingPhone }] = await Promise.all([
    admin
      .from("customers")
      .select("id")
      .eq("shop_id", shop.id)
      .ilike("email", email)
      .maybeSingle(),
    admin
      .from("customers")
      .select("id")
      .eq("shop_id", shop.id)
      .eq("phone", phone)
      .maybeSingle(),
  ]);

  if (existingEmail) {
    return NextResponse.json(
      {
        errorCode: "DUPLICATE_EMAIL",
        error: "A customer with this email already exists in your shop.",
      },
      { status: 409 }
    );
  }
  if (existingPhone) {
    return NextResponse.json(
      {
        errorCode: "DUPLICATE_PHONE",
        error: "A customer with this phone number already exists in your shop.",
      },
      { status: 409 }
    );
  }

  const unsubscribeToken = generateUnsubscribeToken();
  const qrToken = generateQrToken();

  const { data: customer, error: customerErr } = await admin
    .from("customers")
    .insert({
      shop_id: shop.id,
      name,
      email,
      phone,
      push_enabled: false,
      email_enabled: true,
      unsubscribe_token: unsubscribeToken,
      preferred_language: "en",
    })
    .select("*")
    .single();

  if (customerErr || !customer) {
    if (customerErr?.code === "23505") {
      return NextResponse.json(
        { error: "A customer with this email or phone already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not create customer." },
      { status: 500 }
    );
  }

  const { data: card, error: cardErr } = await admin
    .from("cards")
    .insert({
      customer_id: customer.id,
      shop_id: shop.id,
      stamp_count: 0,
      qr_token: qrToken,
      completed_count: 0,
    })
    .select("*")
    .single();

  if (cardErr || !card) {
    await admin.from("customers").delete().eq("id", customer.id);
    return NextResponse.json(
      { error: "Could not create loyalty card." },
      { status: 500 }
    );
  }

  const row: OwnerCustomerRow = {
    customer_id: customer.id,
    card_id: card.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    stamp_count: card.stamp_count,
    completed_count: card.completed_count,
    last_stamp_at: card.last_stamp_at,
    created_at: customer.created_at,
    push_enabled: customer.push_enabled,
    email_enabled: customer.email_enabled,
    has_push_subscription: false,
    qr_token: card.qr_token,
  };

  return NextResponse.json(
    {
      customer: row,
      cardUrl: `/c/${card.qr_token}`,
    },
    { status: 201 }
  );
}
