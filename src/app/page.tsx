"use client";

import { useSession } from "next-auth/react";
import LoginPage from "@/components/login-page";
import AppShell from "@/components/app-shell";
import ViewErrorBoundary from "@/components/view-error-boundary";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { setCacheUserContext } from "@/lib/data-cache";
import React, { useEffect, useRef, useState, Suspense, lazy } from "react";

// ── Lazy-loaded view components (not shown on initial load) ──
const Dashboard = lazy(() => import("@/components/dashboard"));
const ParentPortal = lazy(() => import("@/components/parent-portal"));
const ClassManagement = lazy(() => import("@/components/classes"));
const StudentManagement = lazy(() => import("@/components/students"));
const TeachersManagement = lazy(() => import("@/components/teachers"));
const DailyDiary = lazy(() => import("@/components/diary"));
const Attendance = lazy(() => import("@/components/attendance"));
const HolidaysManagement = lazy(() => import("@/components/holidays"));
const ExamManagement = lazy(() => import("@/components/exams"));
const Results = lazy(() => import("@/components/results"));
const Reports = lazy(() => import("@/components/reports"));
const Settings = lazy(() => import("@/components/settings"));
const AdminSettings = lazy(() => import("@/components/admin-settings"));
const AdminPanel = lazy(() => import("@/components/admin-panel"));
const Accounts = lazy(() => import("@/components/accounts"));
const Announcements = lazy(() => import("@/components/announcements"));
const FeeManagement = lazy(() => import("@/components/fee-management"));
const BackupPage = lazy(() => import("@/components/backup-page"));
const AboutAppModal = lazy(() => import("@/components/about-app-modal"));
const PWAInstallPrompt = lazy(() => import("@/components/pwa-install-prompt"));

// ── Simple loading fallback for lazy-loaded components ──
function LazyFallback() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span className="text-sm text-muted-foreground">Loading...</span>
      </div>
    </div>
  );
}

