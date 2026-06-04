"use client";

import { useTranslation } from "@/lib/i18n";
import { BookOpen } from "lucide-react";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

export default function AppFooter() {
  const { t, dir, isUrdu } = useTranslation();

  return (
    <footer dir={dir} className="mt-auto">
      {/* Gradient border at top */}
      <div className="bg-gradient-to-l from-emerald-500/30 via-teal-500/20 to-emerald-500/30 h-px" />

      <div className="bg-muted/30 dark:bg-muted/20 backdrop-blur-sm py-3 px-4 md:px-6">
        <div
          className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between max-w-7xl mx-auto`}
        >
          {/* Left side: App name + version */}
          <div
            className={`flex items-center gap-2 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/10 shrink-0">
              <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div
              className={`flex items-center gap-1.5 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}
            >
              <span
                className="text-[11px] font-bold text-foreground/70"
                style={isUrdu ? urdu : undefined}
              >
                {t("app.name")}
              </span>
              <span className="text-[10px] text-muted-foreground/80 font-mono">
                v1.0.0
              </span>
            </div>
          </div>

          {/* Right side: Tagline + copyright + links */}
          <div
            className={`flex items-center gap-3 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}
          >
            <span
              className="text-[11px] text-muted-foreground/80"
              style={isUrdu ? urdu : undefined}
            >
              {t("footer.tagline")}
            </span>
            <span className="text-muted-foreground/80">•</span>
            <span
              className="text-[11px] text-muted-foreground/80"
              style={isUrdu ? urdu : undefined}
            >
              © 2024 {t("footer.copyright")}
            </span>
            <span className="text-muted-foreground/80 hidden sm:inline">•</span>
            <div
              className={`hidden sm:flex items-center gap-2 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}
            >
              <button
                className="text-[11px] text-muted-foreground/80 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                style={isUrdu ? urdu : undefined}
              >
                {t("footer.about")}
              </button>
              <span className="text-muted-foreground/80">|</span>
              <button
                className="text-[11px] text-muted-foreground/80 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                style={isUrdu ? urdu : undefined}
              >
                {t("footer.privacy")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
