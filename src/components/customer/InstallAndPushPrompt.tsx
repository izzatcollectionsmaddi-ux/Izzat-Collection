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
    navigator.serviceWorker.register("/sw.js").catch(() => {});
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
      setPushError("Phone alerts are not turned on for this store yet.");
      return;
    }

    setEnabling(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError(t.pushBlockedHelp);
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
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
    onUpdated,
    t.pushBlockedHelp,
    t.pushUnsupportedNote,
    vapidPublicKey,
  ]);

  return { enablePush, enabling, pushError };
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
      {/* Friendly Notification Banner with big CTA button */}
      {!pushActive ? (
        <section className="rounded-3xl border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 shadow-sm dark:border-orange-800/60 dark:from-orange-950/40 dark:to-amber-950/30">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-600 text-white shadow-sm">
              <Bell className="h-6 w-6" />
            </div>
            <div className="flex-1 space-y-2">
              <h2 className="text-base font-extrabold text-[var(--text-main)]">
                {t.pushPromptTitle}
              </h2>
              <p className="text-sm leading-snug text-[var(--text-muted)]">
                {t.pushPromptDesc}
              </p>

              {isIos && !isStandalone && (
                <div className="rounded-2xl border border-amber-300 bg-white/80 p-3 text-xs font-semibold leading-relaxed text-amber-950 dark:border-amber-700 dark:bg-stone-900/70 dark:text-amber-200">
                  <span className="inline-flex items-center gap-1 font-extrabold">
                    <Share className="h-3.5 w-3.5" /> {t.installAppIosTitle}:{" "}
                  </span>
                  {t.installAppIosDesc}
                </div>
              )}

              {envStr !== "ssr" && !supportsPush ? (
                <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  {t.pushUnsupportedNote}
                </p>
              ) : permission === "denied" ? (
                <p className="text-xs font-bold text-red-700 dark:text-red-300">
                  {t.pushBlockedHelp}
                </p>
              ) : (
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={() => {
                    void enablePush();
                  }}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 py-3 text-base font-extrabold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-60"
                >
                  {enablingPush ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <BellRing className="h-5 w-5" />
                  )}
                  <span>
                    {enablingPush ? t.enablingPush : t.enablePushButton}
                  </span>
                </button>
              )}

              {pushError && (
                <p className="text-xs font-bold text-red-700 dark:text-red-300">
                  {pushError}
                </p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="flex items-center justify-between rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-800 dark:border-green-900/60 dark:bg-green-950/30 dark:text-green-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            {t.pushEnabledBadge}
          </span>
          <span className="text-xs font-semibold opacity-80">🔔</span>
        </div>
      )}

      {/* Save to Phone button when installable on Android / Desktop */}
      {!isStandalone && deferredPrompt && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 py-3 text-sm font-extrabold text-[var(--text-main)] shadow-xs transition hover:bg-[var(--bg-soft)]"
        >
          <Download className="h-4 w-4 text-orange-600" />
          <span>{t.installAppButton}</span>
        </button>
      )}
    </div>
  );
}
