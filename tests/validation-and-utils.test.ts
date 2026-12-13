import { describe, expect, it } from "vitest";
import { extractQrToken } from "@/lib/qr";
import { getIstDateString, getIstDayBoundsUtc } from "@/lib/time";
import {
  generateQrToken,
  signCustomerMagicToken,
  verifyCustomerMagicToken,
} from "@/lib/tokens";
import {
  isValidEmail,
  isValidSlug,
  normalizeEmail,
  normalizeIndianPhone,
  slugifyShopName,
  validateLogoUrl,
  validateWhatsAppLink,
} from "@/lib/validation";

describe("validation and utility helpers", () => {
  it("validates and normalizes Indian +91 mobile numbers", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("919876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("6123456789")).toBe("+916123456789");

    // Rejects invalid leading digits, short/long numbers, non-Indian
    expect(normalizeIndianPhone("5876543210")).toBeNull();
    expect(normalizeIndianPhone("12345")).toBeNull();
    expect(normalizeIndianPhone("+14155552671")).toBeNull();
  });

  it("validates and normalizes emails and shop slugs", () => {
    expect(normalizeEmail("  Sita.Rama@Example.COM ")).toBe(
      "sita.rama@example.com"
    );
    expect(isValidEmail("sita@shop.in")).toBe(true);
    expect(isValidEmail("bad-email")).toBe(false);

    expect(slugifyShopName("Sri Lakshmi Silks & Sarees!")).toBe(
      "sri-lakshmi-silks-sarees"
    );
    expect(isValidSlug("sri-lakshmi-silks")).toBe(true);
    expect(isValidSlug("Bad Slug!")).toBe(false);
  });

  it("enforces safe WhatsApp and logo URLs", () => {
    expect(validateWhatsAppLink("https://chat.whatsapp.com/AbCdEf123")).toEqual({
      valid: true,
      normalized: "https://chat.whatsapp.com/AbCdEf123",
    });
    expect(validateWhatsAppLink("https://whatsapp.com/channel/0029Va")).toEqual({
      valid: true,
      normalized: "https://whatsapp.com/channel/0029Va",
    });
    expect(validateWhatsAppLink("javascript:alert(1)").valid).toBe(false);
    expect(validateWhatsAppLink("https://evil.com/phish").valid).toBe(false);

    expect(validateLogoUrl("https://cdn.example.com/logo.png").valid).toBe(true);
    expect(validateLogoUrl("javascript:alert(1)").valid).toBe(false);
    expect(validateLogoUrl("//evil.com/x.png").valid).toBe(false);
  });

  it("extracts qr_token from both full card URLs and raw tokens", () => {
    const token = generateQrToken();
    expect(token.length).toBeGreaterThanOrEqual(24);
    expect(extractQrToken(token)).toBe(token);
    expect(extractQrToken(`https://shopcard.vercel.app/c/${token}`)).toBe(
      token
    );
    expect(extractQrToken(`/c/${token}`)).toBe(token);
    expect(extractQrToken("invalid")).toBeNull();
  });

  it("signs and verifies customer magic tokens with expiry", () => {
    const token = signCustomerMagicToken("qr_abc1234567890", "a@b.com", 60);
    const verified = verifyCustomerMagicToken(token);
    expect(verified?.qrToken).toBe("qr_abc1234567890");
    expect(verified?.email).toBe("a@b.com");

    const tampered = `${token}x`;
    expect(verifyCustomerMagicToken(tampered)).toBeNull();

    const expired = signCustomerMagicToken("qr_abc1234567890", "a@b.com", -10);
    expect(verifyCustomerMagicToken(expired)).toBeNull();
  });

  it("computes IST date boundaries accurately (UTC+5:30)", () => {
    // 2026-10-20 04:30:00Z is 2026-10-20 10:00:00 IST
    const sample = new Date("2026-10-20T04:30:00.000Z");
    expect(getIstDateString(sample)).toBe("2026-10-20");

    // 2026-10-20 20:00:00Z is 2026-10-21 01:30:00 IST
    const lateUtc = new Date("2026-10-20T20:00:00.000Z");
    expect(getIstDateString(lateUtc)).toBe("2026-10-21");

    const bounds = getIstDayBoundsUtc(lateUtc);
    expect(bounds.dateStr).toBe("2026-10-21");
    expect(bounds.startIso).toBe("2026-10-20T18:30:00.000Z");
    expect(bounds.endIso).toBe("2026-10-21T18:30:00.000Z");
  });
});
