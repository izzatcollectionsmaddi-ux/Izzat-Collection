import { NextResponse } from "next/server";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { sendWebPushToCustomer } from "@/lib/push/webPush";
import { buildCardUrl } from "@/lib/qr";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { PushSubscriptionJSON } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { user, shop, admin } = ownerCtx;
  const { customerId } = await context.params;
  if (!customerId) {
    return NextResponse.json(
      { error: "Customer ID required" },
      { status: 400 }
    );
  }

  const rate = await enforceRateLimit(
    admin,
    `owner-test-push:${user.id}:${customerId}`,
    6,
    600
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Please wait ${rate.retryAfterSeconds}s before sending another test alert.`,
      },
      { status: 429 }
    );
  }

  const { data: card, error } = await admin
    .from("cards")
    .select(
      `
      qr_token,
      customer:customers!inner (
        id,
        shop_id,
        name,
        push_enabled,
        push_subscription
      )
    `
    )
    .eq("customer_id", customerId)
    .eq("shop_id", shop.id)
    .maybeSingle();

  if (error || !card) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const customer = Array.isArray(card.customer)
    ? card.customer[0]
    : card.customer;

  if (!customer.push_enabled || !customer.push_subscription) {
    return NextResponse.json(
      {
        error:
          "Customer has not enabled phone notifications on their device yet.",
      },
      { status: 400 }
    );
  }

  const origin = new URL(request.url).origin;
  const result = await sendWebPushToCustomer({
    admin,
    customer: {
      id: customer.id as string,
      push_enabled: Boolean(customer.push_enabled),
      push_subscription: customer.push_subscription as PushSubscriptionJSON,
    },
    type: "announcement",
    payload: {
      title: `${shop.name}`,
      body: `Hi ${customer.name}! Phone notifications are active on your card.`,
      url: buildCardUrl(card.qr_token, origin),
      tag: `owner-test-${Date.now()}`,
    },
  });

  if (result.status !== "sent") {
    return NextResponse.json(
      {
        error:
          result.errorMessage ||
          `Push delivery ${result.status}. Customer subscription may have expired.`,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
