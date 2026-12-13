import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { te } from "@/i18n/te";
import { buildCustomersCsv, escapeCsvCell } from "@/lib/csv";
import { sendEmail } from "@/lib/email/sendEmail";
import { renderAnnouncementEmail } from "@/lib/email/templates";
import { resetInMemoryRateLimitsForTest } from "@/lib/rate-limit";

const mockState = {
  customers: [
    {
      id: "c1",
      shop_id: "s1",
      name: "Sita",
      email: "sita@example.com",
      phone: "+919876543210",
      email_enabled: true,
      push_enabled: true,
      push_subscription: { endpoint: "https://p.test/1" },
      unsubscribe_token: "unsub-token-1234567890",
      preferred_language: "te",
      cards: [{ qr_token: "qr-token-1234567890abcdef" }],
      shop: { id: "s1", name: "Sri Sai Silks", slug: "sri-sai-silks" },
    },
  ],
  cards: [
    {
      qr_token: "qr-token-1234567890abcdef",
    },
  ],
};

function createAdminMock() {
  return {
    rpc: async () => ({ data: null, error: { message: "fallback" } }),
    from(table: string) {
      const filters: Array<(r: Record<string, unknown>) => boolean> = [];
      let pendingUpdate: Record<string, unknown> | null = null;
      const source = (): Record<string, unknown>[] =>
        table === "customers"
          ? (mockState.customers as unknown as Record<string, unknown>[])
          : (mockState.cards as unknown as Record<string, unknown>[]);

      const exec = async () => {
        const matched = source().filter((r) => filters.every((fn) => fn(r)));
        if (pendingUpdate) {
          for (const row of matched) Object.assign(row, pendingUpdate);
        }
        return { data: matched, error: null };
      };

      const builder = {
        select() {
          return builder;
        },
        update(payload: Record<string, unknown>) {
          pendingUpdate = payload;
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => {
            if (col === "shop.slug") {
              const s = r.shop as { slug?: string } | undefined;
              return s?.slug === val;
            }
            return r[col] === val;
          });
          return builder;
        },
        ilike(col: string, val: string) {
          filters.push(
            (r) => String(r[col] ?? "").toLowerCase() === val.toLowerCase()
          );
          return builder;
        },
        limit() {
          return builder;
        },
        async maybeSingle() {
          const res = await exec();
          return { data: res.data[0] ?? null, error: null };
        },
        then<T1 = unknown, T2 = never>(
          onf?: (v: unknown) => T1 | PromiseLike<T1>,
          onr?: (e: unknown) => T2 | PromiseLike<T2>
        ) {
          return exec().then(onf, onr);
        },
      };
      return builder;
    },
  };
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => createAdminMock(),
}));

import { GET as verifyMagic } from "@/app/api/customers/magic/route";
import { POST as recoverCard } from "@/app/api/customers/recover/route";
import { POST as unsubscribeApi } from "@/app/api/customers/unsubscribe/route";

