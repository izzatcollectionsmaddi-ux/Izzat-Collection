import { NextResponse } from "next/server";
import { getCustomerCardViewByToken } from "@/lib/cards";
import { sendWebPushToCustomer } from "@/lib/push/webPush";
import { buildCardUrl } from "@/lib/qr";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { PushSubscriptionJSON } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 12) {
    return NextResponse.json({ error: "Invalid card token" }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const rate = await enforceRateLimit(
      admin,
      `card-test-push:${token}`,
      5,
      600
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Please wait ${rate.retryAfterSeconds}s before testing notifications again.`,
        },
        { status: 429 }
      );
    }

    const view = await getCustomerCardViewByToken(token);
    if (!view) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    const { data: customerRow } = await admin
      .from("customers")
      .select("id, push_enabled, push_subscription")
      .eq("id", view.customer.id)
      .maybeSingle();

    if (
      !customerRow ||
      !customerRow.push_enabled ||
      !customerRow.push_subscription
    ) {
      return NextResponse.json(
        {
          error:
            "Phone notifications are not enabled on a supported device yet.",
        },
        { status: 400 }
      );
    }

    const origin = new URL(request.url).origin;
    const result = await sendWebPushToCustomer({
      admin,
      customer: {
        id: customerRow.id as string,
        push_enabled: Boolean(customerRow.push_enabled),
        push_subscription:
          customerRow.push_subscription as PushSubscriptionJSON,
      },
      type: "announcement",
      payload: {
        title: `${view.shop.name}`,
        body: "Test alert — your phone notifications are working.",
        url: buildCardUrl(view.card.qr_token, origin),
        tag: `test-${Date.now()}`,
      },
    });

    if (result.status !== "sent") {
      return NextResponse.json(
        {
          error:
            result.errorMessage ||
            `Notification delivery ${result.status}. Please try enabling again.`,
          status: result.status,
          expired: result.expired,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, status: result.status });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not send test alert.",
      },
      { status: 500 }
    );
  }
}
