import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isValidSlug } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "Invalid shop slug" }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: shop, error } = await admin
      .from("shops")
      .select(
        "id, name, slug, logo_url, reward_text, stamps_required, whatsapp_link, default_language, allow_self_registration"
      )
      .eq("slug", slug.trim().toLowerCase())
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Unable to load shop" },
        { status: 500 }
      );
    }
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    return NextResponse.json({ shop });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
