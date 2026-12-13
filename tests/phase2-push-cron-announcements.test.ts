import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Customer, Shop } from "@/types/database";

type MockShop = Shop;
type MockCustomer = Customer;

interface MockCard {
  id: string;
  customer_id: string;
  shop_id: string;
  stamp_count: number;
  qr_token: string;
  completed_count: number;
  last_stamp_at: string | null;
}

interface MockAnnouncement {
  id: string;
  shop_id: string;
  title: string;
  message: string;
  push_sent: boolean;
  email_sent: boolean;
  push_sent_count: number;
  email_sent_count: number;
  created_at: string;
}

interface MockLog {
  id: string;
  customer_id: string;
  type: string;
  channel: string;
  status: string;
  error_message: string | null;
  sent_at: string;
}

const pushCalls: Array<{ endpoint: string; payload: Record<string, string> }> = [];
const emailCalls: Array<{ to: string; subject: string; text: string }> = [];
const pushErrorStatusByEndpoint = new Map<string, number>();

const db = {
  currentUserId: "owner-1" as string | null,
  shops: [] as MockShop[],
  customers: [] as MockCustomer[],
  cards: [] as MockCard[],
  announcements: [] as MockAnnouncement[],
  logs: [] as MockLog[],
};

function makeBuilder(table: string) {
  const filters: Array<(r: Record<string, unknown>) => boolean> = [];
  let pendingInsert: Record<string, unknown> | null = null;
  let pendingUpdate: Record<string, unknown> | null = null;
  let headCount = false;

  const rowsFor = (): Record<string, unknown>[] => {
    if (table === "shops") return db.shops as unknown as Record<string, unknown>[];
    if (table === "customers")
      return db.customers as unknown as Record<string, unknown>[];
    if (table === "cards") return db.cards as unknown as Record<string, unknown>[];
    if (table === "announcements")
      return db.announcements as unknown as Record<string, unknown>[];
    if (table === "notification_log")
      return db.logs as unknown as Record<string, unknown>[];
    return [];
  };

  const enrich = (r: Record<string, unknown>) => {
    if (table === "cards") {
      return {
        ...r,
        customer: db.customers.find((c) => c.id === r.customer_id) ?? null,
        shop: db.shops.find((s) => s.id === r.shop_id) ?? null,
      };
    }
    return { ...r };
  };

  const execute = async () => {
    if (pendingInsert) {
      const row: Record<string, unknown> = {
        id: `${table}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
        sent_at: new Date().toISOString(),
        ...pendingInsert,
      };
      if (table === "announcements") db.announcements.push(row as unknown as MockAnnouncement);
      if (table === "notification_log") db.logs.push(row as unknown as MockLog);
      return { data: row, error: null };
    }

    const matched = rowsFor().filter((r) => filters.every((f) => f(r)));
    if (pendingUpdate) {
      for (const m of matched) Object.assign(m, pendingUpdate);
      return { data: matched.map(enrich), error: null };
    }
    if (headCount) {
      return { data: null, count: matched.length, error: null };
    }
    return { data: matched.map(enrich), error: null };
  };

  const b = {
    select(_cols?: string, opts?: { count?: string; head?: boolean }) {
      if (opts?.head) headCount = true;
      return b;
    },
    insert(p: Record<string, unknown>) {
      pendingInsert = p;
      return b;
    },
    update(p: Record<string, unknown>) {
      pendingUpdate = p;
      return b;
    },
    eq(col: string, val: unknown) {
      filters.push((r) => r[col] === val);
      return b;
    },
    in(col: string, vals: unknown[]) {
      filters.push((r) => vals.includes(r[col]));
      return b;
    },
    gte(col: string, val: unknown) {
      filters.push((r) => (r[col] as string | number) >= (val as string | number));
      return b;
    },
    lt(col: string, val: unknown) {
      filters.push((r) => (r[col] as string | number) < (val as string | number));
      return b;
    },
    order() {
      return b;
    },
    limit() {
      return b;
    },
    async maybeSingle() {
      const res = await execute();
      const first = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
      return { data: first, error: res.error };
    },
    async single() {
      const res = await execute();
      const first = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
      return { data: first, error: res.error };
    },
    then<T1 = unknown, T2 = never>(
      onf?: (v: unknown) => T1 | PromiseLike<T1>,
      onr?: (e: unknown) => T2 | PromiseLike<T2>
    ) {
      return execute().then(onf, onr);
    },
  };
  return b;
}

const mockAdmin = {
  from(t: string) {
    return makeBuilder(t);
  },
};

vi.mock("web-push", () => ({
  setVapidDetails: vi.fn(),
  async sendNotification(
    sub: { endpoint: string },
    rawPayload: string
  ) {
    const errCode = pushErrorStatusByEndpoint.get(sub.endpoint);
    if (errCode) {
      const err = new Error(`Push failed ${errCode}`) as Error & {
        statusCode: number;
      };
      err.statusCode = errCode;
      throw err;
    }
    pushCalls.push({
      endpoint: sub.endpoint,
      payload: JSON.parse(rawPayload),
    });
  },
}));

vi.mock("@/lib/email/sendEmail", () => ({
  async sendEmail(input: { to: string; subject: string; text: string }) {
    emailCalls.push({
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
    return { ok: true, provider: "console", messageId: "mock-1" };
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => mockAdmin,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      async getUser() {
        if (!db.currentUserId) return { data: { user: null }, error: { message: "No" } };
        return {
          data: { user: { id: db.currentUserId, email: "owner@shop.in" } },
          error: null,
        };
      },
    },
  }),
}));

import { GET as runCron } from "@/app/api/cron/daily-reminders/route";
import { POST as sendAnnouncement } from "@/app/api/owner/announcements/route";
import { dispatchStampNotifications } from "@/lib/notifications/hooks";
import { runDailyRemindersCron } from "@/lib/notifications/service";

describe("Phase 2: Web Push, Daily Reminder Cron, and Announcements", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "BTestPublicKey123";
    process.env.VAPID_PRIVATE_KEY = "TestPrivateKey123";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";
    process.env.CRON_SECRET = "super-secret-cron-token-123";
    process.env.NEXT_PUBLIC_APP_URL = "https://shopcard.in";

    pushCalls.length = 0;
    emailCalls.length = 0;
    pushErrorStatusByEndpoint.clear();

    db.currentUserId = "owner-1";
    db.shops = [
      {
        id: "shop-1",
        owner_id: "owner-1",
        name: "Charminar Chai",
        slug: "charminar-chai",
        logo_url: null,
        reward_text: "Free Irani Chai",
        stamps_required: 5,
        whatsapp_link: null,
        reminder_email_frequency: "weekly",
        daily_email_cap: 100,
        allow_self_registration: false,
        default_language: "en",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    db.customers = [
      {
        id: "cust-1",
        shop_id: "shop-1",
        name: "Ravi",
        email: "ravi@example.com",
        phone: "+919876543210",
        push_enabled: true,
        push_subscription: {
          endpoint: "https://push.example.com/sub-1",
          keys: { p256dh: "p1", auth: "a1" },
        },
        email_enabled: true,
        unsubscribe_token: "unsub-1",
        preferred_language: "en",
        created_at: new Date().toISOString(),
      },
      {
        id: "cust-2",
        shop_id: "shop-1",
        name: "Lakshmi",
        email: "lakshmi@example.com",
        phone: "+919876543211",
        push_enabled: true,
        push_subscription: {
          endpoint: "https://push.example.com/sub-gone",
          keys: { p256dh: "p2", auth: "a2" },
        },
        email_enabled: false,
        unsubscribe_token: "unsub-2",
        preferred_language: "en",
        created_at: new Date().toISOString(),
      },
      {
        id: "cust-full",
        shop_id: "shop-1",
        name: "Arjun",
        email: "arjun@example.com",
        phone: "+919876543212",
        push_enabled: true,
        push_subscription: {
          endpoint: "https://push.example.com/sub-full",
          keys: { p256dh: "p3", auth: "a3" },
        },
        email_enabled: true,
        unsubscribe_token: "unsub-3",
        preferred_language: "en",
        created_at: new Date().toISOString(),
      },
    ];
    db.cards = [
      {
        id: "card-1",
        customer_id: "cust-1",
        shop_id: "shop-1",
        stamp_count: 1,
        qr_token: "qr-cust-1-abcdef123456",
        completed_count: 0,
        last_stamp_at: null,
      },
      {
        id: "card-2",
        customer_id: "cust-2",
        shop_id: "shop-1",
        stamp_count: 4,
        qr_token: "qr-cust-2-abcdef123456",
        completed_count: 1,
        last_stamp_at: null,
      },
      {
        id: "card-full",
        customer_id: "cust-full",
        shop_id: "shop-1",
        stamp_count: 5,
        qr_token: "qr-cust-full-abcdef12",
        completed_count: 0,
        last_stamp_at: null,
      },
    ];
    db.announcements = [];
    db.logs = [];
  });

  it("sends instant push on stamp added and push + email when reward is unlocked", async () => {
    const res3 = await dispatchStampNotifications({
      admin: mockAdmin as never,
      shop: db.shops[0],
      customer: db.customers[0],
      stampCount: 3,
      stampsRequired: 5,
    });
    expect(res3.pushSent).toBe(true);
    expect(res3.emailSent).toBe(false);
    expect(pushCalls[0].payload.body).toContain("3/5 stamps");

    // 5/5 reward unlocked sends both push and email with unsubscribe link
    const res5 = await dispatchStampNotifications({
      admin: mockAdmin as never,
      shop: db.shops[0],
      customer: db.customers[0],
      stampCount: 5,
      stampsRequired: 5,
    });
    expect(res5.pushSent).toBe(true);
    expect(res5.emailSent).toBe(true);
    expect(emailCalls).toHaveLength(1);
    expect(emailCalls[0].text).toContain("Free Irani Chai");
    expect(emailCalls[0].text).toContain("/unsubscribe?token=unsub-1");
  });

  it("enforces CRON_SECRET auth on daily reminders route", async () => {
    const badReq = await runCron(
      new Request("http://localhost/api/cron/daily-reminders", {
        headers: { authorization: "Bearer wrong-secret" },
      })
    );
    expect(badReq.status).toBe(401);

    const okReq = await runCron(
      new Request("http://localhost/api/cron/daily-reminders", {
        headers: { authorization: "Bearer super-secret-cron-token-123" },
      })
    );
    expect(okReq.status).toBe(200);
    const body = await okReq.json();
    expect(body.ok).toBe(true);
  });

  it("sends daily reminders for 1-4 stamps, prunes 410 subscriptions, skips already notified today, and enforces weekly email cadence", async () => {
    // Prior announcement on the same day must NOT block today's scheduled daily reminder
    db.logs.push({
      id: "log-ann-1",
      customer_id: "cust-1",
      type: "announcement",
      channel: "email",
      status: "sent",
      error_message: null,
      sent_at: new Date().toISOString(),
    });

    // Sub 2 returns 410 Gone -> must be cleaned up automatically
    pushErrorStatusByEndpoint.set("https://push.example.com/sub-gone", 410);

    const firstRun = await runDailyRemindersCron({
      admin: mockAdmin as never,
      origin: "https://shopcard.in",
    });

    // Only card-1 (1 stamp) and card-2 (4 stamps) are eligible; card-full (5 stamps) excluded!
    expect(firstRun.eligibleCards).toBe(2);
    expect(firstRun.pushSent).toBe(1);
    expect(firstRun.emailSent).toBe(1);
    expect(firstRun.expiredSubscriptionsRemoved).toBe(1);

    // cust-1 message has dynamic remaining count = 4
    expect(pushCalls[0].payload.body).toContain(
      "4 purchases remaining to get your free Free Irani Chai at Charminar Chai"
    );

    // cust-2 expired subscription removed from customer row
    expect(db.customers[1].push_enabled).toBe(false);
    expect(db.customers[1].push_subscription).toBeNull();

    // Running again on the same day skips anyone already notified today
    const sameDayRun = await runDailyRemindersCron({
      admin: mockAdmin as never,
      origin: "https://shopcard.in",
    });
    expect(sameDayRun.pushSent).toBe(0);
    expect(sameDayRun.emailSent).toBe(0);
    expect(sameDayRun.skippedAlreadyNotifiedToday).toBe(1);

    // 2 days later: push goes out again, but weekly email is skipped!
    const twoDaysLater = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const twoDaysRun = await runDailyRemindersCron({
      admin: mockAdmin as never,
      origin: "https://shopcard.in",
      now: twoDaysLater,
    });
    expect(twoDaysRun.pushSent).toBe(1);
    expect(twoDaysRun.emailSent).toBe(0);
    expect(twoDaysRun.skippedWeeklyCadence).toBe(1);
  });

  it("broadcasts announcements to opted-in push & email subscribers and cleans expired subscriptions", async () => {
    pushErrorStatusByEndpoint.set("https://push.example.com/sub-gone", 404);

    const res = await sendAnnouncement(
      new Request("http://localhost/api/owner/announcements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Happy Dasara!",
          message: "Special festive discount today at Charminar Chai.",
          sendEmailChannel: true,
        }),
      })
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.pushSentCount).toBe(2); // cust-1 & cust-full
    expect(body.emailSentCount).toBe(2); // cust-1 & cust-full (cust-2 has email_enabled=false)
    expect(body.expiredSubscriptionsRemoved).toBe(1);
    expect(db.announcements[0].push_sent).toBe(true);
    expect(db.announcements[0].email_sent).toBe(true);
    expect(db.customers[1].push_enabled).toBe(false);
  });
});