describe("Phase 3: Email providers, recovery, unsubscribe, CSV, and Telugu i18n", () => {
  beforeEach(() => {
    resetInMemoryRateLimitsForTest();
    process.env.NEXT_PUBLIC_APP_URL = "https://shopcard.in";
    process.env.CUSTOMER_MAGIC_SECRET = "test-secret-for-magic-links-12345";
    mockState.customers[0].email_enabled = true;
    mockState.customers[0].push_enabled = true;
  });

  it("supports swappable Resend and Brevo email providers with List-Unsubscribe header", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "msg-1", messageId: "brevo-1" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "ShopCard <noreply@shopcard.in>";

    const resendRes = await sendEmail({
      to: "user@example.com",
      subject: "Hello",
      html: "<p>Hi</p>",
      text: "Hi",
      unsubscribeUrl: "https://shopcard.in/unsubscribe?token=abc",
    });
    expect(resendRes.ok).toBe(true);
    expect(resendRes.provider).toBe("resend");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer re_test_key",
        }),
      })
    );

    process.env.EMAIL_PROVIDER = "brevo";
    process.env.BREVO_API_KEY = "xkeysib_test";

    const brevoRes = await sendEmail({
      to: "user@example.com",
      subject: "Hello",
      html: "<p>Hi</p>",
      text: "Hi",
      unsubscribeUrl: "https://shopcard.in/unsubscribe?token=abc",
    });
    expect(brevoRes.ok).toBe(true);
    expect(brevoRes.provider).toBe("brevo");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "https://api.brevo.com/v3/smtp/email",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "api-key": "xkeysib_test",
        }),
      })
    );

    vi.unstubAllGlobals();
  });

  it("escapes HTML in email templates and includes unsubscribe links", () => {
    const rendered = renderAnnouncementEmail({
      lang: "te",
      customerName: "సీత <script>alert(1)</script>",
      shopName: "Sri Sai",
      title: "<b>Diwali</b>",
      message: "Happy Diwali!",
      cardUrl: "https://shopcard.in/c/abc",
      unsubscribeUrl: "https://shopcard.in/unsubscribe?token=u1",
    });

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(rendered.html).toContain("https://shopcard.in/unsubscribe?token=u1");
  });

  it("recovers customer card via signed email magic link without leaking unknown emails", async () => {
    const sentUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}"));
        if (body.text) {
          const match = String(body.text).match(
            /https:\/\/[^\s]+\/api\/customers\/magic\?token=[^\s]+/
          );
          if (match) sentUrls.push(match[0]);
        }
        return { ok: true, json: async () => ({ id: "r1" }) };
      })
    );
    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "re_test";

    const unknownRes = await recoverCard(
      new Request("https://shopcard.in/api/customers/recover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com" }),
      })
    );
    expect(unknownRes.status).toBe(200);
    expect(sentUrls).toHaveLength(0);

    const knownRes = await recoverCard(
      new Request("https://shopcard.in/api/customers/recover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "sita@example.com" }),
      })
    );
    expect(knownRes.status).toBe(200);
    expect(sentUrls).toHaveLength(1);

    const magicRedirect = await verifyMagic(new Request(sentUrls[0]));
    expect(magicRedirect.status).toBe(307);
    expect(magicRedirect.headers.get("location")).toBe(
      "https://shopcard.in/c/qr-token-1234567890abcdef"
    );

    vi.unstubAllGlobals();
  });

  it("handles email unsubscribe, full opt-out, and resubscribe", async () => {
    const unsubEmail = await unsubscribeApi(
      new Request("https://shopcard.in/api/customers/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: "unsub-token-1234567890",
          mode: "email",
        }),
      })
    );
    expect(unsubEmail.status).toBe(200);
    expect(mockState.customers[0].email_enabled).toBe(false);
    expect(mockState.customers[0].push_enabled).toBe(true);

    const resub = await unsubscribeApi(
      new Request("https://shopcard.in/api/customers/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: "unsub-token-1234567890",
          mode: "resubscribe",
        }),
      })
    );
    expect(resub.status).toBe(200);
    expect(mockState.customers[0].email_enabled).toBe(true);

    const unsubAll = await unsubscribeApi(
      new Request("https://shopcard.in/api/customers/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: "unsub-token-1234567890",
          mode: "all",
        }),
      })
    );
    expect(unsubAll.status).toBe(200);
    expect(mockState.customers[0].email_enabled).toBe(false);
    expect(mockState.customers[0].push_enabled).toBe(false);
  });

  it("builds safe CSV export with formula-injection protection and UTF-8 BOM", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+919876543210")).toBe("'+919876543210");
    expect(escapeCsvCell("Hello, World")).toBe('"Hello, World"');

    const csv = buildCustomersCsv([
      {
        customer_id: "1",
        card_id: "c1",
        name: "సీతారామ",
        email: "sita@example.com",
        phone: "+919876543210",
        stamp_count: 3,
        completed_count: 2,
        last_stamp_at: "2026-10-20T04:30:00.000Z",
        created_at: "2026-10-01T04:30:00.000Z",
        push_enabled: true,
        email_enabled: true,
        has_push_subscription: true,
        qr_token: "qr1",
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("సీతారామ");
    expect(csv).toContain("'+919876543210");
  });

  it("has complete key parity and non-empty Telugu translations", () => {
    const enKeys = Object.keys(en).sort();
    const teKeys = Object.keys(te).sort();
    expect(teKeys).toEqual(enKeys);

    for (const key of teKeys) {
      const value = te[key as keyof typeof te];
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});
