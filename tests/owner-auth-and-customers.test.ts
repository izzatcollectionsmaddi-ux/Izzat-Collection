import { NextRequest } from "next/server";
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

const mockState = {
  currentUserId: "owner-1" as string | null,
  currentUserEmail: "",
  expectedAuthEmail: "",
  expectedAuthSecret: "",
  resetPasswordCalls: [] as Array<{ email: string; redirectTo: string }>,
  updatedSecrets: [] as string[],
  sentEmails: [] as Array<{ to: string; subject: string; text: string }>,
  shops: [] as MockShop[],
  customers: [] as MockCustomer[],
  cards: [] as MockCard[],
};

function createQueryBuilder(table: string) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  let pendingInsert: Record<string, unknown> | null = null;
  let pendingUpdate: Record<string, unknown> | null = null;
  let pendingDelete = false;

  const getRows = (): Record<string, unknown>[] => {
    if (table === "shops") return mockState.shops as unknown as Record<string, unknown>[];
    if (table === "customers") {
      return mockState.customers as unknown as Record<string, unknown>[];
    }
    if (table === "cards") return mockState.cards as unknown as Record<string, unknown>[];
    return [];
  };

  const setRows = (nextRows: Record<string, unknown>[]) => {
    if (table === "shops") mockState.shops = nextRows as unknown as MockShop[];
    if (table === "customers") {
      mockState.customers = nextRows as unknown as MockCustomer[];
    }
    if (table === "cards") mockState.cards = nextRows as unknown as MockCard[];
  };

  const applyJoins = (row: Record<string, unknown>) => {
    if (table === "cards") {
      const cu = mockState.customers.find((c) => c.id === row.customer_id);
      const sh = mockState.shops.find((s) => s.id === row.shop_id);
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
        const dup = mockState.customers.find(
          (c) =>
            c.shop_id === newRow.shop_id &&
            (c.email.toLowerCase() === String(newRow.email).toLowerCase() ||
              c.phone === String(newRow.phone))
        );
        if (dup) {
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        mockState.customers.push(newRow as unknown as MockCustomer);
      } else if (table === "cards") {
        mockState.cards.push(newRow as unknown as MockCard);
      } else if (table === "shops") {
        mockState.shops.push(newRow as unknown as MockShop);
      }
      return { data: newRow, error: null };
    }

    const rows = getRows();
    const matched = rows.filter((r) => filters.every((fn) => fn(r)));

    if (pendingDelete) {
      const matchedIds = new Set(matched.map((r) => r.id));
      setRows(rows.filter((r) => !matchedIds.has(r.id)));
      if (table === "customers") {
        mockState.cards = mockState.cards.filter(
          (card) => !matchedIds.has(card.customer_id)
        );
      }
      return { data: matched, error: null };
    }

    if (pendingUpdate) {
      for (const row of matched) {
        Object.assign(row, pendingUpdate);
      }
      return { data: matched.map(applyJoins), error: null };
    }

    return { data: matched.map(applyJoins), error: null };
  };

  const builder = {
    select() {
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
      pendingDelete = true;
      return builder;
    },
    eq(col: string, val: unknown) {
      filters.push((r) => r[col] === val);
      return builder;
    },
    neq(col: string, val: unknown) {
      filters.push((r) => r[col] !== val);
      return builder;
    },
    ilike(col: string, val: string) {
      filters.push(
        (r) => String(r[col] ?? "").toLowerCase() === val.toLowerCase()
      );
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
  async rpc() {
    return { data: null, error: { message: "use memory fallback" } };
  },
};

function createAuthMock() {
  return {
    async getUser() {
      if (!mockState.currentUserId) {
        return { data: { user: null }, error: { message: "No user" } };
      }
      return {
        data: {
          user: {
            id: mockState.currentUserId,
            email: mockState.currentUserEmail,
          },
        },
        error: null,
      };
    },
    async signInWithPassword(input: { email: string; password: string }) {
      if (
        input.email !== mockState.expectedAuthEmail ||
        input.password !== mockState.expectedAuthSecret
      ) {
        return {
          data: { user: null, session: null },
          error: { message: "Invalid login credentials" },
        };
      }
      mockState.currentUserId = "owner-1";
      mockState.currentUserEmail = input.email;
      return {
        data: {
          user: { id: "owner-1", email: input.email },
          session: { access_token: "mock-session" },
        },
        error: null,
      };
    },
    async resetPasswordForEmail(email: string, opts?: { redirectTo?: string }) {
      mockState.resetPasswordCalls.push({
        email,
        redirectTo: opts?.redirectTo ?? "",
      });
      return { data: {}, error: null };
    },
    async updateUser(input: { password?: string }) {
      if (!mockState.currentUserId) {
        return { data: { user: null }, error: { message: "Unauthorized" } };
      }
      if (input.password) {
        mockState.updatedSecrets.push(input.password);
      }
      return {
        data: {
          user: {
            id: mockState.currentUserId,
            email: mockState.currentUserEmail,
          },
        },
        error: null,
      };
    },
  };
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => mockAdminClient,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: createAuthMock(),
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: createAuthMock(),
  }),
}));

