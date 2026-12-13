"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Download,
  Loader2,
  Share,
} from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { BRAND_EMBLEM_PATH } from "@/lib/brand";
import type { CustomerCardView } from "@/types/database";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function unsubscribeBrowserPush(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js")
      ?? (await navigator.serviceWorker.ready);
    const subscription = await registration?.pushManager?.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
    }
  } catch {
    // Ignore browser pushManager unsubscribe failures
  }
}

function subscribeEmpty() {
  return () => {};
}

function getBrowserEnvSnapshot(): string {
  if (typeof window === "undefined") return "ssr";
  const ua = navigator.userAgent || "";
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const supportsPush =
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator;
  const permission = "Notification" in window ? Notification.permission : "default";
  return `${isIos ? 1 : 0}:${isStandalone ? 1 : 0}:${supportsPush ? 1 : 0}:${permission}`;
}

export function useWebPushSubscriber({
  cardView,
  vapidPublicKey,
  onUpdated,
}: {
  cardView: CustomerCardView;
  vapidPublicKey: string | null;
  onUpdated: (next: CustomerCardView) => void;
}) {
  const { t } = useTranslation();
  const [enabling, setEnabling] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => {});
  }, []);

  const enablePush = useCallback(async () => {
    setPushError(null);

    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("PushManager" in window) ||
      !("serviceWorker" in navigator)
    ) {
      setPushError(t.pushUnsupportedNote);
      return;
    }

    const key =
      vapidPublicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
    if (!key) {
      setPushError("Phone alerts are not configured for this store yet.");
      return;
    }

    setEnabling(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError(t.pushBlockedHelp);
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", {
        updateViaCache: "none",
      });
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        });
      }

      const res = await fetch(
        `/api/customers/card/${encodeURIComponent(cardView.card.qr_token)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pushEnabled: true,
            pushSubscription: subscription.toJSON(),
          }),
        }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setPushError(data.error || "Could not turn on notifications.");
        return;
      }

      const updated = (await res.json()) as CustomerCardView;
      onUpdated(updated);

      // Show immediate device confirmation so user knows OS alerts are active
      try {
        await registration.showNotification(cardView.shop.name, {
          body: "Phone notifications are now on for your loyalty card.",
          icon: BRAND_EMBLEM_PATH,
          badge: BRAND_EMBLEM_PATH,
          tag: `enabled-${cardView.shop.id}`,
        });
      } catch {
        // Ignore if browser restricts direct SW notification outside push event
      }
    } catch (err) {
      setPushError(
        err instanceof Error
          ? err.message
          : "Could not turn on notifications."
      );
    } finally {
      setEnabling(false);
    }
  }, [
    cardView.card.qr_token,
    cardView.shop.id,
    cardView.shop.name,
    onUpdated,
    t.pushBlockedHelp,
    t.pushUnsupportedNote,
    vapidPublicKey,
  ]);

  return { enablePush, enabling, pushError, clearPushError: () => setPushError(null) };
}

export function InstallAndPushPrompt({
  cardView,
  enablePush,
  enablingPush,
  pushError,
}: {
  cardView: CustomerCardView;
  enablePush: () => Promise<void>;
  enablingPush: boolean;
  pushError: string | null;
}) {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  const envStr = useSyncExternalStore(
    subscribeEmpty,
    getBrowserEnvSnapshot,
    () => "ssr"
  );

  const isIos = envStr.startsWith("1:");
  const isStandalone = envStr.split(":")[1] === "1" || installedNow;
  const supportsPush = envStr.split(":")[2] === "1";
  const permission = envStr.split(":")[3] ?? "default";

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledNow(true);
    }
    setDeferredPrompt(null);
  }

  const pushActive =
    cardView.customer.push_enabled && cardView.customer.has_push_subscription;

  return (
    <div className="space-y-3">
      {!pushActive ? (
        <section className="editorial-card p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--accent-text)]">
              <Bell className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="font-editorial-display text-lg font-medium text-[var(--text)]">
                  {t.pushPromptTitle}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t.pushPromptDesc}
                </p>
              </div>

              {isIos && !isStandalone && (
                <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
                    <Share className="h-3.5 w-3.5" /> {t.installAppIosTitle}:{" "}
                  </span>
                  Open in Safari, tap Share → Add to Home Screen, then open the
                  saved icon to enable notifications.
                </div>
              )}

              {envStr !== "ssr" && !supportsPush ? (
                <p className="text-xs font-medium text-[var(--muted)]">
                  {t.pushUnsupportedNote}
                </p>
              ) : permission === "denied" ? (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {t.pushBlockedHelp}
                </p>
              ) : (
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={() => {
                    void enablePush();
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {enablingPush ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <BellRing className="h-4 w-4" />
                  )}
                  <span>
                    {enablingPush ? t.enablingPush : t.enablePushButton}
                  </span>
                </button>
              )}

              {pushError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {pushError}
                </p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="editorial-card flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[var(--text)]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
            {t.pushEnabledBadge}
          </span>
        </div>
      )}

      {!isStandalone && deferredPrompt && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
        >
          <Download className="h-4 w-4" />
          <span>{t.installAppButton}</span>
        </button>
      )}
    </div>
  );
}
