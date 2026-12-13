"use client";

import { useState } from "react";
import { Check, Loader2, Store, Upload, UserCheck } from "lucide-react";
import { formatText, useTranslation } from "@/i18n/context";
import { slugifyShopName } from "@/lib/validation";
import type { ReminderEmailFrequency, Shop } from "@/types/database";

export function ShopSetupForm({
  existingShop,
  onSaved,
}: {
  existingShop: Shop | null;
  onSaved: (shop: Shop) => void;
}) {
  const { t } = useTranslation();

  const [name, setName] = useState(existingShop?.name ?? "");
  const [slug, setSlug] = useState(existingShop?.slug ?? "");
  const [slugEditedManually, setSlugEditedManually] = useState(
    Boolean(existingShop)
  );
  const [rewardText, setRewardText] = useState(existingShop?.reward_text ?? "");
  const [stampsRequired, setStampsRequired] = useState(
    existingShop?.stamps_required ?? 5
  );
  const [logoUrl, setLogoUrl] = useState(existingShop?.logo_url ?? "");
  const [whatsappLink, setWhatsappLink] = useState(
    existingShop?.whatsapp_link ?? ""
  );
  const [allowSelfRegistration, setAllowSelfRegistration] = useState(
    existingShop?.allow_self_registration ?? false
  );
  const [reminderFrequency, setReminderFrequency] =
    useState<ReminderEmailFrequency>(
      existingShop?.reminder_email_frequency ?? "weekly"
    );
  const [dailyEmailCap, setDailyEmailCap] = useState(
    existingShop?.daily_email_cap ?? 100
  );

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEditedManually) {
      setSlug(slugifyShopName(value));
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/owner/logo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not upload logo.");
        return;
      }
      setLogoUrl(data.logoUrl);
    } catch {
      setError("No internet connection while uploading logo.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);
    setSaving(true);

    try {
      const method = existingShop ? "PATCH" : "POST";
      const res = await fetch("/api/owner/shop", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          reward_text: rewardText,
          stamps_required: stampsRequired,
          logo_url: logoUrl || null,
          whatsapp_link: whatsappLink || null,
          allow_self_registration: allowSelfRegistration,
          reminder_email_frequency: reminderFrequency,
          daily_email_cap: dailyEmailCap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save settings.");
        return;
      }
      setSavedBanner(true);
      onSaved(data.shop as Shop);
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2 className="text-xl font-extrabold text-[var(--text-main)]">
          {t.shopSetupTitle}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.shopSetupSubtitle}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="shop-name"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.shopNameLabel}
          </label>
          <input
            id="shop-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g., Sri Lakshmi Silks"
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
          />
        </div>

        <div>
          <label
            htmlFor="shop-slug"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.shopSlugLabel}
          </label>
          <input
            id="shop-slug"
            type="text"
            required
            value={slug}
            onChange={(e) => {
              setSlugEditedManually(true);
              setSlug(e.target.value.toLowerCase());
            }}
            placeholder="sri-lakshmi-silks"
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 font-mono text-sm text-[var(--text-main)] outline-none focus:border-orange-500"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {formatText(t.shopSlugHint, { slug: slug || "your-shop" })}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label
            htmlFor="shop-reward"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.rewardTextLabel}
          </label>
          <input
            id="shop-reward"
            type="text"
            required
            minLength={2}
            value={rewardText}
            onChange={(e) => setRewardText(e.target.value)}
            placeholder={t.rewardTextPlaceholder}
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
          />
        </div>

        <div>
          <label
            htmlFor="shop-stamps"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.stampsRequiredLabel}
          </label>
          <input
            id="shop-stamps"
            type="number"
            min={1}
            max={20}
            required
            value={stampsRequired}
            onChange={(e) =>
              setStampsRequired(Number.parseInt(e.target.value || "5", 10))
            }
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-bold text-[var(--text-main)]">
          {t.logoUploadLabel}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-soft)]">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Shop logo preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <Store className="h-7 w-7 text-orange-500" />
            )}
          </div>

          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <label className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-soft)] px-4 text-sm font-bold text-[var(--text-main)] hover:bg-orange-100/60">
              {uploadingLogo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 text-orange-600" />
              )}
              <span>{uploadingLogo ? t.loading : "Upload Logo"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handleLogoFileChange}
              />
            </label>

            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder={t.logoUrlPlaceholder}
              className="min-h-[48px] flex-1 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm text-[var(--text-main)] outline-none focus:border-orange-500"
            />
          </div>
        </div>
      </div>

      <div>
        <label
          htmlFor="shop-whatsapp"
          className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
        >
          {t.whatsappLinkLabel}
        </label>
        <input
          id="shop-whatsapp"
          type="url"
          value={whatsappLink}
          onChange={(e) => setWhatsappLink(e.target.value)}
          placeholder={t.whatsappLinkPlaceholder}
          className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
        />
      </div>

      {/* Optional self-registration switch (default OFF) */}
      <div className="flex min-h-[60px] items-center justify-between gap-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-soft)]/70 p-4">
        <div className="flex items-start gap-3">
          <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
          <div>
            <p className="text-sm font-extrabold text-[var(--text-main)]">
              {t.allowSelfRegistrationLabel}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {formatText(t.allowSelfRegistrationHint, {
                slug: slug || "your-shop",
              })}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={allowSelfRegistration}
          onClick={() => setAllowSelfRegistration((v) => !v)}
          className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            allowSelfRegistration
              ? "bg-green-600"
              : "bg-stone-300 dark:bg-stone-700"
          }`}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
              allowSelfRegistration ? "translate-x-7" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label
            htmlFor="shop-reminder-freq"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.reminderFrequencyLabel}
          </label>
          <select
            id="shop-reminder-freq"
            value={reminderFrequency}
            onChange={(e) =>
              setReminderFrequency(e.target.value as ReminderEmailFrequency)
            }
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-main)] outline-none focus:border-orange-500"
          >
            <option value="weekly">{t.frequencyWeekly}</option>
            <option value="daily">{t.frequencyDaily}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="shop-email-cap"
            className="mb-1.5 block text-sm font-bold text-[var(--text-main)]"
          >
            {t.dailyEmailCapLabel}
          </label>
          <input
            id="shop-email-cap"
            type="number"
            min={1}
            max={10000}
            value={dailyEmailCap}
            onChange={(e) =>
              setDailyEmailCap(Number.parseInt(e.target.value || "100", 10))
            }
            className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-base text-[var(--text-main)] outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-900 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200">
          <Check className="h-5 w-5 text-green-600" />
          <span>{t.saved}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-6 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-60 sm:w-auto"
      >
        {saving && <Loader2 className="h-5 w-5 animate-spin" />}
        <span>{saving ? t.saving : t.saveShopSettings}</span>
      </button>
    </form>
  );
}
