import { NextResponse } from "next/server";
import { runDailyRemindersCron } from "@/lib/notifications/service";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const rate = await enforceRateLimit(
    admin,
    `owner-manual-reminders:${shop.id}`,
    6,
    3600
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Daily reminders can only be triggered a few times per hour. Try again in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  try {
    const origin = new URL(request.url).origin;
    const summary = await runDailyRemindersCron({
      admin,
      origin,
      shopId: shop.id,
    });
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not send daily reminders.",
      },
      { status: 500 }
    );
  }
}
