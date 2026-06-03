"use client";

import { useSession } from "next-auth/react";
import LoginPage from "@/components/login-page";
import AppShell from "@/components/app-shell";
import Dashboard from "@/components/dashboard";
import ClassManagement from "@/components/classes";
import StudentManagement from "@/components/students";
import TeachersManagement from "@/components/teachers";
import DailyDiary from "@/components/diary";
import Attendance from "@/components/attendance";
import HolidaysManagement from "@/components/holidays";
import ExamManagement from "@/components/exams";
import Results from "@/components/results";
import Reports from "@/components/reports";
import Settings from "@/components/settings";
import AdminSettings from "@/components/admin-settings";
import AdminPanel from "@/components/admin-panel";
import ParentPortal from "@/components/parent-portal";
import Accounts from "@/components/accounts";
import Announcements from "@/components/announcements";
import AboutAppModal from "@/components/about-app-modal";
import PWAInstallPrompt from "@/components/pwa-install-prompt";
import { ErrorBoundary } from "@/components/error-boundary";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { setCacheUserContext } from "@/lib/data-cache";
import { useEffect, useRef } from "react";

export default function Home() {
  const { data: session, status } = useSession();
  const { activeView } = useAppStore();
  const { t, dir } = useTranslation();
  const prevUserIdRef = useRef<string | null>(null);

  // Sync cache user context with session changes
  useEffect(() => {
    const userId = (session?.user as any)?.id || null;
    if (prevUserIdRef.current !== userId) {
      setCacheUserContext(userId);
      prevUserIdRef.current = userId;
    }
  }, [session]);

  if (status === "loading") {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-background to-emerald-50/30"
        dir={dir}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-white/90 dark:bg-card/90 p-0.5 border border-[#D4A853] shadow-[0_0_10px_rgba(212,168,83,0.4)]">
              <img
                src="/logo.png"
                alt={t("app.name")}
                className="w-full h-full rounded-xl object-contain"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-2 border-background bg-emerald-500 animate-pulse" />
          </div>
          <p className="text-muted-foreground text-sm font-medium">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  // ── Render active view content ──
  const renderContent = () => {
    switch (activeView) {
      case "dashboard": {
        const userRole = (session.user as any)?.role || "";
        return userRole === "PARENT" ? <ParentPortal /> : <Dashboard />;
      }
      case "classes":
        return <ClassManagement />;
      case "students":
        return <StudentManagement />;
      case "teachers":
        return <TeachersManagement />;
      case "diary":
        return <DailyDiary />;
      case "attendance":
        return <Attendance />;
      case "holidays":
        return <HolidaysManagement />;
      case "exams":
        return <ExamManagement />;
      case "results":
        return <Results />;
      case "reports":
        return <Reports />;
      case "settings": {
        const userRole = (session.user as any)?.role || "";
        return userRole === "ADMIN" ? <AdminSettings /> : <Settings />;
      }
      case "admin":
        return <AdminPanel />;
      case "accounts":
        return <Accounts />;
      case "announcements":
        return <Announcements />;
      case "parent":
        return <ParentPortal />;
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
    <ErrorBoundary>
      <AppShell>{renderContent()}</AppShell>
      <AboutAppModal />
      <PWAInstallPrompt />
    </ErrorBoundary>
  );
}
