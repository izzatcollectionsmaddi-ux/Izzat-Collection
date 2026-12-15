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
import { useMotionPreferences } from "@/components/ui/MotionContext";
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
  const { isLite } = useMotionPreferences();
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
            "Camera blocked or unavailable. Enter the customer's card code below."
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
        setError(data.error || "Could not add stamp.");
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
      const pushNote = data.notifications?.pushSent
        ? "Phone alert sent."
        : "Customer has phone alerts off.";
      setSuccessMsg(
        data.unlockedReward
          ? `${t.stampAddedSuccess} — ${formatText(t.rewardUnlockedTitle, {
              reward: preview.rewardText,
            })} (${pushNote})`
          : `${t.stampAddedSuccess} (${data.stampCount}/${data.stampsRequired}) · ${pushNote}`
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
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex h-dvh w-screen flex-col bg-[#0B0A0F] text-[#F5F2EC]"
    >
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <ScanLine className="h-5 w-5 text-[#FFB255]" />
          <h2 className="font-editorial-display text-xl font-normal">
            {t.scannerTitle}
          </h2>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label={t.close}
          className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#16141A] text-[#F5F2EC] hover:border-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {!preview ? (
        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-5">
          <p className="text-center text-sm text-[#ABA49C]">
            {t.scannerInstructions}
          </p>

          <div className="relative mx-auto my-5 w-full max-w-md flex-1 overflow-hidden rounded-[20px] border border-white/15 bg-black">
            <div id={regionId} className="h-full min-h-[280px] w-full" />

            <div className="pointer-events-none absolute inset-10 overflow-hidden rounded-[16px] border border-dashed border-[#FFB255]/70">
              {!isLite && !cameraError && (
                <div className="animate-scan-beam absolute inset-x-0 top-1/2 h-[2px] bg-[#FFB255] shadow-[0_0_16px_2px_rgba(255,178,85,0.8)]" />
              )}
            </div>

            {cameraError && (
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 border-t border-white/10 bg-[#16141A]/95 p-4 text-xs text-[#F5F2EC]">
                <Camera className="h-4 w-4 shrink-0 text-[#FFB255]" />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          <div className="mx-auto w-full max-w-md space-y-3 pb-2">
            {error && (
              <div className="rounded-[14px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                {error}
              </div>
            )}

            {!showManualBox ? (
              <button
                type="button"
                onClick={() => setShowManualBox(true)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-[#16141A] px-5 text-sm font-medium text-[#F5F2EC]"
              >
                <Keyboard className="h-4 w-4 text-[#FFB255]" />
                <span>{t.manualCodeLabel}</span>
              </button>
            ) : (
              <form
                data-testid="manual-lookup-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupCard(manualInput);
                }}
                className="flex gap-2.5"
              >
                <input
                  id="manual-qr-code"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder={t.manualCodePlaceholder}
                  className="min-h-[50px] flex-1 rounded-full border border-white/15 bg-[#16141A] px-5 text-base text-[#F5F2EC] placeholder:text-[#ABA49C]/60 focus:border-[#FFB255] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingLookup || !manualInput.trim()}
                  className="inline-flex min-h-[50px] items-center gap-1.5 rounded-full bg-[#FFB255] px-6 text-sm font-semibold text-[#0B0A0F] hover:bg-[#FFC477] disabled:opacity-50"
                >
                  {loadingLookup && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.lookupCodeButton}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center overflow-y-auto p-5">
          <div className="animate-editorial-in relative w-full max-w-md space-y-6 rounded-[20px] border border-white/12 bg-[#16141A] p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="editorial-kicker">
                  {preview.customerPhone} · {t.freeGiftsLabel}:{" "}
                  {preview.completedCount}
                </p>
                <h3 className="font-editorial-display mt-1 text-3xl font-normal text-[#F5F2EC]">
                  {preview.customerName}
                </h3>
              </div>
              <span className="rounded-full border border-white/15 bg-[#0B0A0F] px-3.5 py-1 font-mono text-xs font-semibold text-[#F5F2EC]">
                {preview.stampCount}/{preview.stampsRequired}
              </span>
            </div>

            <div className="rounded-[16px] border border-white/10 bg-[#0B0A0F] p-4">
              <StampTrack
                stampCount={preview.stampCount}
                stampsRequired={preview.stampsRequired}
              />
            </div>

            {cooldownLeft > 0 && !successMsg && (
              <div className="flex items-center gap-2.5 rounded-[14px] border border-[#FFB255]/50 bg-[#FFB255]/10 p-4 text-sm text-[#F5F2EC]">
                <Clock className="h-4 w-4 shrink-0 text-[#FFB255]" />
                <span>
                  {formatText(t.cooldownWarning, { seconds: cooldownLeft })}
                </span>
              </div>
            )}

            {preview.isFull && !successMsg && (
              <div className="flex items-start gap-2.5 rounded-[14px] border border-[#FFB255] bg-[#FFB255]/15 p-4 text-sm text-[#F5F2EC]">
                <Gift className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB255]" />
                <span>
                  {formatText(t.cardAlreadyFullNote, {
                    stamps: preview.stampsRequired,
                    reward: preview.rewardText,
                  })}
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-[14px] border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="animate-stamp-pop relative flex items-center gap-3 overflow-hidden rounded-[16px] border border-[#FFB255] bg-[#FFB255]/15 p-4 text-sm font-medium text-[#F5F2EC] shadow-[0_0_28px_rgba(255,178,85,0.25)]">
                {!isLite && (
                  <span
                    aria-hidden="true"
                    className="animate-burst-ring pointer-events-none absolute left-4 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full border-2 border-[#FFB255]"
                  />
                )}
                <CheckCircle2 className="relative z-10 h-5 w-5 shrink-0 text-[#FFB255]" />
                <span className="relative z-10">{successMsg}</span>
              </div>
            )}

            <div className="space-y-3">
              {!preview.isFull && !successMsg && (
                <button
                  type="button"
                  disabled={submitting || cooldownLeft > 0}
                  onClick={handleConfirmStamp}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB255] px-6 text-base font-semibold text-[#0B0A0F] shadow-[0_0_24px_rgba(255,178,85,0.28)] hover:bg-[#FFC477] disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <PlusCircle className="h-5 w-5" />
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
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB255] px-6 text-base font-semibold text-[#0B0A0F] shadow-[0_0_24px_rgba(255,178,85,0.28)] hover:bg-[#FFC477] disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                  <span>{t.confirmResetReward}</span>
                </button>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={resetModalState}
                  className="min-h-[48px] flex-1 rounded-full border border-white/15 px-4 text-sm font-semibold text-[#F5F2EC] hover:border-white/30"
                >
                  Scan next
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[48px] flex-1 rounded-full border border-white/15 px-4 text-sm font-semibold text-[#ABA49C] hover:text-[#F5F2EC]"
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