export default function Home() {
  const { data: session, status } = useSession();
  const { activeView } = useAppStore();
  const { t, dir, isUrdu } = useTranslation();
  const prevUserIdRef = useRef<string | null>(null);
  const [sessionTimedOut, setSessionTimedOut] = useState(false);

  const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

  // Sync cache user context with session changes
  useEffect(() => {
    const userId = (session?.user as any)?.id || null;
    if (prevUserIdRef.current !== userId) {
      setCacheUserContext(userId);
      prevUserIdRef.current = userId;
    }
  }, [session]);

  // Timeout for session loading - show login page after 8 seconds if still loading
  useEffect(() => {
    if (status === "loading") {
      const timer = setTimeout(() => {
        setSessionTimedOut(true);
      }, 8000);
      return () => clearTimeout(timer);
    }
    // Reset timeout flag when session resolves (via re-render, not setState in effect)
  }, [status]);

  // Derive sessionTimedOut reset from status change
  const effectiveTimedOut = sessionTimedOut && status === "loading";

  // If session timed out while loading, treat as unauthenticated
  if (status === "loading" && !effectiveTimedOut) {
    return (
      <div
        className="min-h-screen flex items-center justify-center relative overflow-hidden"
        dir={dir}
        style={{
          background:
            "linear-gradient(135deg, oklch(0.15 0.04 160) 0%, oklch(0.18 0.05 165) 25%, oklch(0.22 0.07 160) 50%, oklch(0.18 0.05 155) 75%, oklch(0.15 0.04 160) 100%)",
        }}
      >
        {/* Subtle pattern overlay */}
        <div
          className="fixed inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage: `
              radial-gradient(circle at 20% 30%, oklch(0.8 0.15 160) 1px, transparent 1px),
              radial-gradient(circle at 80% 20%, oklch(0.8 0.15 160) 1px, transparent 1px),
              radial-gradient(circle at 60% 70%, oklch(0.8 0.15 160) 1px, transparent 1px)
            `,
            backgroundSize: "120px 120px",
          }}
        />

        <div className="flex flex-col items-center gap-5 relative z-10">
          {/* Logo with glow animation */}
          <div className="relative">
            <div
              className="absolute -inset-3 rounded-3xl opacity-30 animate-pulse"
              style={{
                background: "radial-gradient(circle, oklch(0.42 0.13 160 / 0.4), transparent 70%)",
              }}
            />
            <div className="relative flex items-center justify-center h-16 w-16 rounded-2xl bg-white/10 backdrop-blur-sm p-0.5 border border-white/20 shadow-lg">
              <img
                src="/logo.png"
                alt={t("app.name")}
                className="w-full h-full rounded-xl object-contain"
              />
            </div>
          </div>

          {/* App name */}
          <h1
            className="text-lg font-bold text-white/80 tracking-wide"
            style={isUrdu ? urdu : undefined}
          >
            {t("app.name")}
          </h1>

          {/* Loading dots */}
          <div className="flex items-center gap-2">
            <div
              className="h-2 w-2 rounded-full animate-bounce"
              style={{
                backgroundColor: "oklch(0.65 0.15 160)",
                animationDelay: "0ms",
              }}
            />
            <div
              className="h-2 w-2 rounded-full animate-bounce"
              style={{
                backgroundColor: "oklch(0.65 0.15 160)",
                animationDelay: "150ms",
              }}
            />
            <div
              className="h-2 w-2 rounded-full animate-bounce"
              style={{
                backgroundColor: "oklch(0.65 0.15 160)",
                animationDelay: "300ms",
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!session || effectiveTimedOut) {
    return <LoginPage />;
  }

  // ── Render active view content ──
  const renderContent = () => {
    switch (activeView) {
      case "dashboard": {
        const userRole = (session.user as any)?.role || "";
        return (
          <ViewErrorBoundary viewKey="dashboard">
            <Suspense fallback={<LazyFallback />}>
              {userRole === "PARENT" ? <ParentPortal /> : <Dashboard />}
            </Suspense>
          </ViewErrorBoundary>
        );
      }
      case "classes":
        return (
          <ViewErrorBoundary viewKey="classes">
            <Suspense fallback={<LazyFallback />}>
              <ClassManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "students":
        return (
          <ViewErrorBoundary viewKey="students">
            <Suspense fallback={<LazyFallback />}>
              <StudentManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "teachers":
        return (
          <ViewErrorBoundary viewKey="teachers">
            <Suspense fallback={<LazyFallback />}>
              <TeachersManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "diary":
        return (
          <ViewErrorBoundary viewKey="diary">
            <Suspense fallback={<LazyFallback />}>
              <DailyDiary />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "attendance":
        return (
          <ViewErrorBoundary viewKey="attendance">
            <Suspense fallback={<LazyFallback />}>
              <Attendance />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "holidays":
        return (
          <ViewErrorBoundary viewKey="holidays">
            <Suspense fallback={<LazyFallback />}>
              <HolidaysManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "exams":
        return (
          <ViewErrorBoundary viewKey="exams">
            <Suspense fallback={<LazyFallback />}>
              <ExamManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "results":
        return (
          <ViewErrorBoundary viewKey="results">
            <Suspense fallback={<LazyFallback />}>
              <Results />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "reports":
        return (
          <ViewErrorBoundary viewKey="reports">
            <Suspense fallback={<LazyFallback />}>
              <Reports />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "settings": {
        const userRole = (session.user as any)?.role || "";
        return (
          <ViewErrorBoundary viewKey="settings">
            <Suspense fallback={<LazyFallback />}>
              {userRole === "ADMIN" ? <AdminSettings /> : <Settings />}
            </Suspense>
          </ViewErrorBoundary>
        );
      }
      case "admin":
        return (
          <ViewErrorBoundary viewKey="admin">
            <Suspense fallback={<LazyFallback />}>
              <AdminPanel />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "accounts":
        return (
          <ViewErrorBoundary viewKey="accounts">
            <Suspense fallback={<LazyFallback />}>
              <Accounts />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "announcements":
        return (
          <ViewErrorBoundary viewKey="announcements">
            <Suspense fallback={<LazyFallback />}>
              <Announcements />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "fees":
        return (
          <ViewErrorBoundary viewKey="fees">
            <Suspense fallback={<LazyFallback />}>
              <FeeManagement />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "backup":
        return (
          <ViewErrorBoundary viewKey="backup">
            <Suspense fallback={<LazyFallback />}>
              <BackupPage />
            </Suspense>
          </ViewErrorBoundary>
        );
      case "parent":
        return (
          <ViewErrorBoundary viewKey="parent">
            <Suspense fallback={<LazyFallback />}>
              <ParentPortal />
            </Suspense>
          </ViewErrorBoundary>
        );
      default:
        return (
          <div
            className="flex items-center justify-center h-full min-h-[60vh]"
            dir={dir}
          >
            <div className="text-center space-y-5">
              <div className="flex justify-center">
                <div className="flex items-center justify-center w-20 h-20 rounded-2xl bg-white/90 dark:bg-card/90 p-0.5 border border-[#D4A853] shadow-[0_0_10px_rgba(212,168,83,0.4)]">
                  <img
                    src="/logo.png"
                    alt={t("app.name")}
                    className="w-full h-full rounded-xl object-contain float-animation"
                  />
                </div>
              </div>
              <div>
                <h2 className="text-2xl font-bold gradient-text">{t("app.welcome")}</h2>
                <p className="text-muted-foreground text-sm mt-2">
                  {t("app.welcomeMsg")}
                </p>
              </div>
              {/* Designer credit — 50% transparent */}
              <p
                className="text-[10px] opacity-50 text-muted-foreground select-none mt-8"
                style={{ letterSpacing: "0.5px" }}
              >
                {t("common.designerCredit")}
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <>
      <AppShell>{renderContent()}</AppShell>
      <Suspense fallback={null}>
        <AboutAppModal />
        <PWAInstallPrompt />
      </Suspense>
    </>
  );
}
