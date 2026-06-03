"use client";

import { useState, useEffect, useCallback } from "react";

// ─── Event system for non-React code ─────────────────────────
type OnlineListener = (online: boolean) => void;
const listeners = new Set<OnlineListener>();

let currentOnlineStatus = typeof navigator !== "undefined" ? navigator.onLine : true;

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    currentOnlineStatus = true;
    listeners.forEach((fn) => fn(true));
  });
  window.addEventListener("offline", () => {
    currentOnlineStatus = false;
    listeners.forEach((fn) => fn(false));
  });
}

export const onlineDetector = {
  isOnline(): boolean {
    return currentOnlineStatus;
  },
  subscribe(callback: OnlineListener): () => void {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },
};

// ─── React hook ──────────────────────────────────────────────
export function useOnlineStatus(): { isOnline: boolean } {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return { isOnline };
}