vi.mock("@/lib/email/sendEmail", () => ({
  sendEmail: async (payload: { to: string; subject: string; text: string }) => {
    mockState.sentEmails.push({
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });
    return { ok: true, id: "mock-email-1", provider: "console" };
  },
}));

import { proxy } from "@/proxy";
import { POST as registerCustomer } from "@/app/api/customers/register/route";
import { POST as createOwnerCustomer } from "@/app/api/owner/customers/route";
import {
  DELETE as deleteOwnerCustomer,
  PATCH as patchOwnerCustomer,
} from "@/app/api/owner/customers/[customerId]/route";
import { POST as sendCustomerCardEmail } from "@/app/api/owner/customers/[customerId]/send-card/route";
import { POST as forgotPassword } from "@/app/api/owner/forgot-password/route";
import { POST as ownerLogin } from "@/app/api/owner/login/route";
import { POST as ownerPasswordUpdate } from "@/app/api/owner/password/route";
import { GET as getPublicShop } from "@/app/api/public/shops/[slug]/route";

function makeDynamicTestInput(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-A9!`;
}

describe("Owner-only protection, password auth, and owner customer card management", () => {
  beforeEach(() => {
    resetInMemoryRateLimitsForTest();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "mock-anon-key";

    const runId = Math.random().toString(36).slice(2, 8);
    mockState.currentUserId = "owner-1";
    mockState.expectedAuthEmail = `merchant-${runId}@example.test`;
    mockState.currentUserEmail = mockState.expectedAuthEmail;
    mockState.expectedAuthSecret = makeDynamicTestInput("owner-secret");
    mockState.resetPasswordCalls = [];
    mockState.updatedSecrets = [];
    mockState.sentEmails = [];

    mockState.shops = [
      {
        id: "shop-1",
        owner_id: "owner-1",
        name: "Charminar Boutique",
        slug: "charminar-boutique",
        logo_url: null,
        reward_text: "Free Cotton Dupatta",
        stamps_required: 5,
        whatsapp_link: null,
        reminder_email_frequency: "weekly",
        daily_email_cap: 100,
        allow_self_registration: false,
        default_language: "en",
      },
      {
        id: "shop-2",
        owner_id: "owner-2",
        name: "Second Shop",
        slug: "second-shop",
        logo_url: null,
        reward_text: "Free Coffee",
        stamps_required: 5,
        whatsapp_link: null,
        reminder_email_frequency: "weekly",
        daily_email_cap: 100,
        allow_self_registration: true,
        default_language: "en",
      },
    ];
    mockState.customers = [];
    mockState.cards = [];
  });

  it("enforces owner-only route protection in proxy and API routes", async () => {
    mockState.currentUserId = null;

    const unauthOwnerRoot = await proxy(
      new NextRequest("http://localhost:3000/owner")
    );
    expect(unauthOwnerRoot.status).toBe(307);
    expect(unauthOwnerRoot.headers.get("location")).toBe(
      "http://localhost:3000/owner/login"
    );

    const unauthDashboard = await proxy(
      new NextRequest("http://localhost:3000/owner/dashboard")
    );
    expect(unauthDashboard.status).toBe(307);
    expect(unauthDashboard.headers.get("location")).toBe(
      "http://localhost:3000/owner/login"
    );

    const unauthReset = await proxy(
      new NextRequest("http://localhost:3000/owner/reset-password")
    );
    expect(unauthReset.status).toBe(307);
    expect(unauthReset.headers.get("location")).toBe(
      "http://localhost:3000/owner/login"
    );

    const unauthLoginPage = await proxy(
      new NextRequest("http://localhost:3000/owner/login")
    );
    expect(unauthLoginPage.status).toBe(200);

    const unauthCreateCustomer = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Priya",
          email: "priya@example.test",
          phone: "9876543210",
        }),
      })
    );
    expect(unauthCreateCustomer.status).toBe(401);

    const unauthCandidate = makeDynamicTestInput("next");
    const unauthPasswordChange = await ownerPasswordUpdate(
      new Request("http://localhost:3000/api/owner/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          password: unauthCandidate,
          confirmPassword: unauthCandidate,
        }),
      })
    );
    expect(unauthPasswordChange.status).toBe(401);

    // Authenticated owners visiting /owner/login redirect to /owner/dashboard
    mockState.currentUserId = "owner-1";
    const authLoginRedirect = await proxy(
      new NextRequest("http://localhost:3000/owner/login")
    );
    expect(authLoginRedirect.status).toBe(307);
    expect(authLoginRedirect.headers.get("location")).toBe(
      "http://localhost:3000/owner/dashboard"
    );

    const authDashboard = await proxy(
      new NextRequest("http://localhost:3000/owner/dashboard")
    );
    expect(authDashboard.status).toBe(200);
  });

  it("blocks public self-registration when allow_self_registration is false and allows when true", async () => {
    const publicClosedRes = await getPublicShop(
      new Request("http://localhost:3000/api/public/shops/charminar-boutique"),
      { params: Promise.resolve({ slug: "charminar-boutique" }) }
    );
    expect(publicClosedRes.status).toBe(200);
    const closedShopPayload = await publicClosedRes.json();
    expect(closedShopPayload.shop.allow_self_registration).toBe(false);

    const blockedReg = await registerCustomer(
      new Request("http://localhost:3000/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "9.9.9.1" },
        body: JSON.stringify({
          shopSlug: "charminar-boutique",
          name: "Kavya",
          email: "kavya@example.test",
          phone: "9876543210",
          consent: true,
        }),
      })
    );
    expect(blockedReg.status).toBe(403);
    const blockedBody = await blockedReg.json();
    expect(blockedBody.error).toContain(
      "Please ask the shop to create your card."
    );

    const allowedReg = await registerCustomer(
      new Request("http://localhost:3000/api/customers/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "9.9.9.2" },
        body: JSON.stringify({
          shopSlug: "second-shop",
          name: "Kavya",
          email: "kavya@example.test",
          phone: "9876543210",
          consent: true,
        }),
      })
    );
    expect(allowedReg.status).toBe(201);
  });

  it("lets owner create, edit, email, and delete customer cards while preventing duplicate emails and phones", async () => {
    // 1. Validation rejects bad phone
    const badRes = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Ananya",
          email: "ananya@example.test",
          phone: "12345",
        }),
      })
    );
    expect(badRes.status).toBe(400);

    // 2. Owner creates first customer card
    const createRes = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Ananya Rao",
          email: "Ananya@Example.Test",
          phone: "98765 43210",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.customer.email).toBe("ananya@example.test");
    expect(created.customer.phone).toBe("+919876543210");
    expect(created.customer.stamp_count).toBe(0);
    expect(created.customer.qr_token).toBeTruthy();
    expect(created.cardUrl).toContain(`/c/${created.customer.qr_token}`);

    // 3. Duplicate email rejected with 409
    const dupEmailRes = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate Email User",
          email: "ananya@example.test",
          phone: "9123456789",
        }),
      })
    );
    expect(dupEmailRes.status).toBe(409);
    const dupEmailBody = await dupEmailRes.json();
    expect(dupEmailBody.errorCode).toBe("DUPLICATE_EMAIL");

    // 4. Duplicate +91 phone rejected with 409
    const dupPhoneRes = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate Phone User",
          email: "other@example.test",
          phone: "+919876543210",
        }),
      })
    );
    expect(dupPhoneRes.status).toBe(409);
    const dupPhoneBody = await dupPhoneRes.json();
    expect(dupPhoneBody.errorCode).toBe("DUPLICATE_PHONE");

    // 5. Create second customer and test duplicate collision on edit
    const secondRes = await createOwnerCustomer(
      new Request("http://localhost:3000/api/owner/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Divya",
          email: "divya@example.test",
          phone: "9123456780",
        }),
      })
    );
    expect(secondRes.status).toBe(201);
    const second = await secondRes.json();

    const collideEditRes = await patchOwnerCustomer(
      new Request(
        `http://localhost:3000/api/owner/customers/${second.customer.customer_id}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: "Divya",
            email: "ananya@example.test",
            phone: "9123456780",
          }),
        }
      ),
      { params: Promise.resolve({ customerId: second.customer.customer_id }) }
    );
    expect(collideEditRes.status).toBe(409);

    // 6. Valid edit of customer name + phone
    const editRes = await patchOwnerCustomer(
      new Request(
        `http://localhost:3000/api/owner/customers/${created.customer.customer_id}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: "Ananya K.",
            email: "ananya@example.test",
            phone: "9876500001",
          }),
        }
      ),
      { params: Promise.resolve({ customerId: created.customer.customer_id }) }
    );
    expect(editRes.status).toBe(200);
    const edited = await editRes.json();
    expect(edited.customer.name).toBe("Ananya K.");
    expect(edited.customer.phone).toBe("+919876500001");

    // 7. Send card by email triggers email helper with card URL
    const sendEmailRes = await sendCustomerCardEmail(
      new Request(
        `http://localhost:3000/api/owner/customers/${created.customer.customer_id}/send-card`,
        { method: "POST" }
      ),
      { params: Promise.resolve({ customerId: created.customer.customer_id }) }
    );
    expect(sendEmailRes.status).toBe(200);
    expect(mockState.sentEmails).toHaveLength(1);
    expect(mockState.sentEmails[0].to).toBe("ananya@example.test");
    expect(mockState.sentEmails[0].text).toContain(created.customer.qr_token);

    // 8. Owner-2 cannot delete Owner-1's customer
    mockState.currentUserId = "owner-2";
    const forbiddenDelete = await deleteOwnerCustomer(
      new Request(
        `http://localhost:3000/api/owner/customers/${created.customer.customer_id}`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ customerId: created.customer.customer_id }) }
    );
    expect(forbiddenDelete.status).toBe(403);

    // 9. Owner-1 deletes customer successfully
    mockState.currentUserId = "owner-1";
    const deleteRes = await deleteOwnerCustomer(
      new Request(
        `http://localhost:3000/api/owner/customers/${created.customer.customer_id}`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ customerId: created.customer.customer_id }) }
    );
    expect(deleteRes.status).toBe(200);
    expect(
      mockState.customers.find((c) => c.id === created.customer.customer_id)
    ).toBeUndefined();
    expect(
      mockState.cards.find((c) => c.customer_id === created.customer.customer_id)
    ).toBeUndefined();
  });

  it("handles password login validation, wrong password errors, rate limiting, and password update", async () => {
    const missingRes = await ownerLogin(
      new Request("http://localhost:3000/api/owner/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "10.0.0.1" },
        body: JSON.stringify({ email: mockState.expectedAuthEmail, password: "" }),
      })
    );
    expect(missingRes.status).toBe(400);

    const wrongInput = makeDynamicTestInput("wrong");
    const wrongRes = await ownerLogin(
      new Request("http://localhost:3000/api/owner/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "10.0.0.2" },
        body: JSON.stringify({
          email: mockState.expectedAuthEmail,
          password: wrongInput,
        }),
      })
    );
    expect(wrongRes.status).toBe(401);
    const wrongBody = await wrongRes.json();
    expect(wrongBody.error).toContain("Incorrect email or password");

    // Exceed per-email rate limit (max 8 attempts in window)
    for (let i = 0; i < 7; i += 1) {
      await ownerLogin(
        new Request("http://localhost:3000/api/owner/login", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-real-ip": `10.0.0.${i + 10}`,
          },
          body: JSON.stringify({
            email: mockState.expectedAuthEmail,
            password: wrongInput,
          }),
        })
      );
    }

    const rateLimitedRes = await ownerLogin(
      new Request("http://localhost:3000/api/owner/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "10.0.0.99" },
        body: JSON.stringify({
          email: mockState.expectedAuthEmail,
          password: mockState.expectedAuthSecret,
        }),
      })
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.headers.get("Retry-After")).toBeTruthy();

    // Fresh email & IP logs in cleanly
    resetInMemoryRateLimitsForTest();
    const okRes = await ownerLogin(
      new Request("http://localhost:3000/api/owner/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "10.0.0.3" },
        body: JSON.stringify({
          email: mockState.expectedAuthEmail,
          password: mockState.expectedAuthSecret,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.ok).toBe(true);

    // Forgot password triggers reset link email
    const forgotRes = await forgotPassword(
      new Request("http://localhost:3000/api/owner/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "10.0.0.3" },
        body: JSON.stringify({ email: mockState.expectedAuthEmail }),
      })
    );
    expect(forgotRes.status).toBe(200);
    expect(mockState.resetPasswordCalls).toHaveLength(1);
    expect(mockState.resetPasswordCalls[0].redirectTo).toContain(
      "/auth/callback?next=/owner/reset-password"
    );

    // Change password validation & update
    const shortRes = await ownerPasswordUpdate(
      new Request("http://localhost:3000/api/owner/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "short", confirmPassword: "short" }),
      })
    );
    expect(shortRes.status).toBe(400);

    const nextSecret = makeDynamicTestInput("rotated");
    const changeOkRes = await ownerPasswordUpdate(
      new Request("http://localhost:3000/api/owner/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          password: nextSecret,
          confirmPassword: nextSecret,
        }),
      })
    );
    expect(changeOkRes.status).toBe(200);
    expect(mockState.updatedSecrets).toEqual([nextSecret]);
  });
});
