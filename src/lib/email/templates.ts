import { getPublicAppUrl } from "@/lib/env";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildUnsubscribeUrl(
  unsubscribeToken: string,
  origin?: string
): string {
  return `${getPublicAppUrl(origin)}/unsubscribe?token=${encodeURIComponent(
    unsubscribeToken
  )}`;
}

function wrapEmailLayout(params: {
  shopName: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  unsubscribeUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#fffbf5;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #f0e4d4;">
    <tr>
      <td style="background:#ea580c;padding:20px 24px;color:#ffffff;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${escapeHtml(
          params.shopName
        )}</div>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">${escapeHtml(
          params.heading
        )}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:15px;line-height:1.6;color:#44403c;">
        ${params.bodyHtml}
        <div style="margin-top:24px;">
          <a href="${escapeHtml(
            params.ctaUrl
          )}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;font-size:14px;">
            ${escapeHtml(params.ctaLabel)}
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#fffbf5;border-top:1px solid #f0e4d4;font-size:12px;color:#78716c;">
        <a href="${escapeHtml(
          params.unsubscribeUrl
        )}" style="color:#57534e;text-decoration:underline;">Unsubscribe from these emails</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderReminderEmail(params: {
  lang?: string;
  customerName: string;
  shopName: string;
  rewardText: string;
  stampCount: number;
  stampsRequired: number;
  cardUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const remaining = Math.max(1, params.stampsRequired - params.stampCount);
  const noun = remaining === 1 ? "purchase" : "purchases";

  const subject = `${params.shopName}: ${remaining} ${noun} left for your free ${params.rewardText}`;
  const bodyText = `Hi ${params.customerName}, you have ${remaining} ${noun} remaining to get your free ${params.rewardText} at ${params.shopName} (${params.stampCount}/${params.stampsRequired} stamps).`;
  const ctaLabel = "View My Loyalty Card";

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      heading: "Your Loyalty Stamp Update",
      bodyHtml: `<p style="margin:0;">${escapeHtml(bodyText)}</p>`,
      ctaLabel,
      ctaUrl: params.cardUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${bodyText}\n\n${ctaLabel}: ${params.cardUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}

export function renderRewardUnlockedEmail(params: {
  lang?: string;
  customerName: string;
  shopName: string;
  rewardText: string;
  cardUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = `🎉 Free ${params.rewardText} unlocked at ${params.shopName}!`;
  const bodyText = `Hi ${params.customerName}! You filled all your stamps at ${params.shopName}. Free item unlocked: ${params.rewardText}. Show your card at the counter to redeem it!`;
  const ctaLabel = "Open My Loyalty Card";

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      heading: `Free Item Unlocked: ${params.rewardText}`,
      bodyHtml: `<p style="margin:0;">${escapeHtml(bodyText)}</p>`,
      ctaLabel,
      ctaUrl: params.cardUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${bodyText}\n\n${ctaLabel}: ${params.cardUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}

export function renderAnnouncementEmail(params: {
  lang?: string;
  customerName: string;
  shopName: string;
  title: string;
  message: string;
  cardUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const ctaLabel = "View My Card";
  const formattedMessage = escapeHtml(params.message).replaceAll("\n", "<br/>");

  return {
    subject: `${params.shopName}: ${params.title}`,
    html: wrapEmailLayout({
      shopName: params.shopName,
      heading: params.title,
      bodyHtml: `<p style="margin:0 0 12px;">Hi ${escapeHtml(
        params.customerName
      )},</p><p style="margin:0;">${formattedMessage}</p>`,
      ctaLabel,
      ctaUrl: params.cardUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${params.title}\n\n${params.message}\n\n${ctaLabel}: ${params.cardUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}

export function renderCustomerMagicLinkEmail(params: {
  lang?: string;
  customerName: string;
  shopName: string;
  magicUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = `${params.shopName} — Open Your Digital Loyalty Card`;
  const bodyText = `Hi ${params.customerName}, tap the button below to open your ${params.shopName} digital loyalty card. This link stays valid for 30 minutes.`;
  const ctaLabel = "Open My Loyalty Card";

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      heading: "Your Loyalty Card",
      bodyHtml: `<p style="margin:0;">${escapeHtml(bodyText)}</p>`,
      ctaLabel,
      ctaUrl: params.magicUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${bodyText}\n\n${ctaLabel}: ${params.magicUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}

export function renderCustomerCardEmail(params: {
  customerName: string;
  shopName: string;
  rewardText: string;
  stampsRequired: number;
  cardUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = `Your ${params.shopName} Loyalty Card is ready!`;
  const bodyText = `Hi ${params.customerName}, ${params.shopName} created your digital loyalty card. Collect ${params.stampsRequired} stamps and earn a FREE ${params.rewardText}! Tap below to open your card and save it to your phone.`;
  const ctaLabel = "Open My Loyalty Card";

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      heading: "Your Store Loyalty Card",
      bodyHtml: `<p style="margin:0;">${escapeHtml(bodyText)}</p>`,
      ctaLabel,
      ctaUrl: params.cardUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${bodyText}\n\n${ctaLabel}: ${params.cardUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}
