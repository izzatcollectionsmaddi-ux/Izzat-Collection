import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetInMemoryRateLimitsForTest } from "@/lib/rate-limit";

interface MockShop {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  reward_text: string;
  stamps_required: number;
  whatsapp_link: string | null;
  reminder_email_frequency: "daily" | "weekly";
  daily_email_cap: number;
  allow_self_registration: boolean;
  default_language: string;
}

interface MockCustomer {
  id: string;
  shop_id: string;
  name: string;
  email: string;
  phone: string;
  push_subscription: unknown;
  push_enabled: boolean;
  email_enabled: boolean;
  unsubscribe_token: string;
  preferred_language: string;
  created_at: string;
}

interface MockCard {
  id: string;
  customer_id: string;
  shop_id: string;
  stamp_count: number;
  qr_token: string;
  completed_count: number;
  last_stamp_at: string | null;
}

const mockDb = {
  currentUserId: "owner-1" as string | null,
  shops: [] as MockShop[],
  customers: [] as MockCustomer[],
  cards: [] as MockCard[],
  stampEvents: [] as Array<{ id: string; card_id: string; added_at: string }>,
  redemptions: [] as Array<{ id: string; card_id: string; redeemed_at: string }>,
};

function createQueryBuilder(table: string) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  let pendingInsert: Record<string, unknown> | null = null;
  let pendingUpdate: Record<string, unknown> | null = null;
  let headCountMode = false;

  const getRows = (): Record<string, unknown>[] => {
    if (table === "shops") return mockDb.shops as unknown as Record<string, unknown>[];
    if (table === "customers")
      return mockDb.customers as unknown as Record<string, unknown>[];
    if (table === "cards") return mockDb.cards as unknown as Record<string, unknown>[];
    if (table === "stamp_events")
      return mockDb.stampEvents as unknown as Record<string, unknown>[];
    if (table === "redemptions")
      return mockDb.redemptions as unknown as Record<string, unknown>[];
    return [];
  };

  const applyJoins = (row: Record<string, unknown>) => {
    if (table === "cards") {
      const cu = mockDb.customers.find((c) => c.id === row.customer_id);
      const sh = mockDb.shops.find((s) => s.id === row.shop_id);
      return { ...row, customer: cu ?? null, shop: sh ?? null };
    }
    return { ...row };
  };

  const execute = async () => {
    if (pendingInsert) {
      const newRow: Record<string, unknown> = {
        id: `${table}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        created_at: new Date().toISOString(),
        ...pendingInsert,
      };
      if (table === "customers") {
        const dup = mockDb.customers.find(
          (c) =>
            c.shop_id === newRow.shop_id &&
            c.email.toLowerCase() === String(newRow.email).toLowerCase()
        );
        if (dup) {
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        mockDb.customers.push(newRow as unknown as MockCustomer);
      } else if (table === "cards") {
        mockDb.cards.push(newRow as unknown as MockCard);
      } else if (table === "shops") {
        mockDb.shops.push(newRow as unknown as MockShop);
      }
      return { data: newRow, error: null };
    }

    const matched = getRows().filter((r) => filters.every((fn) => fn(r)));

    if (pendingUpdate) {
      for (const row of matched) {
        Object.assign(row, pendingUpdate);
      }
      return { data: matched.map(applyJoins), error: null };
    }

    if (headCountMode) {
      return { data: null, count: matched.length, error: null };
    }

    return { data: matched.map(applyJoins), error: null };
  };

  const builder = {
    select(_cols?: string, opts?: { count?: string; head?: boolean }) {
      if (opts?.head) headCountMode = true;
      return builder;
    },
    insert(payload: Record<string, unknown>) {
      pendingInsert = payload;
      return builder;
    },
    update(payload: Record<string, unknown>) {
      pendingUpdate = payload;
      return builder;
    },
    delete() {
      return builder;
    },
    eq(col: string, val: unknown) {
      filters.push((r) => r[col] === val);
      return builder;
    },
    ilike(col: string, val: string) {
      filters.push(
        (r) => String(r[col] ?? "").toLowerCase() === val.toLowerCase()
      );
      return builder;
    },
    in(col: string, vals: unknown[]) {
      filters.push((r) => vals.includes(r[col]));
      return builder;
    },
    gte(col: string, val: string) {
      filters.push((r) => String(r[col] ?? "") >= val);
      return builder;
    },
    lt(col: string, val: string) {
      filters.push((r) => String(r[col] ?? "") < val);
      return builder;
    },
    order() {
      return builder;
    },
    limit() {
      return builder;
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
    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?: (value: unknown) => TResult1 | PromiseLike<TResult1>,
      onrejected?: (reason: unknown) => TResult2 | PromiseLike<TResult2>
    ) {
      return execute().then(onfulfilled, onrejected);
    },
  };

  return builder;
}

const mockAdminClient = {
  from(table: string) {
    return createQueryBuilder(table);
  },
  async rpc(fnName: string, params: Record<string, unknown>) {
    if (fnName === "check_rate_limit") {
      return { data: null, error: { message: "use memory fallback" } };
    }
    if (fnName === "record_shop_stamp") {
      const card = mockDb.cards.find((c) => c.id === params.p_card_id);
      if (!card) {
        return { data: [{ status: "not_found" }], error: null };
      }
      const shop = mockDb.shops.find((s) => s.id === card.shop_id);
      if (!shop || shop.owner_id !== params.p_owner_id) {
        return { data: [{ status: "forbidden" }], error: null };
      }
      if (card.stamp_count >= shop.stamps_required) {
        return {
          data: [
            {
              status: "already_full",
              stamp_count: card.stamp_count,
              stamps_required: shop.stamps_required,
              completed_count: card.completed_count,
              cooldown_remaining_seconds: 0,
            },
          ],
          error: null,
        };
      }
      if (card.last_stamp_at) {
        const elapsed = Math.floor(
          (Date.now() - Date.parse(card.last_stamp_at)) / 1000
        );
        const cooldown = Number(params.p_cooldown_seconds ?? 180);
        if (elapsed < cooldown) {
          return {
            data: [
              {
                status: "cooldown",
                stamp_count: card.stamp_count,
                stamps_required: shop.stamps_required,
                completed_count: card.completed_count,
                cooldown_remaining_seconds: cooldown - elapsed,
              },
            ],
            error: null,
          };
        }
      }
      card.stamp_count += 1;
      card.last_stamp_at = new Date().toISOString();
      mockDb.stampEvents.push({
        id: `se-${mockDb.stampEvents.length + 1}`,
        card_id: card.id,
        added_at: card.last_stamp_at,
      });
      return {
        data: [
          {
            status: "stamped",
            stamp_count: card.stamp_count,
            stamps_required: shop.stamps_required,
            completed_count: card.completed_count,
            cooldown_remaining_seconds: 0,
          },
        ],
        error: null,
      };
    }

    if (fnName === "redeem_and_reset_card") {
      const card = mockDb.cards.find((c) => c.id === params.p_card_id);
      if (!card) return { data: [{ status: "not_found" }], error: null };
      const shop = mockDb.shops.find((s) => s.id === card.shop_id);
      if (!shop || shop.owner_id !== params.p_owner_id) {
        return { data: [{ status: "forbidden" }], error: null };
      }
      if (card.stamp_count < shop.stamps_required) {
        return {
          data: [
            {
              status: "not_ready",
              stamp_count: card.stamp_count,
              stamps_required: shop.stamps_required,
              completed_count: card.completed_count,
            },
          ],
          error: null,
        };
      }
      card.stamp_count = 0;
      card.completed_count += 1;
      mockDb.redemptions.push({
        id: `red-${mockDb.redemptions.length + 1}`,
        card_id: card.id,
        redeemed_at: new Date().toISOString(),
      });
      return {
        data: [
          {
            status: "reset",
            stamp_count: card.stamp_count,
            stamps_required: shop.stamps_required,
            completed_count: card.completed_count,
          },
        ],
        error: null,
      };
    }

    return { data: null, error: null };
  },
};

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => mockAdminClient,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      async getUser() {
        if (!mockDb.currentUserId) {
          return { data: { user: null }, error: { message: "No user" } };
        }
        return {
          data: {
            user: {
              id: mockDb.currentUserId,
              email: `${mockDb.currentUserId}@shop.in`,
            },
          },
          error: null,
        };
      },
    },
  }),
}));

import { POST as registerCustomer } from "@/app/api/customers/register/route";
import {
  GET as getCard,
  PATCH as patchCard,
} from "@/app/api/customers/card/[token]/route";
import { GET as listCustomers } from "@/app/api/owner/customers/route";
import { POST as resetCard } from "@/app/api/owner/reset/route";
import { GET as previewScan, POST as postScan } from "@/app/api/owner/scan/route";

describe("Phase 1 end-to-end API flows", () => {
  beforeEach(() => {
    resetInMemoryRateLimitsForTest();
    mockDb.currentUserId = "owner-1";
    mockDb.shops = [
      {
        id: "shop-1",
        owner_id: "owner-1",
        name: "Sri Sai Bakery",
        slug: "sri-sai-bakery",
        logo_url: null,
        reward_text: "Free Chocolate Pastry",
        stamps_required: 5,
        whatsapp_link: null,
        reminder_email_frequency: "weekly",
        daily_email_cap: 100,
        allow_self_registration: true,
        default_language: "en",
      },
      {
        id: "shop-2",
        owner_id: "owner-2",
        name: "Other Shop",
        slug: "other-shop",
        logo_url: null,
        reward_text: "Free Tea",
        stamps_required: 5,
        whatsapp_link: null,
        reminder_email_frequency: "weekly",
        daily_email_cap: 100,
        allow_self_registration: false,
        default_language: "en",
      },
    ];
    mockDb.customers = [];
    mockDb.cards = [];
    mockDb.stampEvents = [];
    mockDb.redemptions = [];
  });

  it("registers a customer with +91 validation, rejects duplicates safely, and opens their card", async () => {
    const badPhoneRes = await registerCustomer(
      new Request("http://localhost/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "1.2.3.4" },
        body: JSON.stringify({
          shopSlug: "sri-sai-bakery",
          name: "Ananya Rao",
          email: "ananya@example.com",
          phone: "12345",
          consent: true,
        }),
      })
    );
    expect(badPhoneRes.status).toBe(400);

    const res = await registerCustomer(
      new Request("http://localhost/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "1.2.3.4" },
        body: JSON.stringify({
          shopSlug: "sri-sai-bakery",
          name: "Ananya Rao",
          email: "Ananya@Example.com",
          phone: "98765 43210",
          consent: true,
          preferredLanguage: "en",
        }),
      })
    );
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created.qrToken).toBeTruthy();
    expect(mockDb.customers[0].phone).toBe("+919876543210");
    expect(mockDb.customers[0].email).toBe("ananya@example.com");

    // Duplicate registration returns 409 without leaking qrToken
    const dupRes = await registerCustomer(
      new Request("http://localhost/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "1.2.3.4" },
        body: JSON.stringify({
          shopSlug: "sri-sai-bakery",
          name: "Someone Else",
          email: "ananya@example.com",
          phone: "9876543211",
          consent: true,
        }),
      })
    );
    expect(dupRes.status).toBe(409);
    const dupBody = await dupRes.json();
    expect(dupBody.qrToken).toBeUndefined();

    // Fetch card view
    const cardRes = await getCard(new Request("http://localhost"), {
      params: Promise.resolve({ token: created.qrToken }),
    });
    expect(cardRes.status).toBe(200);
    const cardView = await cardRes.json();
    expect(cardView.card.stamp_count).toBe(0);
    expect(cardView.shop.name).toBe("Sri Sai Bakery");

    // Update customer preferences
    const patchRes = await patchCard(
      new Request("http://localhost", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ emailEnabled: false }),
      }),
      { params: Promise.resolve({ token: created.qrToken }) }
    );
    expect(patchRes.status).toBe(200);
    const updatedView = await patchRes.json();
    expect(updatedView.customer.email_enabled).toBe(false);
  });

  it("enforces owner authorization, scan cooldown, stamp progression to 5, reset, and customer list", async () => {
    const regRes = await registerCustomer(
      new Request("http://localhost/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "5.6.7.8" },
        body: JSON.stringify({
          shopSlug: "sri-sai-bakery",
          name: "Kiran Kumar",
          email: "kiran@example.com",
          phone: "+919123456789",
          consent: true,
        }),
      })
    );
    const { qrToken } = await regRes.json();

    // Unauthenticated owner blocked
    mockDb.currentUserId = null;
    const unauthScan = await postScan(
      new Request("http://localhost/api/owner/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrToken }),
      })
    );
    expect(unauthScan.status).toBe(401);

    // Different shop owner blocked
    mockDb.currentUserId = "owner-2";
    const crossShopPreview = await previewScan(
      new Request(`http://localhost/api/owner/scan?token=${qrToken}`)
    );
    expect(crossShopPreview.status).toBe(403);

    // Correct owner scans and confirms 1st stamp
    mockDb.currentUserId = "owner-1";
    const previewRes = await previewScan(
      new Request(
        `http://localhost/api/owner/scan?token=${encodeURIComponent(
          `https://app.in/c/${qrToken}`
        )}`
      )
    );
    expect(previewRes.status).toBe(200);
    const previewBody = await previewRes.json();
    expect(previewBody.customerName).toBe("Kiran Kumar");

    const stamp1 = await postScan(
      new Request("http://localhost/api/owner/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrToken }),
      })
    );
    expect(stamp1.status).toBe(200);
    const stamp1Body = await stamp1.json();
    expect(stamp1Body.stampCount).toBe(1);

    // Immediate double scan blocked by cooldown
    const doubleScan = await postScan(
      new Request("http://localhost/api/owner/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrToken }),
      })
    );
    expect(doubleScan.status).toBe(429);
    const doubleBody = await doubleScan.json();
    expect(doubleBody.code).toBe("COOLDOWN");

    // Simulate reaching 5 stamps across visits & try resetting early first
    const card = mockDb.cards[0];
    const earlyReset = await resetCard(
      new Request("http://localhost/api/owner/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardId: card.id }),
      })
    );
    expect(earlyReset.status).toBe(409);

    card.stamp_count = 4;
    card.last_stamp_at = new Date(Date.now() - 200_000).toISOString();

    const stamp5 = await postScan(
      new Request("http://localhost/api/owner/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrToken }),
      })
    );
    expect(stamp5.status).toBe(200);
    const stamp5Body = await stamp5.json();
    expect(stamp5Body.stampCount).toBe(5);
    expect(stamp5Body.unlockedReward).toBe(true);

    // 6th stamp blocked because card is full
    card.last_stamp_at = new Date(Date.now() - 200_000).toISOString();
    const stamp6 = await postScan(
      new Request("http://localhost/api/owner/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrToken }),
      })
    );
    expect(stamp6.status).toBe(409);

    // Reset card logs redemption & sets count back to 0
    const resetRes = await resetCard(
      new Request("http://localhost/api/owner/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardId: card.id }),
      })
    );
    expect(resetRes.status).toBe(200);
    const resetBody = await resetRes.json();
    expect(resetBody.stampCount).toBe(0);
    expect(resetBody.completedCount).toBe(1);
    expect(mockDb.redemptions.length).toBe(1);

    // Owner customer list reflects stats & search
    const listRes = await listCustomers(
      new Request("http://localhost/api/owner/customers?q=kiran")
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.customers).toHaveLength(1);
    expect(listBody.customers[0].completed_count).toBe(1);
    expect(listBody.stats.total_customers).toBe(1);
    expect(listBody.stats.rewards_redeemed).toBe(1);
  });
});
