const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INDIAN_10_DIGIT_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  return normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

/**
 * Validates and normalizes Indian mobile numbers to canonical +91XXXXXXXXXX format.
 * Accepts: 9876543210, 09876543210, 919876543210, +919876543210, +91 98765-43210.
 */
export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  let digits = cleaned;

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!INDIAN_10_DIGIT_MOBILE_REGEX.test(digits)) {
    return null;
  }

  return `+91${digits}`;
}

export function isValidIndianPhone(raw: string): boolean {
  return normalizeIndianPhone(raw) !== null;
}

export function slugifyShopName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export function isValidSlug(raw: string): boolean {
  const s = raw.trim();
  return s.length >= 2 && s.length <= 60 && SLUG_REGEX.test(s);
}

const ALLOWED_WHATSAPP_HOSTS = new Set([
  "chat.whatsapp.com",
  "whatsapp.com",
  "www.whatsapp.com",
  "wa.me",
  "api.whatsapp.com",
]);

export function validateWhatsAppLink(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
} {
  if (!raw || !raw.trim()) {
    return { valid: true, normalized: null };
  }
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return { valid: false, normalized: null };
    }
    if (!ALLOWED_WHATSAPP_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { valid: false, normalized: null };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: null };
  }
}

export function validateLogoUrl(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
} {
  if (!raw || !raw.trim()) {
    return { valid: true, normalized: null };
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("/")) {
    return { valid: !trimmed.startsWith("//"), normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return { valid: true, normalized: parsed.toString() };
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return { valid: true, normalized: parsed.toString() };
    }
    return { valid: false, normalized: null };
  } catch {
    return { valid: false, normalized: null };
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

export function validateCustomerFields(input: {
  name?: string;
  email?: string;
  phone?: string;
}):
  | { ok: true; name: string; email: string; phone: string }
  | { ok: false; error: string } {
  const name = input.name?.trim() ?? "";
  const rawEmail = input.email ?? "";
  const rawPhone = input.phone ?? "";

  if (name.length < 2 || name.length > 100) {
    return {
      ok: false,
      error: "Please enter a valid name (2-100 characters).",
    };
  }
  if (!isValidEmail(rawEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const normalizedPhone = normalizeIndianPhone(rawPhone);
  if (!normalizedPhone) {
    return {
      ok: false,
      error: "Please enter a valid 10-digit Indian mobile number (+91).",
    };
  }

  return {
    ok: true,
    name,
    email: normalizeEmail(rawEmail),
    phone: normalizedPhone,
  };
}
