import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!token || token.length < 12) {
    return NextResponse.json({ error: "Invalid unsubscribe token" }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: customer, error } = await admin
      .from("customers")
      .select(
        `
        id,
        name,
        email_enabled,
        push_enabled,
        shop:shops!inner ( name )
      `
      )
      .eq("unsubscribe_token", token)
      .maybeSingle();

    if (error || !customer) {
      return NextResponse.json({ error: "Token not found" }, { status: 404 });
    }

    const shop = Array.isArray(customer.shop) ? customer.shop[0] : customer.shop;
    return NextResponse.json({
      name: customer.name,
      shopName: shop?.name ?? "Shop",
      emailEnabled: customer.email_enabled,
      pushEnabled: customer.push_enabled,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("token")?.trim() ?? "";
  let mode: "email" | "all" | "resubscribe" = "email";

  if (!token) {
    try {
      const body = (await request.json()) as {
        token?: string;
        mode?: "email" | "all" | "resubscribe";
      };
      token = body.token?.trim() ?? "";
      if (body.mode === "all" || body.mode === "resubscribe") {
        mode = body.mode;
      }
    } catch {
      // Allow RFC 8058 one-click POST with query token & form body
    }
  } else {
    try {
      const text = await request.text();
      if (text.includes("{")) {
        const parsed = JSON.parse(text) as { mode?: "email" | "all" | "resubscribe" };
        if (parsed.mode === "all" || parsed.mode === "resubscribe") {
          mode = parsed.mode;
        }
      }
    } catch {
      // Ignore empty/form body
    }
  }

  if (!token || token.length < 12) {
    return NextResponse.json({ error: "Invalid unsubscribe token" }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: customer } = await admin
      .from("customers")
      .select("id")
      .eq("unsubscribe_token", token)
      .maybeSingle();

    if (!customer) {
      return NextResponse.json({ error: "Token not found" }, { status: 404 });
    }

    const updates =
      mode === "resubscribe"
        ? { email_enabled: true }
        : mode === "all"
          ? { email_enabled: false, push_enabled: false, push_subscription: null }
          : { email_enabled: false };

    const { error: updateErr } = await admin
      .from("customers")
      .update(updates)
      .eq("id", customer.id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to update subscription" },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, mode, ...updates });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
