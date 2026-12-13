import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { extractClientIp, isValidEmail, normalizeEmail } from "@/lib/validation";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const rawEmail = body.email ?? "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!isValidEmail(rawEmail) || !password) {
    return NextResponse.json(
      { error: "Please enter both your email and password." },
      { status: 400 }
    );
  }

  const email = normalizeEmail(rawEmail);

  try {
    let admin = null;
    try {
      admin = createAdminSupabaseClient();
    } catch {
      // Fall back to in-memory limiter if service key isn't available
    }

    const ip = extractClientIp(request.headers);
    const [ipLimit, emailLimit] = await Promise.all([
      enforceRateLimit(admin, `owner-login:ip:${ip}`, 15, 900),
      enforceRateLimit(admin, `owner-login:email:${email}`, 8, 900),
    ]);

    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retry = Math.max(
        ipLimit.retryAfterSeconds,
        emailLimit.retryAfterSeconds
      );
      return NextResponse.json(
        {
          error: `Too many login attempts. Please wait ${retry} seconds before trying again.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retry) },
        }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Incorrect email or password. Please try again." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      user: { id: data.user.id, email: data.user.email },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to sign in." },
      { status: 500 }
    );
  }
}
