import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { verifyCustomerMagicToken } from "@/lib/tokens";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const verified = verifyCustomerMagicToken(token);

  if (!verified) {
    return NextResponse.redirect(
      new URL("/recover?error=expired", url.origin)
    );
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: card } = await admin
      .from("cards")
      .select("qr_token")
      .eq("qr_token", verified.qrToken)
      .maybeSingle();

    if (!card) {
      return NextResponse.redirect(
        new URL("/recover?error=not_found", url.origin)
      );
    }

    return NextResponse.redirect(
      new URL(`/c/${encodeURIComponent(card.qr_token)}`, url.origin)
    );
  } catch {
    return NextResponse.redirect(
      new URL("/recover?error=failed", url.origin)
    );
  }
}
