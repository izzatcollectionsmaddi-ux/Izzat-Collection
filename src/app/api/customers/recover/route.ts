import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/sendEmail";
import {
  buildUnsubscribeUrl,
  renderCustomerMagicLinkEmail,
} from "@/lib/email/templates";
import { getPublicAppUrl } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { signCustomerMagicToken } from "@/lib/tokens";
import {
  extractClientIp,
  isValidEmail,
  isValidSlug,
  normalizeEmail,
} from "@/lib/validation";

export async function POST(request: Request) {
  let body: { email?: string; shopSlug?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawEmail = body.email ?? "";
  if (!isValidEmail(rawEmail)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }
  const email = normalizeEmail(rawEmail);
  const shopSlug = body.shopSlug?.trim().toLowerCase() ?? "";

  try {
    const admin = createAdminSupabaseClient();
    const ip = extractClientIp(request.headers);

    const limit = await enforceRateLimit(
      admin,
      `recover:${ip}:${email}`,
      5,
      900
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    let query = admin
      .from("customers")
      .select(
        `
        id,
        name,
        email,
        unsubscribe_token,
        preferred_language,
        cards!inner (
          qr_token
        ),
        shop:shops!inner (
          id,
          name,
          slug
        )
      `
      )
      .ilike("email", email);

    if (shopSlug && isValidSlug(shopSlug)) {
      query = query.eq("shop.slug", shopSlug);
    }

    const { data: matches } = await query.limit(5);
    const origin = getPublicAppUrl(new URL(request.url).origin);

    if (matches && matches.length > 0) {
      for (const row of matches) {
        const cardObj = Array.isArray(row.cards) ? row.cards[0] : row.cards;
        const shopObj = Array.isArray(row.shop) ? row.shop[0] : row.shop;
        if (!cardObj?.qr_token || !shopObj?.name) continue;

        const magicToken = signCustomerMagicToken(cardObj.qr_token, email, 1800);
        const magicUrl = `${origin}/api/customers/magic?token=${encodeURIComponent(
          magicToken
        )}`;
        const unsubscribeUrl = buildUnsubscribeUrl(row.unsubscribe_token, origin);
        const lang = row.preferred_language === "te" ? "te" : "en";

        const rendered = renderCustomerMagicLinkEmail({
          lang,
          customerName: row.name,
          shopName: shopObj.name,
          magicUrl,
          unsubscribeUrl,
        });

        await sendEmail({
          to: email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          unsubscribeUrl,
        });
      }
    }

    // Always return generic success to prevent email enumeration
    return NextResponse.json({
      ok: true,
      message:
        "If a loyalty card exists for this email, we have sent a magic link to open it.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Recovery failed" },
      { status: 500 }
    );
  }
}
