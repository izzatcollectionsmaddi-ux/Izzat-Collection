import { useSyncExternalStore } from "react";

const STORAGE_EVENT = "shopcard-local-storage";

export function emitLocalStorageChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

export function setLocalStorageItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    emitLocalStorageChange();
  } catch {
    // Ignore storage failures
  }
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(STORAGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useLocalStorageValue(
  key: string,
  fallback: string | null = null
): string | null {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    () => fallback
  );
}
