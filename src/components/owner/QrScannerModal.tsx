"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Gift,
  Keyboard,
  Loader2,
  PlusCircle,
  RotateCcw,
  ScanLine,
  X,
} from "lucide-react";
import { StampTrack } from "@/components/customer/StampTrack";
import { formatText, useTranslation } from "@/i18n/context";

interface ScannedCardPreview {
  cardId: string;
  qrToken: string;
  customerName: string;
  customerPhone: string;
  stampCount: number;
  stampsRequired: number;
  completedCount: number;
  lastStampAt: string | null;
  cooldownRemainingSeconds: number;
  isFull: boolean;
  rewardText: string;
}

export function QrScannerModal({
  open,
  onClose,
  onCardUpdated,
}: {
  open: boolean;
  onClose: () => void;
  onCardUpdated: () => void;
}) {
  const { t } = useTranslation();
  const regionId = useId().replace(/:/g, "_");
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const runningRef = useRef(false);

  const [manualInput, setManualInput] = useState("");
  const [showManualBox, setShowManualBox] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<ScannedCardPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner || !runningRef.current) return;
    runningRef.current = false;
    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      // Ignore cleanup race when closing rapidly
    }
  }, []);

  const lookupCard = useCallback(
    async (rawPayload: string) => {
      const cleaned = rawPayload.trim();
      if (!cleaned) return;
      setLoadingLookup(true);
      setError(null);
      setSuccessMsg(null);

      try {
        const res = await fetch(
          `/api/owner/scan?token=${encodeURIComponent(cleaned)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not find this customer card.");
          setPreview(null);
          return;
        }
        await stopCamera();
        const cardData = data as ScannedCardPreview;
        setPreview(cardData);
        setCooldownLeft(cardData.cooldownRemainingSeconds || 0);
      } catch {
        setError("No internet connection. Please try again.");
      } finally {
        setLoadingLookup(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!open || preview) {
      return;
    }

    let cancelled = false;

    async function startScanner() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const container = document.getElementById(regionId);
        if (!container) return;

        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;
        runningRef.current = true;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            if (!cancelled) {
              void lookupCard(decodedText);
            }
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
        if (!cancelled) {
          setCameraError(null);
        }
      } catch {
        runningRef.current = false;
        if (!cancelled) {
          setCameraError(
            "Camera blocked or unavailable. Tap below to type the customer's card code."
          );
          setShowManualBox(true);
        }
      }
    }

    void startScanner();

    return () => {
      cancelled = true;
      void stopCamera();
    };
  }, [lookupCard, open, preview, regionId, stopCamera]);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = setInterval(() => {
      setCooldownLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  function resetModalState() {
    setPreview(null);
    setError(null);
    setSuccessMsg(null);
    setManualInput("");
    setCooldownLeft(0);
  }

  function handleClose() {
    void stopCamera();
    resetModalState();
    onClose();
  }

  async function handleConfirmStamp() {
    if (!preview) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/owner/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken: preview.qrToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 429 && data.cooldownRemainingSeconds) {
          setCooldownLeft(data.cooldownRemainingSeconds);
        }
        setError(data.error || "Could not add purchase.");
        return;
      }

      setPreview((prev) =>
        prev
          ? {
              ...prev,
              stampCount: data.stampCount,
              isFull: data.stampCount >= data.stampsRequired,
            }
          : null
      );
      setSuccessMsg(
        data.unlockedReward
          ? `🎉 ${t.stampAddedSuccess} ${formatText(t.rewardUnlockedTitle, {
              reward: preview.rewardText,
            })}`
          : `${t.stampAddedSuccess} (${data.stampCount}/${data.stampsRequired})`
      );
      onCardUpdated();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetCard() {
    if (!preview) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/owner/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: preview.cardId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not reset card.");
        return;
      }

      setPreview((prev) =>
        prev
          ? {
              ...prev,
              stampCount: data.stampCount,
              completedCount: data.completedCount,
              isFull: false,
            }
          : null
      );
      setSuccessMsg(t.resetSuccess);
      onCardUpdated();
    } catch {
      setError("No internet connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex h-dvh w-screen flex-col bg-stone-950 text-white">
      {/* Top Scanner Bar */}
      <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <ScanLine className="h-6 w-6 text-orange-400" />
          <h2 className="text-lg font-extrabold">{t.scannerTitle}</h2>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label={t.close}
          className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-800 text-white hover:bg-stone-700"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      {!preview ? (
        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
          <p className="text-center text-base font-semibold text-stone-300">
            {t.scannerInstructions}
          </p>

          <div className="relative mx-auto my-4 w-full max-w-md flex-1 overflow-hidden rounded-3xl border-2 border-orange-500/70 bg-black">
            <div id={regionId} className="h-full min-h-[300px] w-full" />

            {/* Decorative scanner corner guides */}
            <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-dashed border-amber-400/60" />

            {cameraError && (
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-amber-950/95 p-4 text-sm font-semibold text-amber-200">
                <Camera className="h-5 w-5 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          <div className="mx-auto w-full max-w-md space-y-3 pb-2">
            {error && (
              <div className="rounded-2xl border border-red-400/50 bg-red-950/80 px-4 py-3 text-sm font-bold text-red-200">
                {error}
              </div>
            )}

            {!showManualBox ? (
              <button
                type="button"
                onClick={() => setShowManualBox(true)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-bold text-stone-200 hover:bg-stone-800"
              >
                <Keyboard className="h-4 w-4 text-orange-400" />
                <span>{t.manualCodeLabel}</span>
              </button>
            ) : (
              <form
                data-testid="manual-lookup-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupCard(manualInput);
                }}
                className="flex gap-2"
              >
                <input
                  id="manual-qr-code"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder={t.manualCodePlaceholder}
                  className="min-h-[50px] flex-1 rounded-2xl border border-stone-700 bg-stone-900 px-4 text-base text-white placeholder:text-stone-500 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingLookup || !manualInput.trim()}
                  className="inline-flex min-h-[50px] items-center gap-1.5 rounded-2xl bg-orange-600 px-5 text-base font-extrabold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {loadingLookup && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.lookupCodeButton}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center overflow-y-auto p-4">
          <div className="w-full max-w-md space-y-5 rounded-3xl bg-[var(--bg-card)] p-6 text-[var(--text-main)] shadow-2xl">
            {/* Customer Card Preview */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-2xl font-extrabold">{preview.customerName}</h3>
                <p className="mt-0.5 text-sm font-semibold text-[var(--text-muted)]">
                  {preview.customerPhone} • {t.freeGiftsLabel}:{" "}
                  {preview.completedCount}
                </p>
              </div>
              <span className="rounded-2xl bg-amber-100 px-3.5 py-1.5 text-base font-black text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                {preview.stampCount}/{preview.stampsRequired}
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--bg-soft)] p-4">
              <StampTrack
                stampCount={preview.stampCount}
                stampsRequired={preview.stampsRequired}
              />
            </div>

            {cooldownLeft > 0 && !successMsg && (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                <Clock className="h-5 w-5 shrink-0 text-amber-600" />
                <span>
                  {formatText(t.cooldownWarning, { seconds: cooldownLeft })}
                </span>
              </div>
            )}

            {preview.isFull && !successMsg && (
              <div className="flex items-start gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-sm font-bold text-amber-950 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200">
                <Gift className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <span>
                  {formatText(t.cardAlreadyFullNote, {
                    stamps: preview.stampsRequired,
                    reward: preview.rewardText,
                  })}
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="animate-pop-in rounded-3xl border-2 border-green-400 bg-gradient-to-br from-green-50 to-emerald-50 p-5 text-center text-green-900 shadow-sm dark:border-green-600 dark:from-green-950/60 dark:to-emerald-950/40 dark:text-green-200">
                <CheckCircle2 className="mx-auto mb-2 h-12 w-12 text-green-600 dark:text-green-400" />
                <p className="text-lg font-extrabold">{successMsg}</p>
              </div>
            )}

            <div className="space-y-3">
              {!preview.isFull && !successMsg && (
                <button
                  type="button"
                  disabled={submitting || cooldownLeft > 0}
                  onClick={handleConfirmStamp}
                  className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-4 text-lg font-extrabold text-white shadow-lg shadow-orange-600/25 hover:from-orange-600 hover:to-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <PlusCircle className="h-6 w-6" />
                  )}
                  <span>
                    {submitting ? t.addingStamp : t.confirmAddStamp}
                  </span>
                </button>
              )}

              {preview.isFull && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResetCard}
                  className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 text-lg font-extrabold text-white shadow-lg shadow-amber-500/25 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-5 w-5" />
                  )}
                  <span>{t.confirmResetReward}</span>
                </button>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={resetModalState}
                  className="min-h-[48px] flex-1 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-soft)] px-4 text-sm font-extrabold text-[var(--text-main)]"
                >
                  Scan Next
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[48px] flex-1 rounded-2xl border-2 border-[var(--border-warm)] bg-[var(--bg-card)] px-4 text-sm font-extrabold text-[var(--text-main)]"
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
