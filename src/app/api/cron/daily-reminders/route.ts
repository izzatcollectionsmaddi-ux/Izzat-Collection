import { NextResponse } from "next/server";
import { runDailyRemindersCron } from "@/lib/notifications/service";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { timingSafeEqualStrings } from "@/lib/tokens";

function authorizeCronRequest(request: Request): {
  ok: boolean;
  status: number;
  error?: string;
} {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return {
      ok: false,
      status: 500,
      error: "CRON_SECRET environment variable is not configured",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!timingSafeEqualStrings(authHeader, expected)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  return { ok: true, status: 200 };
}

async function handleCron(request: Request) {
  const auth = authorizeCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const admin = createAdminSupabaseClient();
    const origin = new URL(request.url).origin;
    const summary = await runDailyRemindersCron({ admin, origin });
    return NextResponse.json({
      ok: true,
      ...summary,
      ranAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cron execution failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
