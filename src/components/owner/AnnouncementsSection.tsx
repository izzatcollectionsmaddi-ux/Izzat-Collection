"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  Sparkles,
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
        title: `Fresh New Arrivals at ${shop.name}!`,
        message: `New collection just landed at ${shop.name}! Visit us this week and collect a stamp toward your free ${shop.reward_text}.`,
      };
    case "dasara":
      return {
        title: `Happy Dasara from ${shop.name}!`,
        message: `Wishing you a joyful Dasara! Visit ${shop.name} for festive specials and earn a stamp toward your free ${shop.reward_text}.`,
      };
    case "diwali":
      return {
        title: `Happy Diwali from ${shop.name}!`,
        message: `May this Diwali bring joy to your home! Drop by ${shop.name} for festive deals and collect a stamp toward your free ${shop.reward_text}.`,
      };
    case "deepavali":
      return {
        title: `Happy Deepavali from ${shop.name}!`,
        message: `Warm Deepavali wishes from ${shop.name}! Visit us for festive picks and earn your next stamp toward a free ${shop.reward_text}.`,
      };
    case "sankranti":
      return {
        title: `Happy Sankranti from ${shop.name}!`,
        message: `Wishing you a joyful Sankranti! Visit ${shop.name} for festive arrivals and add a stamp to your card.`,
      };
    case "custom":
    default:
      return { title: "", message: "" };
  }
}

export function AnnouncementsSection({ shop }: { shop: Shop }) {
  const { t } = useTranslation();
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
        `Offer sent! Phone alerts: ${data.pushSentCount}, Emails: ${data.emailSentCount}.`
      );
      await fetchHistory();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const remainingCap = Math.max(0, reach.dailyEmailCap - reach.emailsSentToday);
  const exceedsCap =
    sendEmailChannel && reach.emailSubscribers > remainingCap;

  const festivalTiles: Array<{
    id: TemplateId;
    emoji: string;
    label: string;
    gradient: string;
  }> = [
    {
      id: "diwali",
      emoji: "🪔",
      label: t.templateDiwali,
      gradient: "from-amber-400 to-orange-500",
    },
    {
      id: "dasara",
      emoji: "🏹",
      label: t.templateDasara,
      gradient: "from-rose-500 to-red-600",
    },
    {
      id: "sankranti",
      emoji: "🪁",
      label: t.templateSankranti,
      gradient: "from-yellow-400 to-amber-500",
    },
    {
      id: "new_arrivals",
      emoji: "🛍️",
      label: t.templateNewArrivals,
      gradient: "from-emerald-500 to-teal-600",
    },
    {
      id: "deepavali",
      emoji: "✨",
      label: t.templateDeepavali,
      gradient: "from-orange-500 to-pink-500",
    },
    {
      id: "custom",
      emoji: "✏️",
      label: t.templateCustom,
      gradient: "from-stone-600 to-stone-800",
    },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-main)]">
              <Sparkles className="h-5 w-5 text-orange-600" />
              <span>{t.announcementsTitle}</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {t.announcementsSubtitle}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1.5 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
              <Bell className="h-3.5 w-3.5" />
              {reach.pushSubscribers}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <Mail className="h-3.5 w-3.5" />
              {reach.emailSubscribers} ({reach.emailsSentToday}/
              {reach.dailyEmailCap})
            </span>
          </div>
        </div>

        <div className="mb-5">
          <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            {t.templatesLabel}
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {festivalTiles.map((tile) => {
              const selected = selectedTemplate === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tile.id)}
                  className={`flex min-h-[64px] items-center gap-2.5 rounded-2xl bg-gradient-to-br ${tile.gradient} p-3.5 text-left text-white shadow-sm transition active:scale-[0.98] ${
                    selected
                      ? "ring-4 ring-orange-500/40 ring-offset-2 ring-offset-[var(--bg-card)]"
                      : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {tile.emoji}
                  </span>
                  <span className="text-sm font-extrabold leading-tight">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {exceedsCap && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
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
              className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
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
              className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="ann-message"
              className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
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
              className="w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] p-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
            />
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/60 px-4 py-2.5 text-sm font-semibold text-[var(--text-main)]">
            <input
              type="checkbox"
              checked={sendEmailChannel}
              onChange={(e) => setSendEmailChannel(e.target.checked)}
              className="h-5 w-5 rounded accent-orange-600"
            />
            <span>Also send by email</span>
          </label>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {resultMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-900 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
              <span>{resultMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sending}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
            <span>
              {sending ? t.sendingAnnouncement : t.sendAnnouncementButton}
            </span>
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm">
        <h3 className="mb-3 text-base font-extrabold text-[var(--text-main)]">
          {t.recentAnnouncementsTitle}
        </h3>
        {announcements.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            {t.noAnnouncementsYet}
          </p>
        ) : (
          <div className="space-y-3">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/60 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-base font-extrabold text-[var(--text-main)]">
                    {item.title}
                  </h4>
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    {formatIstDateTime(item.created_at, "en")}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-[var(--text-main)]">
                  {item.message}
                </p>
                <div className="mt-2.5 flex gap-2 text-xs font-bold">
                  <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                    Alerts: {item.push_sent_count}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                    Emails: {item.email_sent_count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
