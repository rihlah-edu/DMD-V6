"use client";

import { ReactNode, useEffect, useRef, useCallback, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useAppStore, type ActiveView } from "@/lib/store";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  UserCheck,
  BookMarked,
  ClipboardCheck,
  FileCheck,
  Trophy,
  CalendarOff,
  Settings,
  HardDrive,
  Building2,
  Users,
  FileEdit,
  FileText,
  LogOut,
  Lock,
  Menu,
  Crown,
  AlertTriangle,
  Megaphone,
  ChevronDown,
  Moon,
  Sun,
  Search,
  Wallet,
} from "lucide-react";
import PremiumPopup from "@/components/premium-popup";
import NotificationCenter from "@/components/notification-center";
import SyncButton from "@/components/sync-button";
import LoadingSplash from "@/components/loading-splash";
import AppFooter from "@/components/app-footer";
import KeyboardShortcutsModal from "@/components/keyboard-shortcuts-modal";
import GlobalSearch from "@/components/global-search";
import { syncEngine } from "@/lib/sync-engine";
import { syncQueue } from "@/lib/sync-queue";
import { onlineDetector } from "@/lib/online-detector";
import { useTranslation } from "@/lib/i18n";

// ─── Navigation item type ─────────────────────────────────────
interface NavItem {
  label: string;
  view: ActiveView;
  icon: ReactNode;
  premiumOnly?: boolean;
  group?: string; // section header key
}

// ─── Section header label keys ────────────────────────────────
const GROUP_LABEL_KEYS: Record<string, string> = {
  main: "sidebar.main",
  management: "sidebar.management",
  academic: "sidebar.academic",
  premium: "sidebar.premium",
  tracking: "sidebar.tracking",
  results: "sidebar.results",
};

