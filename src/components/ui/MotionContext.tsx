"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  setLocalStorageItem,
  useLocalStorageValue,
} from "@/lib/storage-store";

const LITE_STORAGE_KEY = "shopcard_lite_mode";

interface MotionContextValue {
  /** True when 3D and heavy animations must be disabled (user toggle, prefers-reduced-motion, or weak hardware). */
  isLite: boolean;
  manualLite: boolean | null;
  prefersReducedMotion: boolean;
  isWeakDevice: boolean;
  webglSupported: boolean;
  toggleLiteMode: () => void;
  reportSlowPerformance: () => void;
}

const MotionContext = createContext<MotionContextValue>({
  isLite: false,
  manualLite: null,
  prefersReducedMotion: false,
  isWeakDevice: false,
  webglSupported: true,
  toggleLiteMode: () => {},
  reportSlowPerformance: () => {},
});

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeStatic() {
  return () => {};
}

function detectWeakHardwareSnapshot(): string {
  if (typeof window === "undefined") return "0:1";

  let weak = false;
  try {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
      weak = true;
    }
    if (
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 2
    ) {
      weak = true;
    }
    if (nav.connection?.saveData) {
      weak = true;
    }
  } catch {
    weak = false;
  }

  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });
    webgl = Boolean(gl);
  } catch {
    webgl = false;
  }

  return `${weak ? 1 : 0}:${webgl ? 1 : 0}`;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const storedLite = useLocalStorageValue(LITE_STORAGE_KEY, null);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const envSnapshot = useSyncExternalStore(
    subscribeStatic,
    detectWeakHardwareSnapshot,
    () => "0:1"
  );
  const [slowDetected, setSlowDetected] = useState(false);

  const isWeakDevice = envSnapshot.startsWith("1:");
  const webglSupported = envSnapshot.endsWith(":1");

  const manualLite: boolean | null =
    storedLite === "1" ? true : storedLite === "0" ? false : null;

  const isLite =
    manualLite === true ||
    prefersReducedMotion ||
    (manualLite === null && (isWeakDevice || !webglSupported || slowDetected));

  useEffect(() => {
    document.documentElement.dataset.lite = isLite ? "true" : "false";
  }, [isLite]);

  const toggleLiteMode = () => {
    setLocalStorageItem(LITE_STORAGE_KEY, isLite ? "0" : "1");
    setSlowDetected(false);
  };

  const reportSlowPerformance = () => {
    setSlowDetected(true);
  };

  const value = useMemo(
    () => ({
      isLite,
      manualLite,
      prefersReducedMotion,
      isWeakDevice: isWeakDevice || slowDetected,
      webglSupported,
      toggleLiteMode,
      reportSlowPerformance,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLite, manualLite, prefersReducedMotion, isWeakDevice, slowDetected, webglSupported]
  );

  return (
    <MotionContext.Provider value={value}>
      <div className="cinematic-corner-glow" aria-hidden="true" />
      <div className="film-grain-overlay" aria-hidden="true" />
      {children}
    </MotionContext.Provider>
  );
}

export function useMotionPreferences() {
  return useContext(MotionContext);
}
