import crypto from "node:crypto";
import { getCustomerMagicSecret } from "./env";

export function generateRandomToken(byteLength = 24): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function generateQrToken(): string {
  return generateRandomToken(24);
}

export function generateUnsubscribeToken(): string {
  return generateRandomToken(24);
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface CustomerMagicPayload {
  qrToken: string;
  email: string;
  exp: number;
}

export function signCustomerMagicToken(
  qrToken: string,
  email: string,
  ttlSeconds = 1800
): string {
  const payload: CustomerMagicPayload = {
    qrToken,
    email: email.trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getCustomerMagicSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifyCustomerMagicToken(
  token: string
): CustomerMagicPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }
  const expectedSig = crypto
    .createHmac("sha256", getCustomerMagicSecret())
    .update(encodedPayload)
    .digest("base64url");

  if (!timingSafeEqualStrings(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as Partial<CustomerMagicPayload>;
    if (
      typeof parsed.qrToken !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      qrToken: parsed.qrToken,
      email: parsed.email,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
