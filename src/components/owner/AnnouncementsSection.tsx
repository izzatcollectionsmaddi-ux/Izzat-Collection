"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";
import { formatText, useTranslation } from "@/i18n/context";
import { formatIstDateTime } from "@/lib/time";
import type { Announcement, Shop } from "@/types/database";

type TemplateId =
  | "diwali"
  | "dasara"
  | "sankranti"
  | "new_arrivals"
  | "deepavali"
  | "custom";

function buildTemplateContent(
  id: TemplateId,
  shop: Shop
): { title: string; message: string } {
  switch (id) {
    case "new_arrivals":
      return {
        title: `New arrivals at ${shop.name}`,
        message: `New collection just landed at ${shop.name}. Visit us this week and collect a stamp toward your free ${shop.reward_text}.`,
      };
    case "dasara":
      return {
        title: `Happy Dasara from ${shop.name}`,
        message: `Wishing you a joyful Dasara. Visit ${shop.name} for festive specials and earn a stamp toward your free ${shop.reward_text}.`,
      };
    case "diwali":
      return {
        title: `Happy Diwali from ${shop.name}`,
        message: `Warm Diwali wishes from ${shop.name}. Drop by for festive offers and add a stamp toward your free ${shop.reward_text}.`,
      };
    case "deepavali":
      return {
        title: `Happy Deepavali from ${shop.name}`,
        message: `Warm Deepavali wishes from ${shop.name}. Visit us for festive picks and earn your next stamp toward a free ${shop.reward_text}.`,
      };
    case "sankranti":
      return {
        title: `Happy Sankranti from ${shop.name}`,
        message: `Wishing you a wonderful Sankranti. Stop by ${shop.name} for festive arrivals and collect your next stamp.`,
      };
    case "custom":
    default:
      return { title: "", message: "" };
  }
}

