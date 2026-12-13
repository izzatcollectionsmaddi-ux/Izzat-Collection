import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { generateQrToken, generateUnsubscribeToken } from "@/lib/tokens";
import {
  extractClientIp,
  isValidSlug,
  validateCustomerFields,
} from "@/lib/validation";

export async function POST(request: Request) {
  let body: {
    shopSlug?: string;
    name?: string;
    email?: string;
    phone?: string;
    consent?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const shopSlug = body.shopSlug?.trim().toLowerCase() ?? "";
  const consent = Boolean(body.consent);

  if (!isValidSlug(shopSlug)) {
    return NextResponse.json({ error: "Invalid shop link" }, { status: 400 });
  }

  const validated = validateCustomerFields({
    name: body.name,
    email: body.email,
    phone: body.phone,
  });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { name, email: normalizedEmail, phone: normalizedPhone } = validated;

  try {
    const admin = createAdminSupabaseClient();
    const clientIp = extractClientIp(request.headers);

    const ipLimit = await enforceRateLimit(
      admin,
      `register:ip:${clientIp}`,
      20,
      3600
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many registration attempts. Please try again in ${ipLimit.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    const { data: shop, error: shopError } = await admin
      .from("shops")
      .select("id, name, slug, allow_self_registration")
      .eq("slug", shopSlug)
      .maybeSingle();

    if (shopError) {
      return NextResponse.json(
        { error: "Failed to look up shop" },
        { status: 500 }
      );
    }
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }
    if (!shop.allow_self_registration) {
      return NextResponse.json(
        {
          errorCode: "SELF_REGISTRATION_DISABLED",
          error: "Please ask the shop to create your card.",
        },
        { status: 403 }
      );
    }

    // Check existing customer by (shop_id, email) or (shop_id, phone) without leaking card tokens
    const [{ data: existingEmail }, { data: existingPhone }] = await Promise.all([
      admin
        .from("customers")
        .select("id")
        .eq("shop_id", shop.id)
        .ilike("email", normalizedEmail)
        .maybeSingle(),
      admin
        .from("customers")
        .select("id")
        .eq("shop_id", shop.id)
        .eq("phone", normalizedPhone)
        .maybeSingle(),
    ]);

    if (existingEmail || existingPhone) {
      return NextResponse.json(
        {
          errorCode: "ALREADY_REGISTERED",
          error: existingEmail
            ? "You already have a loyalty card at this shop with this email."
            : "A loyalty card with this phone number already exists at this shop.",
        },
        { status: 409 }
      );
    }

    const unsubscribeToken = generateUnsubscribeToken();
    const qrToken = generateQrToken();

    const { data: customer, error: customerError } = await admin
      .from("customers")
      .insert({
        shop_id: shop.id,
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        push_enabled: false,
        email_enabled: consent,
        unsubscribe_token: unsubscribeToken,
        preferred_language: "en",
      })
      .select("id")
      .single();

    if (customerError || !customer) {
      if (customerError?.code === "23505") {
        return NextResponse.json(
          {
            errorCode: "ALREADY_REGISTERED",
            error: "You already have a loyalty card at this shop.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Could not register customer" },
        { status: 500 }
      );
    }

    const { data: card, error: cardError } = await admin
      .from("cards")
      .insert({
        customer_id: customer.id,
        shop_id: shop.id,
        stamp_count: 0,
        qr_token: qrToken,
        completed_count: 0,
      })
      .select("id, qr_token")
      .single();

    if (cardError || !card) {
      await admin.from("customers").delete().eq("id", customer.id);
      return NextResponse.json(
        { error: "Could not create loyalty card" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        qrToken: card.qr_token,
        cardUrl: `/c/${card.qr_token}`,
        customerId: customer.id,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
