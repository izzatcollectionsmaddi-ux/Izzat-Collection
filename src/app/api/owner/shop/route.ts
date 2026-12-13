import { NextResponse } from "next/server";
import { getAuthenticatedOwnerContext } from "@/lib/owner/auth";
import {
  isValidSlug,
  slugifyShopName,
  validateLogoUrl,
  validateWhatsAppLink,
} from "@/lib/validation";

function parseShopInput(body: Record<string, unknown>, isCreate: boolean) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const rawSlug =
    typeof body.slug === "string" && body.slug.trim()
      ? body.slug.trim().toLowerCase()
      : slugifyShopName(name);
  const rewardText =
    typeof body.reward_text === "string" ? body.reward_text.trim() : "";
  const stampsRequired =
    typeof body.stamps_required === "number"
      ? Math.round(body.stamps_required)
      : Number.parseInt(String(body.stamps_required ?? "5"), 10);
  const logoCheck = validateLogoUrl(
    typeof body.logo_url === "string" ? body.logo_url : null
  );
  const whatsappCheck = validateWhatsAppLink(
    typeof body.whatsapp_link === "string" ? body.whatsapp_link : null
  );
  const reminderFrequency =
    body.reminder_email_frequency === "weekly" ? "weekly" : "daily";
  const dailyEmailCap = Number.parseInt(
    String(body.daily_email_cap ?? "100"),
    10
  );
  const allowSelfRegistration = Boolean(body.allow_self_registration);

  if (isCreate && name.length < 2) {
    return { error: "Shop name must be at least 2 characters." };
  }
  if (name && (name.length < 2 || name.length > 100)) {
    return { error: "Shop name must be between 2 and 100 characters." };
  }
  if ((isCreate || body.slug !== undefined) && !isValidSlug(rawSlug)) {
    return {
      error:
        "Shop URL slug must contain only lowercase letters, numbers, and hyphens (2-60 chars).",
    };
  }
  if (isCreate && rewardText.length < 2) {
    return { error: "Please specify what free reward item customers earn." };
  }
  if (rewardText && (rewardText.length < 2 || rewardText.length > 120)) {
    return { error: "Reward text must be between 2 and 120 characters." };
  }
  if (
    !Number.isFinite(stampsRequired) ||
    stampsRequired < 1 ||
    stampsRequired > 20
  ) {
    return { error: "Stamps required must be between 1 and 20." };
  }
  if (!logoCheck.valid) {
    return { error: "Logo URL must be a valid https:// URL or relative path." };
  }
  if (!whatsappCheck.valid) {
    return {
      error:
        "WhatsApp link must be a valid https://chat.whatsapp.com, whatsapp.com/channel, or wa.me URL.",
    };
  }
  if (
    !Number.isFinite(dailyEmailCap) ||
    dailyEmailCap < 1 ||
    dailyEmailCap > 10000
  ) {
    return { error: "Daily email cap must be between 1 and 10,000." };
  }

  return {
    data: {
      name,
      slug: rawSlug,
      reward_text: rewardText,
      stamps_required: stampsRequired,
      logo_url: logoCheck.normalized,
      whatsapp_link: whatsappCheck.normalized,
      reminder_email_frequency: reminderFrequency,
      daily_email_cap: dailyEmailCap,
      default_language: "en",
      allow_self_registration: allowSelfRegistration,
    },
  };
}

export async function GET() {
  const ctx = await getAuthenticatedOwnerContext();
  if (!ctx.ok) return ctx.response;
  return NextResponse.json({
    user: { id: ctx.data.user.id, email: ctx.data.user.email },
    shop: ctx.data.shop,
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerContext();
  if (!ctx.ok) return ctx.response;

  if (ctx.data.shop) {
    return NextResponse.json(
      { error: "You already have a shop. Use PATCH to update settings." },
      { status: 409 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseShopInput(body, true);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data: created, error } = await ctx.data.admin
    .from("shops")
    .insert({
      owner_id: ctx.data.user.id,
      ...parsed.data,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "That shop slug is already taken. Try another slug." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create shop" },
      { status: 500 }
    );
  }

  return NextResponse.json({ shop: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerContext();
  if (!ctx.ok) return ctx.response;

  if (!ctx.data.shop) {
    return NextResponse.json(
      { error: "No shop found. Create your shop first." },
      { status: 404 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const merged: Record<string, unknown> = {
    name: body.name ?? ctx.data.shop.name,
    slug: body.slug ?? ctx.data.shop.slug,
    reward_text: body.reward_text ?? ctx.data.shop.reward_text,
    stamps_required: body.stamps_required ?? ctx.data.shop.stamps_required,
    logo_url:
      body.logo_url !== undefined ? body.logo_url : ctx.data.shop.logo_url,
    whatsapp_link:
      body.whatsapp_link !== undefined
        ? body.whatsapp_link
        : ctx.data.shop.whatsapp_link,
    reminder_email_frequency:
      body.reminder_email_frequency ?? ctx.data.shop.reminder_email_frequency,
    daily_email_cap: body.daily_email_cap ?? ctx.data.shop.daily_email_cap,
    allow_self_registration:
      body.allow_self_registration !== undefined
        ? body.allow_self_registration
        : ctx.data.shop.allow_self_registration,
  };

  const parsed = parseShopInput(merged, false);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data: updated, error } = await ctx.data.admin
    .from("shops")
    .update(parsed.data)
    .eq("id", ctx.data.shop.id)
    .eq("owner_id", ctx.data.user.id)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "That shop slug is already taken." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update shop settings" },
      { status: 500 }
    );
  }

  return NextResponse.json({ shop: updated });
}
