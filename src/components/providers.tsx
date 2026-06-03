"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { ReactNode, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { syncEngine } from "@/lib/sync-engine";
import { onlineDetector } from "@/lib/online-detector";

// ─── Font Settings Applier ──────────────────────────────────────
// Reads font settings from API on mount and applies CSS variables
function FontSettingsApplier() {
  const { data: session } = useSession();
  const { fontName, fontSize, language, setFontSettings } = useAppStore();

  // Fetch font settings on mount / session change
  useEffect(() => {
    const applyFontSettings = async () => {
      const user = session?.user as any;
      const madrasaId = user?.madrasaId;
      if (!madrasaId) return;

      try {
        const res = await fetch(`/api/settings?madrasaId=${madrasaId}`);
        if (res.ok) {
          const data = await res.json();
          const s = data.settings;
          if (s) {
            const fn = s.fontName || "Noto Naskh Arabic";
            const fs = s.fontSize || "MEDIUM";
            setFontSettings(fn, fs);
          }
        }
      } catch {
        // silent - use defaults
      }
    };
    applyFontSettings();
  }, [session, setFontSettings]);

  // Apply CSS variables whenever font settings or language change
  useEffect(() => {
    const root = document.documentElement;

    // Update HTML lang and dir based on language
    if (language === "en") {
      root.lang = "en";
      root.dir = "ltr";
    } else {
      root.lang = "ur";
      root.dir = "rtl";
    }

    // Font family mapping
    const fontFamilyMap: Record<string, string> = {
      "Noto Naskh Arabic": "'Noto Naskh Arabic', serif",
      "Noto Nastaliq Urdu": "'Noto Nastaliq Urdu', serif",
      "Amiri": "'Amiri', serif",
      "Scheherazade New": "'Scheherazade New', serif",
    };

    // Font size mapping
    const fontSizeMap: Record<string, { size: string; lineHeight: string }> = {
      SMALL: { size: "1.0625rem", lineHeight: "1.7" },
      MEDIUM: { size: "1.1875rem", lineHeight: "1.9" },
      LARGE: { size: "1.4375rem", lineHeight: "2.1" },
    };

    const family = fontFamilyMap[fontName] || "'Noto Naskh Arabic', serif";
    const sizeObj = fontSizeMap[fontSize] || fontSizeMap.MEDIUM;

    root.style.setProperty("--urdu-font-family", family);
    root.style.setProperty("--urdu-font-size", sizeObj.size);
    root.style.setProperty("--urdu-line-height", sizeObj.lineHeight);

    // Update body font-size class
    document.body.classList.remove("font-size-small", "font-size-medium", "font-size-large");
    document.body.classList.add(`font-size-${fontSize.toLowerCase()}`);

    // Toggle body class for language-specific styling
    document.body.classList.toggle("lang-english", language === "en");
    document.body.classList.toggle("lang-urdu", language === "ur");
  }, [fontName, fontSize, language]);

  return null;
}

// ─── Service Worker Registration ────────────────────────────────
function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          console.log("SW registered:", registration.scope);
        })
        .catch((error) => {
          console.log("SW registration failed:", error);
        });
    }
  }, []);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  // Track online status
  useEffect(() => {
    const handleOnline = () => {
      useAppStore.getState().setOnlineStatus(true);
    };
    const handleOffline = () => {
      useAppStore.getState().setOnlineStatus(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Set initial status
    useAppStore.getState().setOnlineStatus(navigator.onLine);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="light">
      <SessionProvider>
        <FontSettingsApplier />
        <ServiceWorkerRegistrar />
        {children}
      </SessionProvider>
    </ThemeProvider>
  );
}
