import { NextResponse } from "next/server";
import { getCustomerCardViewByToken } from "@/lib/cards";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { PushSubscriptionJSON } from "@/types/database";

function isValidPushSubscription(sub: unknown): sub is PushSubscriptionJSON {
  if (!sub || typeof sub !== "object") return false;
  const candidate = sub as Partial<PushSubscriptionJSON>;
  return (
    typeof candidate.endpoint === "string" &&
    candidate.endpoint.startsWith("https://") &&
    Boolean(candidate.keys?.p256dh) &&
    Boolean(candidate.keys?.auth)
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 12) {
    return NextResponse.json({ error: "Invalid card token" }, { status: 400 });
  }

  try {
    const view = await getCustomerCardViewByToken(token);
    if (!view) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }
    return NextResponse.json(view);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load card" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 12) {
    return NextResponse.json({ error: "Invalid card token" }, { status: 400 });
  }

  let body: {
    pushEnabled?: boolean;
    emailEnabled?: boolean;
    pushSubscription?: PushSubscriptionJSON | null;
    preferredLanguage?: string;
    unsubscribeAll?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: card } = await admin
      .from("cards")
      .select("customer_id")
      .eq("qr_token", token)
      .maybeSingle();

    if (!card) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};

    if (body.unsubscribeAll) {
      updates.push_enabled = false;
      updates.email_enabled = false;
      updates.push_subscription = null;
    } else {
      if (typeof body.emailEnabled === "boolean") {
        updates.email_enabled = body.emailEnabled;
      }
      if (typeof body.pushEnabled === "boolean") {
        updates.push_enabled = body.pushEnabled;
        if (!body.pushEnabled) {
          updates.push_subscription = null;
        }
      }
      if (body.pushSubscription !== undefined) {
        if (body.pushSubscription === null) {
          updates.push_subscription = null;
          updates.push_enabled = false;
        } else if (isValidPushSubscription(body.pushSubscription)) {
          updates.push_subscription = body.pushSubscription;
          updates.push_enabled = true;
        } else {
          return NextResponse.json(
            { error: "Invalid push subscription payload" },
            { status: 400 }
          );
        }
      }
      if (body.preferredLanguage === "en" || body.preferredLanguage === "te") {
        updates.preferred_language = body.preferredLanguage;
      }
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await admin
        .from("customers")
        .update(updates)
        .eq("id", card.customer_id);

      if (updateError) {
        return NextResponse.json(
          { error: "Failed to update preferences" },
          { status: 500 }
        );
      }
    }

    const updatedView = await getCustomerCardViewByToken(token);
    return NextResponse.json(updatedView);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