// ─── Role-based navigation maps (use i18n keys) ───────────────
const NAV_ITEMS: Record<string, NavItem[]> = {
  ADMIN: [
    { label: "nav.dashboard", view: "dashboard", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, group: "main" },
    { label: "nav.admin", view: "admin", icon: <Building2 className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.users", view: "users", icon: <Users className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.settings", view: "settings", icon: <Settings className="h-[18px] w-[18px]" />, group: "management" },
  ],
  NAZIM: [
    { label: "nav.dashboard", view: "dashboard", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, group: "main" },
    { label: "nav.classes", view: "classes", icon: <BookOpen className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.students", view: "students", icon: <GraduationCap className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.teachers", view: "teachers", icon: <UserCheck className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.accounts", view: "accounts", icon: <Users className="h-[18px] w-[18px]" />, group: "management" },
    { label: "nav.exams", view: "exams", icon: <FileCheck className="h-[18px] w-[18px]" />, premiumOnly: true, group: "academic" },
    { label: "nav.results", view: "results", icon: <Trophy className="h-[18px] w-[18px]" />, premiumOnly: true, group: "academic" },
    { label: "nav.reports", view: "reports", icon: <FileText className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
    { label: "nav.holidays", view: "holidays", icon: <CalendarOff className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
    { label: "nav.announcements", view: "announcements", icon: <Megaphone className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
    { label: "nav.fees", view: "fees", icon: <Wallet className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
    { label: "nav.backup", view: "backup", icon: <HardDrive className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
    { label: "nav.settings", view: "settings", icon: <Settings className="h-[18px] w-[18px]" />, premiumOnly: true, group: "premium" },
  ],
  USTAD: [
    { label: "nav.dashboard", view: "dashboard", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, group: "main" },
    { label: "nav.diary", view: "diary", icon: <BookMarked className="h-[18px] w-[18px]" />, group: "academic" },
    { label: "nav.attendance", view: "attendance", icon: <ClipboardCheck className="h-[18px] w-[18px]" />, group: "academic" },
    { label: "nav.students", view: "students", icon: <GraduationCap className="h-[18px] w-[18px]" />, group: "management" },
  ],
  MUMTAHIN: [
    { label: "nav.dashboard", view: "dashboard", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, group: "main" },
    { label: "nav.resultEntry", view: "results", icon: <FileEdit className="h-[18px] w-[18px]" />, group: "results" },
  ],
  PARENT: [
    { label: "nav.dashboard", view: "dashboard", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, group: "main" },
  ],
};

// ─── Role display name keys ───────────────────────────────────
const ROLE_LABEL_KEYS: Record<string, string> = {
  ADMIN: "roles.admin",
  NAZIM: "roles.nazim",
  USTAD: "roles.ustad",
  MUMTAHIN: "roles.mumtahin",
  PARENT: "roles.parent",
};

// ─── Active view label keys ───────────────────────────────────
const VIEW_LABEL_KEYS: Record<string, string> = {
  dashboard: "viewLabels.dashboard",
  classes: "viewLabels.classes",
  students: "viewLabels.students",
  teachers: "viewLabels.teachers",
  diary: "viewLabels.diary",
  attendance: "viewLabels.attendance",
  exams: "viewLabels.exams",
  results: "viewLabels.results",
  holidays: "viewLabels.holidays",
  settings: "viewLabels.settings",
  admin: "viewLabels.admin",
  reports: "viewLabels.reports",
  parent: "viewLabels.parent",
  users: "viewLabels.users",
  accounts: "viewLabels.accounts",
  announcements: "viewLabels.announcements",
  fees: "viewLabels.fees",
  backup: "viewLabels.backup",
};

// ─── Group nav items by their group key ───────────────────────
function groupNavItems(items: NavItem[], t: (key: string) => string) {
  const groups: { key: string; labelKey: string; items: NavItem[] }[] = [];
  const groupOrder: string[] = [];

  for (const item of items) {
    const groupKey = item.group || "main";
    if (!groupOrder.includes(groupKey)) {
      groupOrder.push(groupKey);
    }
  }

  for (const key of groupOrder) {
    const groupItems = items.filter((i) => (i.group || "main") === key);
    groups.push({
      key,
      labelKey: GROUP_LABEL_KEYS[key] || `sidebar.${key}`,
      items: groupItems,
    });
  }

  return groups;
}

// ─── Groups that are always expanded (cannot be collapsed) ────
// Note: For USTAD role, "academic" is also always open (handled in SidebarContent)
const ALWAYS_OPEN_GROUPS = new Set(["main"]);

// ─── Quick Controls (Dark Mode + Language) ────────────────────
function QuickControls() {
  const { language, setLanguage } = useAppStore();
  const { t, isUrdu } = useTranslation();

  // ── Dark mode state ──
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("dmd-dark-mode");
    return saved === "true" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
  });

  // Apply dark class on mount based on initial state
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleDarkModeToggle = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("dmd-dark-mode", String(next));
    if (next) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      {/* Sync Button */}
      <SyncButton />
      {/* Dark Mode Toggle */}
      <button
        onClick={handleDarkModeToggle}
        className="flex items-center justify-center h-9 w-9 rounded-lg bg-muted/50 hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-all duration-200 dark:bg-muted/30 dark:hover:bg-muted/60"
        aria-label={t("settings.darkMode")}
        title={darkMode ? t("settings.lightMode") || "Light Mode" : t("settings.darkMode")}
      >
        {darkMode ? (
          <Sun className="h-4 w-4 text-amber-500 dark:text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>
      {/* Language Toggle */}
      <div className="flex items-center gap-0.5">
        <button
          onClick={() => setLanguage("ur")}
          className={`flex items-center justify-center h-8 min-w-[36px] px-2 rounded-md text-[11px] font-bold transition-all duration-200 ${
            language === "ur"
              ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 dark:shadow-emerald-400/20"
              : "bg-muted/40 text-muted-foreground/80 hover:bg-muted/70 hover:text-muted-foreground"
          }`}
          style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
        >
          اردو
        </button>
        <button
          onClick={() => setLanguage("en")}
          className={`flex items-center justify-center h-8 min-w-[36px] px-2 rounded-md text-[11px] font-bold transition-all duration-200 ${
            language === "en"
              ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 dark:shadow-emerald-400/20"
              : "bg-muted/40 text-muted-foreground/80 hover:bg-muted/70 hover:text-muted-foreground"
          }`}
        >
          EN
        </button>
      </div>
    </div>
  );
}

// ─── Sidebar content (shared between desktop & mobile) ────────
function SidebarContent({ onNavClick }: { onNavClick?: () => void }) {
  const { data: session } = useSession();
  const { activeView, setActiveView, showPremiumPopup } = useAppStore();
  const { t, dir, isUrdu } = useTranslation();

  // Track which groups are open (main is always open; academic too for teachers)
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const userRole = (session?.user as any)?.role || "";
    const initial = new Set(["main"]);
    // Auto-expand academic section for teachers (their primary nav items)
    if (userRole === "USTAD") initial.add("academic");
    return initial;
  });

  const toggleGroup = (key: string) => {
    if (ALWAYS_OPEN_GROUPS.has(key)) return;
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const user = session?.user as
    | {
        name?: string;
        email?: string;
        role?: string;
        isPremium?: boolean;
        status?: string;
        madrasaName?: string;
      }
    | undefined;

  const role = user?.role || "";
  const isPremium = user?.isPremium || false;
  const status = user?.status || "";
  const madrasaName = user?.madrasaName || "";
  const navItems = NAV_ITEMS[role] || [];

  const isNormalNazim = role === "NAZIM" && !isPremium;

  // Views that are free for all NAZIM (basic + premium)
  const FREE_NAZIM_VIEWS = new Set(["exams", "results", "reports"]);

  const handleNavClick = (item: NavItem) => {
    // NAZIM basic users: free views are accessible, premium views show popup
    if (isNormalNazim && item.premiumOnly && !FREE_NAZIM_VIEWS.has(item.view)) {
      showPremiumPopup(t(item.label));
    } else {
      setActiveView(item.view);
    }
    onNavClick?.();
  };

  const groupedNav = groupNavItems(navItems, t);

  return (
    <div className="flex h-full flex-col" dir={dir}>
      {/* ── App Logo Header ── */}
      <div className="flex flex-col items-center gap-2 px-5 pt-6 pb-4">
        {/* Logo Image with white background */}
        <div
          className="flex items-center justify-center h-12 w-12 rounded-xl bg-white/90 dark:bg-card/90 p-0.5 border border-[#D4A853] shadow-[0_0_10px_rgba(212,168,83,0.4)]"
        >
          <img
            src="/logo.png"
            alt={t("app.name")}
            className="w-full h-full rounded-lg object-contain"
          />
        </div>
        {/* App Name - Gradient Text */}
        <h2
          className="text-[14px] font-extrabold bg-gradient-to-l from-emerald-600 to-emerald-500 bg-clip-text text-transparent tracking-tight leading-tight text-center"
          style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
        >
          {t("app.name")}
        </h2>
        {madrasaName && (
          <p
            className="text-[11px] text-muted-foreground/70 text-center max-w-[200px] truncate leading-relaxed mt-0.5"
            style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
          >
            {madrasaName}
          </p>
        )}
      </div>

      <Separator className="mx-4 opacity-40" />

      {/* ── Navigation ── */}
      <ScrollArea className="flex-1 px-3 py-2">
        <nav className="flex flex-col gap-0.5">
          {groupedNav.map((group) => {
            // For USTAD role, "academic" group is always open (their primary nav items)
            const isAlwaysOpen = ALWAYS_OPEN_GROUPS.has(group.key) || (role === "USTAD" && group.key === "academic");
            const isOpen = isAlwaysOpen || openGroups.has(group.key);

            return (
              <div key={group.key}>
                {/* Section header — always a clickable div for simplicity */}
                <div
                  className={`flex items-center px-3 pt-4 pb-1.5 ${!isAlwaysOpen ? 'cursor-pointer hover:bg-muted/30 rounded-lg transition-colors' : ''}`}
                  style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
                  onClick={!isAlwaysOpen ? () => toggleGroup(group.key) : undefined}
                >
                  {!isAlwaysOpen && (
                    <ChevronDown
                      className={`h-3 w-3 ${isUrdu ? 'ml-1.5' : 'mr-1.5'} text-muted-foreground/80 transition-transform duration-200 ${
                        isOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                    {t(group.labelKey)}
                  </span>
                  <div className={`flex-1 ${isUrdu ? 'mr-2' : 'ml-2'} h-px bg-border/40`} />
                  {!isAlwaysOpen && (
                    <span className="text-[9px] text-muted-foreground/70 mr-1">
                      {group.items.length}
                    </span>
                  )}
                </div>

                {/* Nav items in group */}
                {isOpen && (
                  <div className="flex flex-col gap-0.5">
                    {group.items.map((item) => {
                      const isActive = activeView === item.view;
                      const isLocked = isNormalNazim && item.premiumOnly && !FREE_NAZIM_VIEWS.has(item.view);

                      return (
                        <Button
                          key={item.label}
                          variant="ghost"
                          className={`w-full justify-start gap-3 h-10 px-3 ${isUrdu ? 'text-right' : 'text-left'} rounded-xl transition-all duration-200 group ${
                            isActive && !isLocked
                              ? "sidebar-active-item bg-emerald-500 text-white shadow-md shadow-emerald-500/20 dark:shadow-emerald-400/15 hover:bg-emerald-500/90 hover:text-white"
                              : isLocked
                              ? "text-muted-foreground/70 hover:bg-amber-50/50 hover:text-muted-foreground/80 dark:hover:bg-amber-900/10"
                              : "text-foreground/70 hover:bg-emerald-50/60 hover:text-foreground/90 dark:hover:bg-emerald-900/10"
                          }`}
                          onClick={() => handleNavClick(item)}
                          style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
                        >
                          <span className={`shrink-0 ${isActive && !isLocked ? "text-white" : ""}`}>
                            {item.icon}
                          </span>
                          <span className={`flex-1 ${isUrdu ? 'text-right' : 'text-left'} text-[13px] font-medium ${isLocked ? "opacity-60" : ""}`}>
                            {t(item.label)}
                          </span>
                          {isLocked && (
                            <Lock className="h-3 w-3 shrink-0 text-amber-400/70 dark:text-amber-400 group-hover:text-amber-500 dark:group-hover:text-amber-400 transition-colors" />
                          )}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator className="mx-4 opacity-40" />

      {/* ── User Profile & Logout ── */}
      <div className="px-3 py-4 space-y-3">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-gradient-to-br from-muted/40 to-muted/20">
          <Avatar className="h-9 w-9 ring-2 ring-emerald-500/15 shrink-0">
            <AvatarFallback className="bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-700 text-xs font-bold dark:from-emerald-900/40 dark:to-emerald-800/40 dark:text-emerald-400">
              {user?.name?.charAt(0) || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p
              className="text-sm font-semibold truncate leading-tight"
              style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
            >
              {user?.name || t("roles.admin")}
            </p>
            <div className="flex items-center gap-1 flex-wrap mt-1">
              <Badge
                variant="secondary"
                className="text-[9px] px-1.5 py-0 rounded-md font-medium bg-emerald-50 text-emerald-700 border-emerald-200/50 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/30"
                style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
              >
                {t(ROLE_LABEL_KEYS[role] || "roles.admin")}
              </Badge>
              {isPremium && (
                <Badge
                  className="text-[9px] px-1.5 py-0 rounded-md font-medium bg-gradient-to-l from-amber-50 to-yellow-50 text-amber-700 border-amber-200/60 dark:from-amber-900/25 dark:to-yellow-900/25 dark:text-amber-400 dark:border-amber-700/40"
                  style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
                >
                  <Crown className="h-2.5 w-2.5 ml-0.5 fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400" />
                  {t("common.premium")}
                </Badge>
              )}
              {status === "PENDING" && (
                <Badge
                  variant="destructive"
                  className="text-[9px] px-1.5 py-0 rounded-md font-medium"
                  style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
                >
                  <AlertTriangle className="h-2.5 w-2.5 ml-0.5" />
                  {t("dashboard.pending")}
                </Badge>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full gap-2 h-9 text-[13px] rounded-xl text-muted-foreground/80 hover:bg-red-50/70 hover:text-red-600 hover:border-red-200/50 transition-all duration-200 dark:hover:bg-red-900/10 dark:hover:text-red-400"
          onClick={async () => {
            await signOut({ redirect: false });
            window.location.href = "/";
          }}
          style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
        >
          <LogOut className="h-4 w-4" />
          {t("sidebar.logout")}
        </Button>
        {/* Designer credit — 50% transparent */}
        <p
          className="text-center text-[9px] opacity-70 text-muted-foreground select-none"
          style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif", letterSpacing: "0.5px" } : { letterSpacing: "0.5px" }}
        >
          {t("common.designerCredit")}
        </p>
      </div>
    </div>
  );
}

// ─── Main AppShell ────────────────────────────────────────────
export default function AppShell({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const { activeView, sidebarOpen, setSidebarOpen } = useAppStore();
  const [appLoaded, setAppLoaded] = useState(false);
  const isMobile = useIsMobile();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as
    | {
        name?: string;
        email?: string;
        role?: string;
        isPremium?: boolean;
        status?: string;
        madrasaName?: string;
      }
    | undefined;

  const madrasaName = user?.madrasaName || "";
  const currentTitle = t(VIEW_LABEL_KEYS[activeView] || "viewLabels.dashboard");

  // ── Swipe gesture for mobile sidebar ──
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchStartNearEdge = useRef(false);

  // Edge zone width in pixels — only swipes starting within this distance
  // from the screen edge qualify as "open sidebar" gestures.
  const EDGE_ZONE = 30;
  // Minimum swipe distance to trigger action
  const SWIPE_THRESHOLD = 50;

  const handleTouchStart = useCallback((e: TouchEvent) => {
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;
    touchStartX.current = x;
    touchStartY.current = y;

    // Determine if the touch started near the relevant edge
    // Urdu (RTL): swipe left-to-right → starts from LEFT edge
    // English (LTR): swipe right-to-left → starts from RIGHT edge
    if (isUrdu) {
      // RTL: left edge (swipe goes towards the right side where panel lives)
      touchStartNearEdge.current = x <= EDGE_ZONE;
    } else {
      // LTR: right edge (swipe goes towards the left side where panel lives)
      touchStartNearEdge.current = x >= window.innerWidth - EDGE_ZONE;
    }
  }, [isUrdu]);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const diffX = touchEndX - touchStartX.current;
    const diffY = Math.abs(touchEndY - touchStartY.current);

    // Only trigger if horizontal swipe is dominant and significant
    if (Math.abs(diffX) > SWIPE_THRESHOLD && Math.abs(diffX) > diffY * 1.5) {
      if (isUrdu) {
        // RTL layout: swipe RIGHT (positive diffX) = OPEN sidebar from right, swipe LEFT = CLOSE
        if (diffX > 0 && !sidebarOpen && touchStartNearEdge.current) {
          setSidebarOpen(true);
        } else if (diffX < 0 && sidebarOpen) {
          setSidebarOpen(false);
        }
      } else {
        // LTR layout: swipe LEFT (negative diffX) = OPEN sidebar from left, swipe RIGHT = CLOSE
        if (diffX < 0 && !sidebarOpen && touchStartNearEdge.current) {
          setSidebarOpen(true);
        } else if (diffX > 0 && sidebarOpen) {
          setSidebarOpen(false);
        }
      }
    }
  }, [sidebarOpen, setSidebarOpen, isUrdu]);

  useEffect(() => {
    if (!isMobile) return;
    // Attach swipe listeners to the entire document so gestures work
    // regardless of whether the user touches the header, main, etc.
    document.addEventListener("touchstart", handleTouchStart, { passive: true });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isMobile, handleTouchStart, handleTouchEnd]);

  useEffect(() => {
    // Mark app as loaded after a short delay for splash screen
    const timer = setTimeout(() => setAppLoaded(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
    {!appLoaded && <LoadingSplash />}
    <div className={`min-h-screen flex flex-col bg-muted/20 ${appLoaded ? '' : 'opacity-0 pointer-events-none'}`} dir={dir}>
      <div className="flex flex-1">
        {/* ── Desktop Sidebar ── */}
        {!isMobile && (
          <aside
            className={`w-[240px] sm:w-[280px] shrink-0 ${isUrdu ? "border-l" : "border-r"} border-border/50 shadow-sm glass-strong h-screen sticky top-0 overflow-hidden`}
          >
            <SidebarContent />
          </aside>
        )}

        {/* ── Main Content Area ── */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* ── Mobile Header ── */}
          {isMobile && (
            <header className="sticky top-0 z-40 flex h-14 items-center gap-2 sm:gap-3 border-b border-border/50 glass px-3 sm:px-4">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 h-10 w-10 rounded-xl hover:bg-emerald-50/60 dark:hover:bg-emerald-900/10"
                onClick={() => setSidebarOpen(true)}
                aria-label={t("sidebar.openMenu")}
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div className="flex-1 min-w-0">
                <h1
                  className="text-base font-bold truncate"
                  style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}
                >
                  {currentTitle}
                </h1>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 h-10 w-10 rounded-lg hover:bg-emerald-50/60 dark:hover:bg-emerald-900/10 text-muted-foreground/70"
                onClick={() => window.dispatchEvent(new CustomEvent("open-global-search"))}
                aria-label={t("search.title") || "Search"}
              >
                <Search className="h-4 w-4" />
              </Button>
              <NotificationCenter />
              <QuickControls />
            </header>
          )}

          {/* ── Desktop Header Bar ── */}
          {!isMobile && (
            <header className="sticky top-0 z-40 flex h-12 items-center justify-end gap-3 border-b border-border/30 glass px-5">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-2 text-muted-foreground/70 hover:text-foreground text-xs rounded-lg"
                onClick={() => window.dispatchEvent(new CustomEvent("open-global-search"))}
                aria-label={t("search.title") || "Search"}
              >
                <Search className="h-4 w-4" />
                <span className="hidden md:inline" style={isUrdu ? { fontFamily: "'Noto Naskh Arabic', serif" } : {}}>
                  {t("search.title") || "Search"}
                </span>
                <kbd className="hidden md:inline-flex h-5 items-center rounded border border-border bg-muted/50 px-1 text-[9px] font-mono text-muted-foreground/80">
                  {typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"}K
                </kbd>
              </Button>
              <NotificationCenter />
              <QuickControls />
            </header>
          )}

          {/* ── Content ── */}
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background/40">
            {children}
          </main>

          {/* ── Footer ── */}
          <AppFooter />
        </div>
      </div>

      {/* ── Mobile Sheet Sidebar ── */}
      {isMobile && (
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side={isUrdu ? "right" : "left"} className="w-[280px] sm:w-[300px] p-0 bg-sidebar overflow-hidden">
            <SheetHeader className="sr-only">
              <SheetTitle>{t("sidebar.menu")}</SheetTitle>
            </SheetHeader>
            <SidebarContent onNavClick={() => setSidebarOpen(false)} />
          </SheetContent>
        </Sheet>
      )}

      {/* ── Premium Popup ── */}
      <PremiumPopup />

      {/* ── Keyboard Shortcuts Modal ── */}
      <KeyboardShortcutsModal />

      {/* ── Global Search ── */}
      <GlobalSearch />
    </div>
    </>
  );
}