export function AnnouncementsSection({ shop }: { shop: Shop }) {
  const { lang, t } = useTranslation();
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>("diwali");
  const initialCopy = buildTemplateContent("diwali", shop);
  const [title, setTitle] = useState(initialCopy.title);
  const [message, setMessage] = useState(initialCopy.message);
  const [sendEmailChannel, setSendEmailChannel] = useState(true);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [reach, setReach] = useState({
    pushSubscribers: 0,
    emailSubscribers: 0,
    emailsSentToday: 0,
    dailyEmailCap: shop.daily_email_cap,
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderResult, setReminderResult] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/owner/announcements", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setAnnouncements(data.announcements ?? []);
        if (data.reach) setReach(data.reach);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetch("/api/owner/announcements", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setAnnouncements(data.announcements ?? []);
          if (data.reach) setReach(data.reach);
        }
      })
      .catch(() => {});
  }, []);

  function handleSelectTemplate(id: TemplateId) {
    setSelectedTemplate(id);
    const copy = buildTemplateContent(id, shop);
    setTitle(copy.title);
    setMessage(copy.message);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResultMsg(null);
    setSending(true);

    try {
      const res = await fetch("/api/owner/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message, sendEmailChannel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send offer.");
        return;
      }

      setResultMsg(
        data.pushSentCount === 0
          ? `Sent ${data.emailSentCount} emails. 0 phone alerts sent (customers must open their card and tap Turn on notifications; on iPhone use Share → Add to Home Screen first).`
          : `Sent: ${data.pushSentCount} phone alerts, ${data.emailSentCount} emails.`
      );
      await fetchHistory();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function handleSendDailyRemindersNow() {
    setReminderBusy(true);
    setReminderError(null);
    setReminderResult(null);
    try {
      const res = await fetch("/api/owner/reminders", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setReminderError(data.error || "Could not send daily reminders.");
        return;
      }
      setReminderResult(
        `Eligible (1-${Math.max(1, shop.stamps_required - 1)} stamps): ${
          data.eligibleCards
        } · Phone alerts sent: ${data.pushSent} · Emails sent: ${
          data.emailSent
        }${
          data.skippedAlreadyNotifiedToday
            ? ` · Already sent today: ${data.skippedAlreadyNotifiedToday}`
            : ""
        }`
      );
    } catch {
      setReminderError("No internet connection. Please try again.");
    } finally {
      setReminderBusy(false);
    }
  }

  const remainingCap = Math.max(0, reach.dailyEmailCap - reach.emailsSentToday);
  const exceedsCap =
    sendEmailChannel && reach.emailSubscribers > remainingCap;

  const festivalTiles: Array<{
    id: TemplateId;
    num: string;
    label: string;
  }> = [
    { id: "diwali", num: "01", label: t.templateDiwali },
    { id: "dasara", num: "02", label: t.templateDasara },
    { id: "sankranti", num: "03", label: t.templateSankranti },
    { id: "new_arrivals", num: "04", label: t.templateNewArrivals },
    { id: "deepavali", num: "05", label: t.templateDeepavali },
    { id: "custom", num: "06", label: t.templateCustom },
  ];

  return (
    <div className="space-y-6">
      <section className="editorial-card p-6 sm:p-8">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="editorial-kicker">{t.tabOffers}</p>
            <h2 className="font-editorial-display mt-1 text-2xl font-medium text-[var(--text)]">
              {t.announcementsTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t.announcementsSubtitle}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 text-xs text-[var(--muted)]">
            <span className="rounded-full border border-[var(--border)] px-3 py-1.5">
              Push: {reach.pushSubscribers}
            </span>
            <span className="rounded-full border border-[var(--border)] px-3 py-1.5">
              Email: {reach.emailSubscribers} ({reach.emailsSentToday}/
              {reach.dailyEmailCap})
            </span>
          </div>
        </div>

        <div className="mb-6">
          <p className="editorial-kicker mb-3">{t.templatesLabel}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {festivalTiles.map((tile) => {
              const selected = selectedTemplate === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tile.id)}
                  className={`flex min-h-[68px] flex-col justify-between rounded-[16px] border p-4 text-left transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--surface-subtle)]"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-semibold tracking-[0.12em] ${
                      selected
                        ? "text-[var(--accent-text)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {tile.num}
                  </span>
                  <span className="text-sm font-medium text-[var(--text)]">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {exceedsCap && (
          <div className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-[var(--gold)] bg-[var(--gold-soft)] p-4 text-sm text-[var(--text)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold)]" />
            <span>
              {formatText(t.capWarningBanner, {
                recipients: reach.emailSubscribers,
                remaining: remainingCap,
                cap: reach.dailyEmailCap,
              })}
            </span>
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-4">
          <div>
            <label
              htmlFor="ann-title"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              {t.announcementTitleLabel}
            </label>
            <input
              id="ann-title"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-[50px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="ann-message"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              {t.announcementMessageLabel}
            </label>
            <textarea
              id="ann-message"
              rows={3}
              required
              minLength={4}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={sendEmailChannel}
              onChange={(e) => setSendEmailChannel(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Also send by email</span>
          </label>

          {error && (
            <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
              {error}
            </div>
          )}

          {resultMsg && (
            <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--text)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <span>{resultMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-base font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>
              {sending ? t.sendingAnnouncement : t.sendAnnouncementButton}
            </span>
          </button>
        </form>
      </section>

      <section className="editorial-card p-6 sm:p-8">
        <p className="editorial-kicker mb-4">{t.recentAnnouncementsTitle}</p>
        {announcements.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">{t.noAnnouncementsYet}</p>
        ) : (
          <div className="space-y-3">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="rounded-[16px] border border-[var(--border)] bg-[var(--bg)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-editorial-display text-base font-medium text-[var(--text)]">
                    {item.title}
                  </h4>
                  <span className="text-xs text-[var(--muted)]">
                    {formatIstDateTime(item.created_at, lang)}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-sm text-[var(--muted)]">
                  {item.message}
                </p>
                <div className="mt-3 flex gap-2 text-xs text-[var(--muted)]">
                  <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5">
                    Alerts: {item.push_sent_count}
                  </span>
                  <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5">
                    Emails: {item.email_sent_count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="editorial-card space-y-4 p-6 sm:p-8">
        <div>
          <p className="editorial-kicker">Daily Reminders · 10:30 AM IST</p>
          <h3 className="font-editorial-display mt-1 text-xl font-medium text-[var(--text)]">
            Automatic stamp reminders
          </h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Runs automatically around 10:30 AM IST for customers with 1 to{" "}
            {Math.max(1, shop.stamps_required - 1)} stamps (mode:{" "}
            <strong className="font-semibold text-[var(--text)]">
              {shop.reminder_email_frequency}
            </strong>
            ). You can also send today&apos;s batch right now.
          </p>
        </div>

        {reminderError && (
          <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            {reminderError}
          </div>
        )}

        {reminderResult && (
          <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--text)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span>{reminderResult}</span>
          </div>
        )}

        <button
          type="button"
          disabled={reminderBusy}
          onClick={handleSendDailyRemindersNow}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-6 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
        >
          {reminderBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <BellRing className="h-4 w-4 text-[var(--accent-text)]" />
          )}
          <span>
            {reminderBusy
              ? "Sending reminders..."
              : "Send daily reminders now"}
          </span>
        </button>
      </section>
    </div>
  );
}
