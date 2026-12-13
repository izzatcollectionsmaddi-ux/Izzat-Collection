import QRCode from "qrcode";
import { getPublicAppUrl } from "./env";

export function buildCardUrl(qrToken: string, origin?: string): string {
  return `${getPublicAppUrl(origin)}/c/${encodeURIComponent(qrToken)}`;
}

export function buildShopRegistrationUrl(slug: string, origin?: string): string {
  return `${getPublicAppUrl(origin)}/s/${encodeURIComponent(slug)}`;
}

/**
 * Extracts a customer card qr_token from either a full URL (/c/<token>) or a raw token string.
 */
export function extractQrToken(rawScanned: string): string | null {
  const trimmed = rawScanned.trim();
  if (!trimmed) return null;

  // Handle full URLs like https://shop.vercel.app/c/<token>
  try {
    const parsed = new URL(trimmed);
    const match = parsed.pathname.match(/\/c\/([A-Za-z0-9_-]{12,128})/);
    if (match?.[1]) {
      return match[1];
    }
    const queryToken = parsed.searchParams.get("token");
    if (queryToken && /^[A-Za-z0-9_-]{12,128}$/.test(queryToken)) {
      return queryToken;
    }
  } catch {
    // Not a full URL; check relative path or raw token below
  }

  const relMatch = trimmed.match(/^\/?c\/([A-Za-z0-9_-]{12,128})(?:[?#].*)?$/);
  if (relMatch?.[1]) {
    return relMatch[1];
  }

  if (/^[A-Za-z0-9_-]{12,128}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export async function generateQrDataUrl(
  value: string,
  options?: { width?: number; darkColor?: string; lightColor?: string }
): Promise<string> {
  return QRCode.toDataURL(value, {
    width: options?.width ?? 280,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: options?.darkColor ?? "#0f172a",
      light: options?.lightColor ?? "#ffffff",
    },
  });
}
