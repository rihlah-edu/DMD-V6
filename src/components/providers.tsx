"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { ReactNode, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useAppStore, type Language } from "@/lib/store";
import { syncEngine } from "@/lib/sync-engine";
import { onlineDetector } from "@/lib/online-detector";

// ─── Font Settings Applier ──────────────────────────────────────
// Reads font settings from API on mount and applies CSS variables
function FontSettingsApplier() {
  const { data: session } = useSession();
  const { fontName, fontSize, language, englishFontName, setFontSettings } = useAppStore();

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
            const efn = s.englishFontName || "System";
            setFontSettings(fn, fs, efn);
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
    const body = document.body;

    // Update HTML lang and dir based on language
    if (language === "en") {
      root.lang = "en";
      root.dir = "ltr";
    } else {
      root.lang = "ur";
      root.dir = "rtl";
    }

    // Urdu font family mapping
    const urduFontFamilyMap: Record<string, string> = {
      "Noto Naskh Arabic": "'Noto Naskh Arabic', serif",
      "Noto Nastaliq Urdu": "'Noto Nastaliq Urdu', serif",
      "Amiri": "'Amiri', serif",
      "Scheherazade New": "'Scheherazade New', serif",
      "System": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    };

    // English font family mapping
    const englishFontFamilyMap: Record<string, string> = {
      "System": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      "Inter": "'Inter', sans-serif",
      "Roboto": "'Roboto', sans-serif",
      "Poppins": "'Poppins', sans-serif",
      "Lato": "'Lato', sans-serif",
      "Open Sans": "'Open Sans', sans-serif",
    };

    // Font size mapping
    const fontSizeMap: Record<string, { size: string; lineHeight: string; engSize: string; engLineHeight: string }> = {
      SMALL: { size: "1.0625rem", lineHeight: "1.7", engSize: "0.875rem", engLineHeight: "1.5" },
      MEDIUM: { size: "1.1875rem", lineHeight: "1.9", engSize: "1rem", engLineHeight: "1.6" },
      LARGE: { size: "1.4375rem", lineHeight: "2.1", engSize: "1.125rem", engLineHeight: "1.7" },
    };

    const urduFamily = urduFontFamilyMap[fontName] || "'Noto Naskh Arabic', serif";
    const engFamily = englishFontFamilyMap[englishFontName] || "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    const sizeObj = fontSizeMap[fontSize] || fontSizeMap.MEDIUM;

    // Determine the active font family and size based on language
    const activeFontFamily = language === "en" ? engFamily : urduFamily;
    const activeFontSize = language === "en" ? sizeObj.engSize : sizeObj.size;
    const activeLineHeight = language === "en" ? sizeObj.engLineHeight : sizeObj.lineHeight;

    // Set CSS custom properties on root (for .urdu-text class and inline vars)
    root.style.setProperty("--urdu-font-family", urduFamily);
    root.style.setProperty("--english-font-family", engFamily);
    root.style.setProperty("--urdu-font-size", sizeObj.size);
    root.style.setProperty("--urdu-line-height", sizeObj.lineHeight);
    root.style.setProperty("--english-font-size", sizeObj.engSize);
    root.style.setProperty("--english-line-height", sizeObj.engLineHeight);

    // Directly apply font to body element for guaranteed application
    body.style.fontFamily = activeFontFamily;
    body.style.fontSize = activeFontSize;
    body.style.lineHeight = activeLineHeight;

    // Update body font-size class
    body.classList.remove("font-size-small", "font-size-medium", "font-size-large");
    body.classList.add(`font-size-${fontSize.toLowerCase()}`);

    // Toggle body class for language-specific styling
    body.classList.toggle("lang-english", language === "en");
    body.classList.toggle("lang-urdu", language === "ur");
  }, [fontName, fontSize, language, englishFontName]);

  return null;
}

// ─── Service Worker Registration ────────────────────────────────
function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => {
          // SW registered successfully
        })
        .catch(() => {
          // SW registration failed — non-critical, silent
        });
    }
  }, []);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  // Read saved language from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    const savedLang = localStorage.getItem("dmd-language") as Language | null;
    if (savedLang && savedLang !== "ur") {
      useAppStore.getState().setLanguage(savedLang);
    }
  }, []);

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
      <SessionProvider refetchInterval={5 * 60} refetchOnWindowFocus={true}>
        <FontSettingsApplier />
        <ServiceWorkerRegistrar />
        {children}
      </SessionProvider>
    </ThemeProvider>
  );
}
