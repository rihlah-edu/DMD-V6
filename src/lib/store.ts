import { create } from "zustand";

export type ActiveView =
  | "dashboard"
  | "classes"
  | "students"
  | "teachers"
  | "diary"
  | "attendance"
  | "holidays"
  | "exams"
  | "results"
  | "reports"
  | "settings"
  | "admin"
  | "users"
  | "parent"
  | "accounts"
  | "announcements"
  | "fees"
  | "backup";

export type Language = "ur" | "en";

interface AppState {
  activeView: ActiveView;
  sidebarOpen: boolean;
  selectedClassId: string | null;
  selectedStudentId: string | null;
  selectedExamId: string | null;
  selectedDate: string; // YYYY-MM-DD
  premiumPopupOpen: boolean;
  premiumPopupFeature: string;

  // Font settings
  fontName: string;
  englishFontName: string;
  fontSize: string; // SMALL, MEDIUM, LARGE

  // Language
  language: Language;

  // Sync
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  lastSyncedAt: string | null;

  setActiveView: (view: ActiveView) => void;
  setSidebarOpen: (open: boolean) => void;
  setSelectedClassId: (id: string | null) => void;
  setSelectedStudentId: (id: string | null) => void;
  setSelectedExamId: (id: string | null) => void;
  setSelectedDate: (date: string) => void;
  showPremiumPopup: (feature: string) => void;
  closePremiumPopup: () => void;
  setFontSettings: (fontName: string, fontSize: string, englishFontName?: string) => void;
  setLanguage: (lang: Language) => void;
  setOnlineStatus: (online: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setPendingSyncCount: (count: number) => void;
  setLastSyncedAt: (date: string | null) => void;
}

const today = new Date();
const todayStr = today.toISOString().split("T")[0];

export const useAppStore = create<AppState>((set) => ({
  activeView: "dashboard",
  sidebarOpen: false,
  selectedClassId: null,
  selectedStudentId: null,
  selectedExamId: null,
  selectedDate: todayStr,
  premiumPopupOpen: false,
  premiumPopupFeature: "",
  fontName: "Noto Naskh Arabic",
  englishFontName: "System",
  fontSize: "MEDIUM",
  language: "ur" as Language, // Always start with 'ur' to match server render; client reads localStorage in Providers

  isOnline: true,
  isSyncing: false,
  pendingSyncCount: 0,
  lastSyncedAt: null,

  setActiveView: (view) => set({ activeView: view }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSelectedClassId: (id) => set({ selectedClassId: id }),
  setSelectedStudentId: (id) => set({ selectedStudentId: id }),
  setSelectedExamId: (id) => set({ selectedExamId: id }),
  setSelectedDate: (date) => set({ selectedDate: date }),
  showPremiumPopup: (feature) =>
    set({ premiumPopupOpen: true, premiumPopupFeature: feature }),
  closePremiumPopup: () =>
    set({ premiumPopupOpen: false, premiumPopupFeature: "" }),
  setFontSettings: (fontName, fontSize, englishFontName) => set({ fontName, fontSize, ...(englishFontName !== undefined ? { englishFontName } : {}) }),
  setLanguage: (language) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("dmd-language", language);
    }
    set({ language });
  },
  setOnlineStatus: (online) => set({ isOnline: online }),
  setSyncing: (syncing) => set({ isSyncing: syncing }),
  setPendingSyncCount: (count) => set({ pendingSyncCount: count }),
  setLastSyncedAt: (date) => set({ lastSyncedAt: date }),
}));
