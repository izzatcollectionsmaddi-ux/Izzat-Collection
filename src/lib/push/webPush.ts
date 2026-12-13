import { sendNotification, setVapidDetails } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getVapidConfig } from "@/lib/env";
import type {
  Customer,
  NotificationStatus,
  NotificationType,
  PushSubscriptionJSON,
} from "@/types/database";

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
  icon?: string;
  badge?: string;
  tag?: string;
}

export interface WebPushSendResult {
  status: NotificationStatus;
  expired: boolean;
  errorMessage?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  const cfg = getVapidConfig();
  if (!cfg) return false;
  if (!vapidConfigured) {
    setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
    vapidConfigured = true;
  }
  return true;
}

export async function logNotification(
  admin: SupabaseClient,
  entry: {
    customerId: string;
    type: NotificationType;
    channel: "push" | "email";
    status: NotificationStatus;
    errorMessage?: string | null;
  }
): Promise<void> {
  try {
    await admin.from("notification_log").insert({
      customer_id: entry.customerId,
      type: entry.type,
      channel: entry.channel,
      status: entry.status,
      error_message: entry.errorMessage ?? null,
    });
  } catch {
    // Avoid throwing from telemetry writes
  }
}

export async function sendWebPushToCustomer(params: {
  admin: SupabaseClient;
  customer: Pick<Customer, "id" | "push_enabled" | "push_subscription">;
  payload: WebPushPayload;
  type: NotificationType;
}): Promise<WebPushSendResult> {
  const { admin, customer, payload, type } = params;

  if (!customer.push_enabled || !customer.push_subscription) {
    return { status: "skipped", expired: false };
  }

  if (!ensureVapidConfigured()) {
    await logNotification(admin, {
      customerId: customer.id,
      type,
      channel: "push",
      status: "skipped",
      errorMessage: "VAPID keys not configured",
    });
    return {
      status: "skipped",
      expired: false,
      errorMessage: "VAPID keys not configured",
    };
  }

  const sub = customer.push_subscription as PushSubscriptionJSON;

  try {
    await sendNotification(sub, JSON.stringify(payload), {
      TTL: 86400,
      urgency: "high",
    });
    await logNotification(admin, {
      customerId: customer.id,
      type,
      channel: "push",
      status: "sent",
    });
    return { status: "sent", expired: false };
  } catch (err: unknown) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    const errorMessage =
      err instanceof Error ? err.message : "Push delivery failed";

    // Remove dead subscriptions returning 404 or 410
    if (statusCode === 404 || statusCode === 410) {
      await admin
        .from("customers")
        .update({ push_subscription: null, push_enabled: false })
        .eq("id", customer.id);

      await logNotification(admin, {
        customerId: customer.id,
        type,
        channel: "push",
        status: "expired",
        errorMessage: `Subscription expired (${statusCode})`,
      });
      return { status: "expired", expired: true, errorMessage };
    }

    await logNotification(admin, {
      customerId: customer.id,
      type,
      channel: "push",
      status: "failed",
      errorMessage,
    });
    return { status: "failed", expired: false, errorMessage };
  }
}
