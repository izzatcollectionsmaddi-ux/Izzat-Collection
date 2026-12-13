export type EmailProvider = "resend" | "brevo" | "console";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl?: string;
}

export interface SendEmailResult {
  ok: boolean;
  provider: EmailProvider;
  messageId?: string;
  error?: string;
}

function getEmailProvider(): EmailProvider {
  const raw = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (raw === "brevo") return "brevo";
  if (raw === "console") return "console";
  return "resend";
}

function parseFromHeader(rawFrom: string): { name?: string; email: string } {
  const match = rawFrom.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim().replace(/^"|"$/g, ""), email: match[2].trim() };
  }
  return { email: rawFrom.trim() };
}

async function sendViaResend(
  input: SendEmailInput,
  from: string
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      provider: "resend",
      error: "RESEND_API_KEY is not configured",
    };
  }

  const headers: Record<string, string> = {};
  if (input.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${input.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Resend error");
    return {
      ok: false,
      provider: "resend",
      error: `Resend HTTP ${res.status}: ${errText}`,
    };
  }

  const data = (await res.json()) as { id?: string };
  return { ok: true, provider: "resend", messageId: data.id };
}

async function sendViaBrevo(
  input: SendEmailInput,
  from: string
): Promise<SendEmailResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      provider: "brevo",
      error: "BREVO_API_KEY is not configured",
    };
  }

  const sender = parseFromHeader(from);
  const headers: Record<string, string> = {};
  if (input.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${input.unsubscribeUrl}>`;
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sender: sender.name
        ? { name: sender.name, email: sender.email }
        : { email: sender.email },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Brevo error");
    return {
      ok: false,
      provider: "brevo",
      error: `Brevo HTTP ${res.status}: ${errText}`,
    };
  }

  const data = (await res.json()) as { messageId?: string };
  return { ok: true, provider: "brevo", messageId: data.messageId };
}

/**
 * Single swappable email sender helper.
 * Switch EMAIL_PROVIDER between "resend" (100/day free), "brevo" (300/day free), or "console".
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const provider = getEmailProvider();
  const from =
    process.env.EMAIL_FROM?.trim() || "ShopCard Loyalty <noreply@example.com>";

  if (provider === "console") {
    console.info("[sendEmail:console]", {
      to: input.to,
      subject: input.subject,
      unsubscribeUrl: input.unsubscribeUrl,
    });
    return { ok: true, provider: "console", messageId: `console-${Date.now()}` };
  }

  if (provider === "brevo") {
    return sendViaBrevo(input, from);
  }

  return sendViaResend(input, from);
}
