import { NextResponse } from "next/server";
import { dispatchStampNotifications } from "@/lib/notifications/hooks";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { extractQrToken } from "@/lib/qr";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { Customer } from "@/types/database";

const STAMP_COOLDOWN_SECONDS = 180; // 3 minutes prevents accidental double scans

function getCooldownRemainingSeconds(
  lastStampAt: string | null,
  cooldownSeconds = STAMP_COOLDOWN_SECONDS
): number {
  if (!lastStampAt) return 0;
  const elapsedSeconds = Math.floor(
    (Date.now() - new Date(lastStampAt).getTime()) / 1000
  );
  if (elapsedSeconds < cooldownSeconds) {
    return Math.max(1, cooldownSeconds - elapsedSeconds);
  }
  return 0;
}

export async function GET(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const url = new URL(request.url);
  const rawToken = url.searchParams.get("token") ?? "";
  const qrToken = extractQrToken(rawToken);

  if (!qrToken) {
    return NextResponse.json(
      { error: "Invalid QR code format." },
      { status: 400 }
    );
  }

  const { data: card, error } = await admin
    .from("cards")
    .select(
      `
      id,
      shop_id,
      stamp_count,
      completed_count,
      last_stamp_at,
      qr_token,
      customer:customers!inner (
        id,
        name,
        phone,
        email
      )
    `
    )
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to look up customer card" },
      { status: 500 }
    );
  }
  if (!card) {
    return NextResponse.json(
      { error: "Customer loyalty card not found." },
      { status: 404 }
    );
  }
  if (card.shop_id !== shop.id) {
    return NextResponse.json(
      { error: "This loyalty card belongs to another shop." },
      { status: 403 }
    );
  }

  const customer = Array.isArray(card.customer)
    ? card.customer[0]
    : card.customer;
  const cooldownRemainingSeconds = getCooldownRemainingSeconds(
    card.last_stamp_at
  );

  return NextResponse.json({
    cardId: card.id,
    qrToken: card.qr_token,
    customerName: customer.name,
    customerPhone: customer.phone,
    stampCount: card.stamp_count,
    stampsRequired: shop.stamps_required,
    completedCount: card.completed_count,
    lastStampAt: card.last_stamp_at,
    cooldownRemainingSeconds,
    isFull: card.stamp_count >= shop.stamps_required,
    rewardText: shop.reward_text,
  });
}

export async function POST(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { user, shop, admin } = ownerCtx;

  const rateLimit = await enforceRateLimit(
    admin,
    `scan:owner:${user.id}`,
    120,
    60
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Scan rate limit exceeded. Wait ${rateLimit.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  let body: { qrToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const qrToken = extractQrToken(body.qrToken ?? "");
  if (!qrToken) {
    return NextResponse.json(
      { error: "Invalid customer QR token." },
      { status: 400 }
    );
  }

  const { data: card, error: cardError } = await admin
    .from("cards")
    .select(
      `
      id,
      shop_id,
      customer_id,
      stamp_count,
      completed_count,
      last_stamp_at,
      customer:customers!inner (*)
    `
    )
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (cardError) {
    return NextResponse.json(
      { error: "Failed to verify card" },
      { status: 500 }
    );
  }
  if (!card) {
    return NextResponse.json(
      { error: "Customer loyalty card not found." },
      { status: 404 }
    );
  }
  if (card.shop_id !== shop.id) {
    return NextResponse.json(
      { error: "This card belongs to a different shop." },
      { status: 403 }
    );
  }

  const { data: rpcRows, error: rpcError } = await admin.rpc(
    "record_shop_stamp",
    {
      p_card_id: card.id,
      p_owner_id: user.id,
      p_cooldown_seconds: STAMP_COOLDOWN_SECONDS,
    }
  );

  if (rpcError || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    return NextResponse.json(
      { error: "Could not record stamp" },
      { status: 500 }
    );
  }

  const result = rpcRows[0] as {
    status: "stamped" | "cooldown" | "already_full" | "forbidden" | "not_found";
    stamp_count: number;
    stamps_required: number;
    completed_count: number;
    cooldown_remaining_seconds: number;
  };

  if (result.status === "cooldown") {
    return NextResponse.json(
      {
        error: `Please wait ${result.cooldown_remaining_seconds}s before scanning this customer again.`,
        code: "COOLDOWN",
        cooldownRemainingSeconds: result.cooldown_remaining_seconds,
      },
      { status: 429 }
    );
  }

  if (result.status === "already_full") {
    return NextResponse.json(
      {
        error: `Card already has ${result.stamp_count}/${result.stamps_required} stamps. Please redeem & reset.`,
        code: "ALREADY_FULL",
        stampCount: result.stamp_count,
        stampsRequired: result.stamps_required,
      },
      { status: 409 }
    );
  }

  if (result.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  const customer = (
    Array.isArray(card.customer) ? card.customer[0] : card.customer
  ) as Customer;

  // Dispatch Phase 2/3 push & reward unlocked email without failing stamp response if notification delivery errors
  let notificationResult = { pushSent: false, emailSent: false };
  try {
    const requestOrigin = new URL(request.url).origin;
    notificationResult = await dispatchStampNotifications({
      admin,
      shop,
      customer,
      stampCount: result.stamp_count,
      stampsRequired: result.stamps_required,
      origin: requestOrigin,
    });
  } catch {
    // Logged inside notification service
  }

  return NextResponse.json({
    status: "stamped",
    cardId: card.id,
    customerName: customer.name,
    stampCount: result.stamp_count,
    stampsRequired: result.stamps_required,
    completedCount: result.completed_count,
    unlockedReward: result.stamp_count >= result.stamps_required,
    notifications: notificationResult,
  });
}
