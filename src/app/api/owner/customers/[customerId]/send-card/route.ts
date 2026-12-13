import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/sendEmail";
import {
  buildUnsubscribeUrl,
  renderCustomerCardEmail,
} from "@/lib/email/templates";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { buildCardUrl } from "@/lib/qr";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { user, shop, admin } = ownerCtx;
  const { customerId } = await context.params;

  const rate = await enforceRateLimit(
    admin,
    `send-card:${user.id}:${customerId}`,
    10,
    3600
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rate.retryAfterSeconds}s before resending.` },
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
        email,
        unsubscribe_token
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

  const origin = new URL(request.url).origin;
  const cardUrl = buildCardUrl(card.qr_token, origin);
  const unsubscribeUrl = buildUnsubscribeUrl(customer.unsubscribe_token, origin);

  const rendered = renderCustomerCardEmail({
    customerName: customer.name,
    shopName: shop.name,
    rewardText: shop.reward_text,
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

  if (!emailRes.ok) {
    return NextResponse.json(
      { error: emailRes.error || "Could not send card email." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, sentTo: customer.email });
}
