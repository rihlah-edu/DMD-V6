"use client";

import { useTranslation } from "@/lib/i18n";

// ─── Loading Splash Screen ───────────────────────────────────
// Shows the app logo with a pulse animation while data loads
export default function LoadingSplash() {
  const { t, isUrdu } = useTranslation();

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-emerald-50 to-white dark:from-gray-950 dark:to-gray-900 transition-opacity duration-500">
      {/* Logo with pulse animation */}
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-2xl bg-emerald-400/20 animate-ping" style={{ animationDuration: "2s" }} />
        <div
          className="relative flex items-center justify-center h-20 w-20 rounded-2xl bg-white/90 dark:bg-card/90 p-1 border-2 border-[#D4A853] shadow-[0_0_20px_rgba(212,168,83,0.4)] animate-pulse"
          style={{ animationDuration: "3s" }}
        >
          <img
            src="/logo.png"
            alt="Logo"
            className="w-full h-full rounded-xl object-contain"
          />
        </div>
      </div>

      {/* App Name */}
      <h2
        className="text-lg font-extrabold bg-gradient-to-l from-emerald-600 to-emerald-500 bg-clip-text text-transparent tracking-tight mb-4"
        style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
      >
        {t("app.name")}
      </h2>

      {/* Loading dots animation */}
      <div className="flex items-center gap-1.5">
        <div className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: "0ms" }} />
        <div className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: "150ms" }} />
        <div className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>

      {/* Loading text */}
      <p
        className="mt-3 text-xs text-muted-foreground/50"
        style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
      >
        {t("loading.splash")}
      </p>
    </div>
  );
}
