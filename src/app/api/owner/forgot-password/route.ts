import { NextResponse } from "next/server";
import { getPublicAppUrl } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { extractClientIp, isValidEmail, normalizeEmail } from "@/lib/validation";

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const rawEmail = body.email ?? "";
  if (!isValidEmail(rawEmail)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const email = normalizeEmail(rawEmail);

  try {
    let admin = null;
    try {
      admin = createAdminSupabaseClient();
    } catch {
      // Fallback to in-memory limiter
    }

    const ip = extractClientIp(request.headers);
    const limit = await enforceRateLimit(
      admin,
      `owner-forgot:${ip}:${email}`,
      5,
      900
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${limit.retryAfterSeconds} seconds.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const origin = getPublicAppUrl(new URL(request.url).origin);
    const supabase = await createServerSupabaseClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/owner/reset-password`,
    });

    // Generic success prevents account enumeration
    return NextResponse.json({
      ok: true,
      message:
        "If an owner account matches that email, a reset link has been sent.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not send reset email." },
      { status: 500 }
    );
  }
}
