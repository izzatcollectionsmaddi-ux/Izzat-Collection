import { BRAND_EMBLEM_PATH } from "@/lib/brand";
import { getPublicAppUrl } from "@/lib/env";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function resolveEmblemUrl(referenceUrl: string): string {
  try {
    const parsed = new URL(referenceUrl);
    return `${parsed.origin}${BRAND_EMBLEM_PATH}`;
  } catch {
    return `${getPublicAppUrl()}${BRAND_EMBLEM_PATH}`;
  }
}

export function buildUnsubscribeUrl(
  unsubscribeToken: string,
  origin?: string
): string {
  return `${getPublicAppUrl(origin)}/unsubscribe?token=${encodeURIComponent(
    unsubscribeToken
  )}`;
}

function renderEmailStampTrack(
  stampCount: number,
  stampsRequired: number
): string {
  const safeTotal = Math.max(1, Math.min(stampsRequired, 10));
  const clamped = Math.min(Math.max(0, stampCount), safeTotal);

  const cells = Array.from({ length: safeTotal }, (_, idx) => {
    const stepNum = idx + 1;
    const filled = stepNum <= clamped;
    const isLast = stepNum === safeTotal;

    const bg = filled ? (isLast ? "#D9A441" : "#D9663B") : "#F7F3EC";
    const border = filled
      ? isLast
        ? "#D9A441"
        : "#D9663B"
      : isLast
        ? "#D9A441"
        : "#CFC7BA";
    const textColor = filled ? "#1C1916" : "#6F675E";
    const label = filled ? (isLast ? "★" : "✓") : isLast ? "★" : String(stepNum);

    return `<td align="center" style="padding:0 5px;">
      <div style="width:38px;height:38px;line-height:38px;border-radius:999px;background:${bg};border:1.5px solid ${border};color:${textColor};font-size:14px;font-weight:700;text-align:center;">${label}</div>
    </td>`;
  }).join("");

  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:20px auto 6px;">
    <tr>${cells}</tr>
  </table>
  <div style="text-align:center;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6F675E;font-weight:600;margin-bottom:20px;">
    ${clamped} / ${safeTotal} stamps collected
  </div>`;
}

function wrapEmailLayout(params: {
  shopName: string;
  kicker: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  unsubscribeUrl: string;
  badgeText?: string;
  badgeTone?: "gold" | "terracotta";
}): string {
  const emblemUrl = resolveEmblemUrl(params.ctaUrl || params.unsubscribeUrl);
  const badgeStyle =
    params.badgeTone === "gold"
      ? "background:#D9A441;color:#1C1916;"
      : "background:#F7F3EC;color:#1C1916;border:1px solid #D9CBB8;";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(params.shopName)}</title>
</head>
<body style="margin:0;padding:32px 16px;background-color:#F7F3EC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1C1916;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E5DDD0;">
    <!-- Luxury Dark Charcoal Masthead -->
    <tr>
      <td style="background-color:#1C1916;padding:28px 32px;border-bottom:2px solid #D9A441;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td width="64" valign="middle" style="padding-right:16px;">
              <img
                src="${escapeHtml(emblemUrl)}"
                alt="${escapeHtml(params.shopName)}"
                width="56"
                height="56"
                style="display:block;width:56px;height:56px;border-radius:999px;border:1.5px solid #D9A441;object-fit:cover;background-color:#1C1916;"
              />
            </td>
            <td valign="middle">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#D9A441;">
                ${escapeHtml(params.shopName)}
              </div>
              <div style="margin-top:4px;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#A39B91;">
                ${escapeHtml(params.kicker)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Editorial Card Body -->
    <tr>
      <td style="padding:32px 32px 28px;">
        ${
          params.badgeText
            ? `<div style="margin-bottom:14px;">
                <span style="display:inline-block;${badgeStyle}padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;">
                  ${escapeHtml(params.badgeText)}
                </span>
              </div>`
            : ""
        }

        <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.015em;color:#1C1916;">
          ${escapeHtml(params.heading)}
        </h1>

        <div style="font-size:16px;line-height:1.65;color:#464039;">
          ${params.bodyHtml}
        </div>

        <!-- Terracotta Pill CTA -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:26px;">
          <tr>
            <td align="center" style="border-radius:999px;background-color:#D9663B;">
              <a
                href="${escapeHtml(params.ctaUrl)}"
                style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#1C1916;text-decoration:none;border-radius:999px;letter-spacing:-0.01em;"
              >
                ${escapeHtml(params.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>

        <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#6F675E;word-break:break-all;">
          If the button does not open, copy this link:<br/>
          <a href="${escapeHtml(params.ctaUrl)}" style="color:#9E3F1B;text-decoration:underline;">
            ${escapeHtml(params.ctaUrl)}
          </a>
        </p>
      </td>
    </tr>

    <!-- Warm Parchment Footer -->
    <tr>
      <td style="padding:20px 32px;background-color:#F7F3EC;border-top:1px solid #E5DDD0;font-size:12px;line-height:1.6;color:#6F675E;">
        <div style="font-weight:600;color:#1C1916;margin-bottom:4px;">
          ${escapeHtml(params.shopName)} · Digital Loyalty Card
        </div>
        <a
          href="${escapeHtml(params.unsubscribeUrl)}"
          style="color:#6F675E;text-decoration:underline;"
        >
          Unsubscribe from these emails
        </a>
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

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#1C1916;">${escapeHtml(
      params.customerName
    )}</strong>,</p>
    <p style="margin:0;">You are only <strong style="color:#1C1916;">${remaining} ${noun}</strong> away from your free <strong style="color:#1C1916;">${escapeHtml(
      params.rewardText
    )}</strong> at ${escapeHtml(params.shopName)}.</p>
    ${renderEmailStampTrack(params.stampCount, params.stampsRequired)}
  `;

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      kicker: "Loyalty Reminder",
      badgeText: `${remaining} ${noun} left`,
      badgeTone: "terracotta",
      heading: `Your free ${params.rewardText} is close`,
      bodyHtml,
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
  const subject = `Your free ${params.rewardText} is ready at ${params.shopName}`;
  const bodyText = `Hi ${params.customerName}! You filled all your stamps at ${params.shopName}. Free item unlocked: ${params.rewardText}. Show your card at the counter to redeem it!`;
  const ctaLabel = "Open My Loyalty Card";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#1C1916;">${escapeHtml(
      params.customerName
    )}</strong>,</p>
    <p style="margin:0;">Congratulations! You completed all stamps at ${escapeHtml(
      params.shopName
    )}. Show your card at the counter to claim your free <strong style="color:#1C1916;">${escapeHtml(
      params.rewardText
    )}</strong>.</p>
    ${renderEmailStampTrack(5, 5)}
  `;

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      kicker: "Reward Unlocked",
      badgeText: "Free Gift Ready",
      badgeTone: "gold",
      heading: `Free ${params.rewardText} unlocked`,
      bodyHtml,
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
  const ctaLabel = "View Offer & Card";
  const formattedMessage = escapeHtml(params.message).replaceAll("\n", "<br/>");

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#1C1916;">${escapeHtml(
      params.customerName
    )}</strong>,</p>
    <div style="padding:18px 20px;border-radius:16px;background-color:#F7F3EC;border:1px solid #E5DDD0;color:#1C1916;">
      ${formattedMessage}
    </div>
  `;

  return {
    subject: `${params.shopName}: ${params.title}`,
    html: wrapEmailLayout({
      shopName: params.shopName,
      kicker: "Special Announcement",
      badgeText: "New Offer",
      badgeTone: "gold",
      heading: params.title,
      bodyHtml,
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
      kicker: "Card Access Link",
      badgeText: "Valid 30 minutes",
      badgeTone: "terracotta",
      heading: "Your Loyalty Card Link",
      bodyHtml: `<p style="margin:0 0 12px;">Hi <strong style="color:#1C1916;">${escapeHtml(
        params.customerName
      )}</strong>,</p><p style="margin:0;">Tap below to open your digital loyalty card anytime at the store.</p>`,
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
  const subject = `Your ${params.shopName} Loyalty Card is ready`;
  const bodyText = `Hi ${params.customerName}, ${params.shopName} created your digital loyalty card. Collect ${params.stampsRequired} stamps and earn a free ${params.rewardText}! Tap below to open your card and save it to your phone.`;
  const ctaLabel = "Open My Loyalty Card";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#1C1916;">${escapeHtml(
      params.customerName
    )}</strong>,</p>
    <p style="margin:0;">Welcome to <strong style="color:#1C1916;">${escapeHtml(
      params.shopName
    )}</strong>! Collect <strong style="color:#1C1916;">${params.stampsRequired} stamps</strong> on your visits to enjoy a free <strong style="color:#1C1916;">${escapeHtml(
      params.rewardText
    )}</strong>.</p>
    ${renderEmailStampTrack(0, params.stampsRequired)}
    <p style="margin:0;font-size:14px;color:#6F675E;">Tip: Save your card to your phone's Home Screen so it is always one tap away at billing.</p>
  `;

  return {
    subject,
    html: wrapEmailLayout({
      shopName: params.shopName,
      kicker: "Digital Loyalty Card",
      badgeText: `Buy ${params.stampsRequired} · Free ${params.rewardText}`,
      badgeTone: "gold",
      heading: "Your Loyalty Card is Ready",
      bodyHtml,
      ctaLabel,
      ctaUrl: params.cardUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: `${bodyText}\n\n${ctaLabel}: ${params.cardUrl}\n\nUnsubscribe: ${params.unsubscribeUrl}`,
  };
}
