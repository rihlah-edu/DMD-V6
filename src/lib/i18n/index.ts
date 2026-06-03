"use client";

import { useAppStore, type Language } from "@/lib/store";

// ─── Translation type ─────────────────────────────────────────
type TranslationValue = string | { [key: string]: TranslationValue };
type Translations = { [key: string]: TranslationValue };

// ─── Import translation files ─────────────────────────────────
import { ur } from "./ur";
import { en } from "./en";

const translationMap: Record<Language, Translations> = { ur, en };

// ─── Get nested value by dot-notation key ─────────────────────
function getNestedValue(obj: Translations, key: string): string {
  const keys = key.split(".");
  let current: TranslationValue = obj;

  for (const k of keys) {
    if (typeof current === "object" && current !== null && k in current) {
      current = current[k];
    } else {
      return key; // Fallback to key if not found
    }
  }

  return typeof current === "string" ? current : key;
}

// ─── Hook ─────────────────────────────────────────────────────
export function useTranslation() {
  const { language } = useAppStore();
  const translations = translationMap[language] || translationMap.ur;

  const t = (key: string, params?: Record<string, string | number>): string => {
    let value = getNestedValue(translations, key);

    // Replace params like {name}, {count}, etc.
    if (params) {
      Object.entries(params).forEach(([paramKey, paramValue]) => {
        value = value.replace(`{${paramKey}}`, String(paramValue));
      });
    }

    return value;
  };

  return {
    t,
    language,
    isRTL: language === "ur",
    isUrdu: language === "ur",
    isEnglish: language === "en",
    dir: language === "ur" ? "rtl" : "ltr",
    locale: language === "ur" ? "ur-PK" : "en-US",
    fontClass: language === "ur" ? "urdu-font" : "",
  };
}

// ─── Helper to get style object for text ──────────────────────
export function useTextStyles() {
  const { language } = useAppStore();
  
  if (language === "ur") {
    return { fontFamily: "var(--urdu-font-family)" } as const;
  }
  
  return {} as const;
}

export type { Language };
