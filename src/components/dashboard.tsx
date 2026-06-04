"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  CheckCircle,
  XCircle,
  Crown,
  ClipboardCheck,
  FileCheck,
  BookMarked,
  Plus,
  AlertTriangle,
  MessageCircle,
  Clock,
  UserCheck,
  UserX,
  CalendarClock,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Eye,
  ChevronDown,
  Megaphone,
  TrendingUp,
  Zap,
  CalendarDays,
  ArrowUpRight,
  Download,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cachedFetch } from "@/lib/data-cache";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Session user type ───────────────────────────────────────
interface SessionUser {
  id?: string;
  name?: string;
  email?: string;
  username?: string;
  phone?: string;
  role?: string;
  status?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
  madrasaAddress?: string;
  madrasaPhone?: string;
  madrasaIsPremium?: boolean;
}

// ─── Count-Up Animation Hook ─────────────────────────────────
function useCountUp(end: number, duration = 1200) {
  const [count, setCount] = useState(0);
  const prevEnd = useRef(0);

  useEffect(() => {
    if (end === prevEnd.current) return;
    prevEnd.current = end;

    let startTime: number | null = null;
    let animationFrame: number;
    const targetVal = end;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      // easeOutExpo for a satisfying deceleration
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setCount(Math.floor(targetVal * eased));
      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration]);

  return count;
}

// ─── Circular Progress Component ─────────────────────────────
function CircularProgress({
  value,
  size = 100,
  strokeWidth = 10,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
}) {
  const { isUrdu } = useTranslation();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-emerald-100 dark:text-emerald-900/30"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="text-emerald-500 transition-all duration-1000 ease-out"
        />
      </svg>
      <span
        className="absolute text-base font-bold text-emerald-700 dark:text-emerald-400"
        style={isUrdu ? urdu : undefined}
      >
        {Math.round(value)}%
      </span>
    </div>
  );
}

// ─── Section Header Component ────────────────────────────────
function SectionHeader({
  icon,
  title,
  accentColor = "emerald",
  isUrduStyle,
}: {
  icon: React.ReactNode;
  title: string;
  accentColor?: string;
  isUrduStyle?: boolean;
}) {
  const accentMap: Record<string, string> = {
    emerald: "from-emerald-500 to-emerald-400 dark:from-emerald-400 dark:to-emerald-300",
    amber: "from-amber-500 to-amber-400 dark:from-amber-400 dark:to-amber-300",
    blue: "from-blue-500 to-blue-400 dark:from-blue-400 dark:to-blue-300",
    purple: "from-purple-500 to-purple-400 dark:from-purple-400 dark:to-purple-300",
  };

  const iconBgMap: Record<string, string> = {
    emerald: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
    amber: "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400",
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
    purple: "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400",
  };

  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-sm ${iconBgMap[accentColor] || iconBgMap.emerald}`}>
        {icon}
      </div>
      <div className="flex items-center gap-2 flex-1">
        <h2
          className="text-lg font-bold text-foreground"
          style={isUrduStyle ? urdu : undefined}
        >
          {title}
        </h2>
        <div className={`h-0.5 flex-1 rounded-full bg-gradient-to-l ${accentMap[accentColor] || accentMap.emerald} opacity-20 max-w-24`} />
      </div>
    </div>
  );
}

// ─── Stat Card Component ─────────────────────────────────────
function StatCard({
  title,
  value,
  icon,
  color = "emerald",
  subtitle,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color?: string;
  subtitle?: string;
}) {
  const { isUrdu } = useTranslation();
  const numericValue = typeof value === "number" ? value : 0;
  const animatedValue = useCountUp(numericValue);

  const iconBgMap: Record<string, string> = {
    emerald: "bg-gradient-to-br from-emerald-400 to-emerald-500 dark:from-emerald-500 dark:to-emerald-600 shadow-emerald-200/50 dark:shadow-emerald-900/30",
    teal: "bg-gradient-to-br from-teal-400 to-teal-500 dark:from-teal-500 dark:to-teal-600 shadow-teal-200/50 dark:shadow-teal-900/30",
    cyan: "bg-gradient-to-br from-cyan-400 to-teal-500 dark:from-cyan-500 dark:to-teal-600 shadow-cyan-200/50 dark:shadow-cyan-900/30",
    blue: "bg-gradient-to-br from-blue-400 to-blue-500 dark:from-blue-500 dark:to-blue-600 shadow-blue-200/50 dark:shadow-blue-900/30",
    amber: "bg-gradient-to-br from-amber-400 to-amber-500 dark:from-amber-500 dark:to-amber-600 shadow-amber-200/50 dark:shadow-amber-900/30",
    purple: "bg-gradient-to-br from-purple-400 to-purple-500 dark:from-purple-500 dark:to-purple-600 shadow-purple-200/50 dark:shadow-purple-900/30",
    rose: "bg-gradient-to-br from-rose-400 to-rose-500 dark:from-rose-500 dark:to-rose-600 shadow-rose-200/50 dark:shadow-rose-900/30",
  };

  const gradientMap: Record<string, string> = {
    emerald: "stat-card-emerald",
    teal: "stat-card-teal",
    cyan: "stat-card-cyan",
    blue: "stat-card-blue",
    amber: "stat-card-amber",
    purple: "stat-card-purple",
    rose: "stat-card-rose",
  };

  return (
    <Card className={`group overflow-hidden border-0 shadow-sm hover:shadow-lg transition-all duration-300 rounded-2xl hover:-translate-y-0.5 hover:border-emerald-200/50 dark:hover:border-emerald-800/50 ${gradientMap[color] || gradientMap.emerald}`}>
      <CardContent className="p-3 sm:p-4 md:p-5">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs sm:text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>
              {title}
            </p>
            <p className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight tabular-nums" style={isUrdu ? urdu : undefined}>
              {typeof value === "number" ? animatedValue : value}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>
                {subtitle}
              </p>
            )}
          </div>
          <div
            className={`flex h-10 w-10 sm:h-14 sm:w-14 items-center justify-center rounded-2xl shadow-md text-white transition-transform duration-300 group-hover:scale-110 shrink-0 ${iconBgMap[color] || iconBgMap.emerald}`}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Attendance Progress Bar ─────────────────────────────────
function AttendanceProgressBar({
  present,
  absent,
  leave,
  total,
  isUrduStyle,
  presentLabel,
  absentLabel,
  leaveLabel,
}: {
  present: number;
  absent: number;
  leave: number;
  total: number;
  isUrduStyle?: boolean;
  presentLabel: string;
  absentLabel: string;
  leaveLabel: string;
}) {
  const presentPct = total > 0 ? (present / total) * 100 : 0;
  const absentPct = total > 0 ? (absent / total) * 100 : 0;
  const leavePct = total > 0 ? (leave / total) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex h-2.5 w-full rounded-full bg-muted/50 overflow-hidden">
        {presentPct > 0 && (
          <div
            className="h-full bg-gradient-to-l from-emerald-500 to-emerald-400 dark:from-emerald-600 dark:to-emerald-500 transition-all duration-700 ease-out"
            style={{ width: `${presentPct}%` }}
          />
        )}
        {leavePct > 0 && (
          <div
            className="h-full bg-gradient-to-l from-amber-400 to-amber-300 dark:from-amber-600 dark:to-amber-500 transition-all duration-700 ease-out"
            style={{ width: `${leavePct}%` }}
          />
        )}
        {absentPct > 0 && (
          <div
            className="h-full bg-gradient-to-l from-red-400 to-red-300 dark:from-red-600 dark:to-red-500 transition-all duration-700 ease-out"
            style={{ width: `${absentPct}%` }}
          />
        )}
      </div>
      <div className="flex items-center gap-3 text-[11px]">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span style={isUrduStyle ? urdu : undefined} className="text-muted-foreground font-medium">{presentLabel} {present}</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-red-400" />
          <span style={isUrduStyle ? urdu : undefined} className="text-muted-foreground font-medium">{absentLabel} {absent}</span>
        </span>
        {leave > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span style={isUrduStyle ? urdu : undefined} className="text-muted-foreground font-medium">{leaveLabel} {leave}</span>
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Loading Skeleton ────────────────────────────────────────
function DashboardSkeleton() {
  const { dir } = useTranslation();
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-2.5">
                  <Skeleton className="h-4 w-20 rounded-md" />
                  <Skeleton className="h-9 w-14 rounded-lg" />
                </div>
                <Skeleton className="h-14 w-14 rounded-2xl" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <CardContent className="p-5 md:p-6">
          <Skeleton className="h-72 w-full rounded-xl" />
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ADMIN DASHBOARD
// ═══════════════════════════════════════════════════════════════
function AdminDashboard() {
  const { t, dir, isUrdu } = useTranslation();
  const [madrasas, setMadrasas] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalMadrasas: 0,
    premiumMadrasas: 0,
    totalClasses: 0,
    totalStudents: 0,
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const { data } = await cachedFetch<{
        madrasas: any[];
        stats: { totalMadrasas: number; premiumMadrasas: number; totalClasses: number; totalStudents: number };
      }>("/api/admin");
      setMadrasas(data.madrasas || []);
      setStats(
        data.stats || {
          totalMadrasas: 0,
          premiumMadrasas: 0,
          totalClasses: 0,
          totalStudents: 0,
        }
      );
    } catch {
      toast({ title: t("dashboard.madrasaLoadError"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAction = async (
    userId: string,
    action: "APPROVE" | "BLOCK" | "UPGRADE_PREMIUM"
  ) => {
    setActionLoading(userId + action);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Action failed");
      }
      toast({
        title: t("dashboard.actionSuccess"),
        description: t("dashboard.statusUpdated"),
      });
      fetchData();
    } catch (err: any) {
      toast({
        title: err.message || t("dashboard.actionFailed"),
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  // Count nazims from madrasas
  const totalNazims = madrasas.filter(
    (m) => m.nazim?.status === "APPROVED"
  ).length;

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30">
          <Building2 className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.adminDashboard")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
            {t("dashboard.allMadrasasManagement")}
          </p>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
        <StatCard
          title={t("dashboard.totalMadrasas")}
          value={stats.totalMadrasas}
          icon={<Building2 className="h-7 w-7" />}
          color="emerald"
        />
        <StatCard
          title={t("dashboard.totalNazims")}
          value={totalNazims}
          icon={<Users className="h-7 w-7" />}
          color="blue"
        />
        <StatCard
          title={t("dashboard.totalStudents")}
          value={stats.totalStudents}
          icon={<GraduationCap className="h-7 w-7" />}
          color="amber"
        />
        <StatCard
          title={t("dashboard.totalClasses")}
          value={stats.totalClasses}
          icon={<BookOpen className="h-7 w-7" />}
          color="purple"
        />
      </div>

      {/* ── Madrasas Table ── */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-teal-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-teal-400" />
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {t("dashboard.allMadrasas")}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {madrasas.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.noMadrasa")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("common.name")}
                    </TableHead>
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("dashboard.nazim")}
                    </TableHead>
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("dashboard.status")}
                    </TableHead>
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("common.premium")}
                    </TableHead>
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("dashboard.studentsCount")}
                    </TableHead>
                    <TableHead className="text-right font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                      {t("dashboard.action")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {madrasas.map((m, index) => {
                    const statusLabel: Record<string, string> = {
                      PENDING: t("dashboard.pending"),
                      APPROVED: t("dashboard.approved"),
                      BLOCKED: t("dashboard.blocked"),
                      REVOKED: t("dashboard.revoked"),
                    };
                    const statusColor: Record<string, string> = {
                      PENDING: "bg-amber-100/80 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700",
                      APPROVED:
                        "bg-emerald-100/80 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700",
                      BLOCKED:
                        "bg-red-100/80 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700",
                      REVOKED:
                        "bg-gray-100/80 text-gray-700 border-gray-200 dark:bg-gray-800/30 dark:text-gray-400 dark:border-gray-700",
                    };

                    const nazimStatus = m.nazim?.status || "PENDING";
                    const isPremium = m.isPremium;
                    const isLoading =
                      actionLoading === m.nazim?.id + "APPROVE" ||
                      actionLoading === m.nazim?.id + "BLOCK" ||
                      actionLoading === m.nazim?.id + "UPGRADE_PREMIUM";

                    return (
                      <TableRow
                        key={m.id}
                        className={`${index % 2 === 0 ? "bg-transparent" : "bg-muted/20"} hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-colors`}
                      >
                        <TableCell style={isUrdu ? urdu : undefined} className="font-semibold">
                          {m.name}
                        </TableCell>
                        <TableCell style={isUrdu ? urdu : undefined} className="text-muted-foreground">
                          {m.nazim?.name || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusColor[nazimStatus] || statusColor.PENDING}`}
                            style={isUrdu ? urdu : undefined}
                          >
                            {statusLabel[nazimStatus] || nazimStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isPremium ? (
                            <Badge
                              className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-amber-100/80 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700"
                              style={isUrdu ? urdu : undefined}
                            >
                              <Crown className="h-3 w-3 ml-0.5" />
                              {t("common.premium")}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="px-2.5 py-0.5 rounded-lg text-xs font-medium" style={isUrdu ? urdu : undefined}>
                              {t("dashboard.ordinary")}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell style={isUrdu ? urdu : undefined} className="font-medium tabular-nums">
                          {m._count?.students || 0}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 flex-wrap">
                            {nazimStatus !== "APPROVED" && (
                              <Button
                                size="sm"
                                className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm shadow-emerald-200 dark:shadow-none transition-all hover:shadow-md"
                                disabled={isLoading}
                                onClick={() =>
                                  handleAction(m.nazim?.id, "APPROVE")
                                }
                                style={isUrdu ? urdu : undefined}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {t("dashboard.approve")}
                              </Button>
                            )}
                            {nazimStatus !== "BLOCKED" && (
                              <Button
                                size="sm"
                                className="h-8 text-xs gap-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-sm shadow-red-200 dark:shadow-none transition-all hover:shadow-md"
                                disabled={isLoading}
                                onClick={() =>
                                  handleAction(m.nazim?.id, "BLOCK")
                                }
                                style={isUrdu ? urdu : undefined}
                              >
                                <ShieldX className="h-3.5 w-3.5" />
                                {t("dashboard.block")}
                              </Button>
                            )}
                            {!isPremium && (
                              <Button
                                size="sm"
                                className="h-8 text-xs gap-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg shadow-sm shadow-amber-200 dark:shadow-none transition-all hover:shadow-md"
                                disabled={isLoading}
                                onClick={() =>
                                  handleAction(m.nazim?.id, "UPGRADE_PREMIUM")
                                }
                                style={isUrdu ? urdu : undefined}
                              >
                                <Crown className="h-3.5 w-3.5" />
                                {t("common.premium")}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// NAZIM DASHBOARD
// ═══════════════════════════════════════════════════════════════
function NazimDashboard({
  user,
}: {
  user: SessionUser;
}) {
  const { t, dir, isUrdu, locale } = useTranslation();
  const { setActiveView, showPremiumPopup } = useAppStore();
  const [classCount, setClassCount] = useState(0);
  const [studentCount, setStudentCount] = useState(0);
  const [attendancePercent, setAttendancePercent] = useState(0);
  const [pendingExams, setPendingExams] = useState(0);
  const [loading, setLoading] = useState(true);

  // ── Today's attendance detail ──
  const [todayClasses, setTodayClasses] = useState<any[]>([]);
  const [todayStudents, setTodayStudents] = useState<any[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<any[]>([]);
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);

  // ── Weekly trend & announcements ──
  const [weeklyTrend, setWeeklyTrend] = useState<{ date: string; percentage: number; label: string }[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  const madrasaId = user.madrasaId || "";
  const isPremium = user.isPremium || user.madrasaIsPremium || false;
  const status = user.status || "";
  const isNormalNazim = !isPremium;

  useEffect(() => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }

    const fetchStats = async () => {
      try {
        // Fetch core data in parallel
        const today = new Date().toISOString().split("T")[0];
        const [
          classesResult,
          studentsResult,
          attendanceResult,
          examsResult,
        ] = await Promise.all([
          cachedFetch<{ classes: any[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId }),
          cachedFetch<{ students: any[] }>(`/api/students?madrasaId=${madrasaId}&isActive=true`, { madrasaId }),
          cachedFetch<{ records: any[] }>(`/api/attendance?madrasaId=${madrasaId}&date=${today}`, { madrasaId }),
          cachedFetch<{ exams: any[] }>(`/api/exams?madrasaId=${madrasaId}&isActive=true`, { madrasaId }),
        ]);

        const classes = classesResult.data.classes || [];
        const students = studentsResult.data.students || [];
        const records = attendanceResult.data.records || [];
        const exams = examsResult.data.exams || [];

        setClassCount(classes.length);
        setTodayClasses(classes);
        setStudentCount(students.length);
        setTodayStudents(students);
        const present = records.filter((r: any) => r.status === "PRESENT").length;
        const total = records.length;
        setAttendancePercent(total > 0 ? (present / total) * 100 : 0);
        setTodayAttendance(records);
        const pending = exams.filter(
          (e: any) => new Date(e.date) >= new Date() || e.results?.length === 0
        );
        setPendingExams(pending.length);

        // Fetch weekly trend + announcements in parallel
        await Promise.all([
          (async () => {
            // Weekly attendance trend (single ranged query)
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
            const fromDate = sevenDaysAgo.toISOString().split("T")[0];
            const toDate = new Date().toISOString().split("T")[0];

            const { data: weekAttData } = await cachedFetch<{ records: any[] }>(
              `/api/attendance?madrasaId=${madrasaId}&from=${fromDate}&to=${toDate}`,
              { madrasaId }
            );
            const weekRecords = weekAttData.records || [];

            const byDate: Record<string, any[]> = {};
            for (const rec of weekRecords) {
              const dayStr = new Date(rec.date).toISOString().split("T")[0];
              if (!byDate[dayStr]) byDate[dayStr] = [];
              byDate[dayStr].push(rec);
            }

            const trendData: { date: string; percentage: number; label: string }[] = [];
            for (let i = 6; i >= 0; i--) {
              const d = new Date();
              d.setDate(d.getDate() - i);
              const dateStr = d.toISOString().split("T")[0];
              const dayName = d.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { weekday: 'short' });
              const dayRecs = byDate[dateStr] || [];
              const presentCount = dayRecs.filter((r: any) => r.status === "PRESENT").length;
              const dayTotal = dayRecs.length;
              const pct = dayTotal > 0 ? Math.round((presentCount / dayTotal) * 100) : 0;
              trendData.push({ date: dateStr, percentage: pct, label: dayName });
            }
            setWeeklyTrend(trendData);
          })(),
          (async () => {
            const { data: annData } = await cachedFetch<{ announcements: any[] }>(
              `/api/announcements?madrasaId=${madrasaId}`,
              { madrasaId }
            );
            setAnnouncements(annData.announcements || []);
          })(),
        ]);
      } catch {
        toast({
          title: t("dashboard.statsLoadError"),
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [madrasaId]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Pending Status Banner ── */}
      {status === "PENDING" && (
        <Alert className="border-amber-200 bg-gradient-to-l from-amber-50 to-amber-100/50 dark:from-amber-900/20 dark:to-amber-800/10 dark:border-amber-700 rounded-2xl">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          <AlertTitle
            className="text-amber-800 dark:text-amber-300 font-bold"
            style={isUrdu ? urdu : undefined}
          >
            {t("dashboard.pendingAccount")}
          </AlertTitle>
          <AlertDescription
            className="text-amber-700 dark:text-amber-400"
            style={isUrdu ? urdu : undefined}
          >
            {t("dashboard.contactAdminForApproval")}
          </AlertDescription>
        </Alert>
      )}

      {/* ── Premium Feature Banner with Shimmer ── */}
      {isNormalNazim && status !== "PENDING" && (
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden relative">
          <div className="bg-gradient-to-l from-amber-400/90 via-amber-500/80 to-amber-600/70 dark:from-amber-700/60 dark:via-amber-800/50 dark:to-amber-900/40">
            {/* Shimmer overlay */}
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute inset-0 shimmer-slide bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>
            <CardContent className="p-5 md:p-6 flex items-center gap-4 relative z-10">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 dark:bg-white/10 backdrop-blur-sm shadow-inner">
                <Sparkles className="h-7 w-7 text-white drop-shadow-sm" />
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  className="font-bold text-lg bg-gradient-to-r from-white to-amber-100 bg-clip-text text-transparent dark:from-white dark:to-amber-200"
                  style={isUrdu ? urdu : undefined}
                >
                  {t("dashboard.premiumFeatures")}
                </h3>
                <p
                  className="text-sm text-white/90 mt-0.5"
                  style={isUrdu ? urdu : undefined}
                >
                  {t("dashboard.premiumDescription")}
                </p>
              </div>
              <a
                href="https://wa.me/923394115114"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  size="sm"
                  className="gap-1.5 bg-white/90 hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-700 text-amber-700 dark:text-amber-400 h-10 rounded-xl font-semibold shadow-lg shadow-amber-900/20 transition-all hover:shadow-xl hover:-translate-y-0.5"
                  style={isUrdu ? urdu : undefined}
                >
                  <MessageCircle className="h-4 w-4" />
                  {t("common.contactUs")}
                </Button>
              </a>
            </CardContent>
          </div>
        </Card>
      )}

      {/* ── Welcome Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30">
          <BookOpen className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.madrasaDashboard")}
          </h1>
          {user.madrasaName && isPremium && (
            <>
              <p className="text-sm text-muted-foreground mt-0.5 font-medium" style={isUrdu ? urdu : undefined}>
                {user.madrasaName}
              </p>
              {(user.madrasaAddress || user.madrasaPhone) && (
                <p className="text-xs text-muted-foreground/70 mt-0.5" style={isUrdu ? urdu : undefined}>
                  {user.madrasaAddress && <span>{user.madrasaAddress}</span>}
                  {user.madrasaAddress && user.madrasaPhone && <span> · </span>}
                  {user.madrasaPhone && <span dir="ltr">{user.madrasaPhone}</span>}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Quick Overview Banner ── */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-l from-emerald-50/80 via-teal-50/50 to-cyan-50/30 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-cyan-950/10">
          <CardContent className="p-4 md:p-5 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-400 dark:from-emerald-500 dark:to-teal-500 shadow-sm text-white">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground" style={isUrdu ? urdu : undefined}>
                {t("dashboard.welcomeBack")}, {user.name || (isUrdu ? "ناظم" : "Admin")}!
              </p>
              <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
                {t("dashboard.todayIs")} {new Date().toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
          </CardContent>
        </div>
      </Card>

      {/* ── Stat Cards - Gradient Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
        {/* Card 1: Total Classes - Emerald */}
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 dark:from-emerald-600 dark:to-emerald-700 p-3 sm:p-4 md:p-5 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-white micro-lift">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5 flex-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold leading-none" style={isUrdu ? urdu : undefined}>
                {classCount}
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-1.5" style={isUrdu ? urdu : undefined}>
                {t("dashboard.classCount")}
              </p>
            </div>
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm shadow-inner shrink-0">
              <BookOpen className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
            </div>
          </div>
        </div>

        {/* Card 2: Total Students - Teal */}
        <div className="rounded-2xl bg-gradient-to-br from-teal-500 to-teal-600 dark:from-teal-600 dark:to-teal-700 p-3 sm:p-4 md:p-5 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-white micro-lift">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5 flex-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold leading-none" style={isUrdu ? urdu : undefined}>
                {studentCount}
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-1.5" style={isUrdu ? urdu : undefined}>
                {t("dashboard.studentCount")}
              </p>
            </div>
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm shadow-inner shrink-0">
              <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
            </div>
          </div>
        </div>

        {/* Card 3: Today's Attendance - Cyan/Teal */}
        <div className="rounded-2xl bg-gradient-to-br from-cyan-500 to-teal-500 dark:from-cyan-600 dark:to-teal-600 p-3 sm:p-4 md:p-5 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-white micro-lift">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5 flex-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold leading-none" style={isUrdu ? urdu : undefined}>
                {Math.round(attendancePercent)}%
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-1.5" style={isUrdu ? urdu : undefined}>
                {t("dashboard.todayAttendance")}
              </p>
            </div>
            <div className="relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center shrink-0">
              <svg width="56" height="56" className="-rotate-90">
                <circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" strokeWidth="5" className="text-white/20" />
                <circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray={`${2 * Math.PI * 22}`} strokeDashoffset={`${2 * Math.PI * 22 * (1 - attendancePercent / 100)}`} strokeLinecap="round" className="text-white transition-all duration-1000 ease-out" />
              </svg>
              <span className="absolute text-[10px] font-bold" style={isUrdu ? urdu : undefined}>
                {Math.round(attendancePercent)}%
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Pending Exams - Emerald/Teal */}
        <div className="rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 dark:from-emerald-500 dark:to-teal-600 p-3 sm:p-4 md:p-5 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-white micro-lift">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5 flex-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold leading-none" style={isUrdu ? urdu : undefined}>
                {pendingExams}
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-1.5" style={isUrdu ? urdu : undefined}>
                {t("dashboard.pendingExams")}
              </p>
            </div>
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm shadow-inner shrink-0">
              <FileCheck className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Quick Actions ── */}
      <Card className="rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
        <CardContent className="px-3 sm:px-6 py-4 sm:py-5">
          {/* Section Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="h-8 w-1 rounded-full bg-gradient-to-b from-emerald-500 to-teal-500" />
            <h3 className="text-base sm:text-lg font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.quickAction")}
            </h3>
          </div>
          {/* Card-based action items */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
            <button
              className="micro-lift micro-bounce focus-ring-emerald group flex flex-col items-center gap-2.5 rounded-2xl border border-border/40 bg-card p-3 sm:p-4 transition-all duration-300 hover:shadow-lg hover:border-emerald-200/50 dark:hover:border-emerald-800/50"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("classes")}
            >
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30 text-white transition-transform duration-300 group-hover:scale-110">
                <BookOpen className="h-5 w-5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-foreground/80 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                {t("dashboard.newClass")}
              </span>
            </button>
            <button
              className="micro-lift micro-bounce focus-ring-emerald group flex flex-col items-center gap-2.5 rounded-2xl border border-border/40 bg-card p-3 sm:p-4 transition-all duration-300 hover:shadow-lg hover:border-blue-200/50 dark:hover:border-blue-800/50"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("students")}
            >
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-400 to-cyan-400 shadow-md shadow-blue-200/50 dark:shadow-blue-900/30 text-white transition-transform duration-300 group-hover:scale-110">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-foreground/80 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                {t("dashboard.newStudent")}
              </span>
            </button>
            <button
              className="micro-lift micro-bounce focus-ring-emerald group flex flex-col items-center gap-2.5 rounded-2xl border border-border/40 bg-card p-3 sm:p-4 transition-all duration-300 hover:shadow-lg hover:border-amber-200/50 dark:hover:border-amber-800/50"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("exams")}
            >
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 shadow-md shadow-amber-200/50 dark:shadow-amber-900/30 text-white transition-transform duration-300 group-hover:scale-110">
                <FileCheck className="h-5 w-5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-foreground/80 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                {t("dashboard.createExam")}
              </span>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* ── Today's Attendance by Class ── */}
      <Card className="rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-teal-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-teal-400" />
        <CardContent className="px-3 sm:px-6 py-4 sm:py-5">
          {/* Section Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="h-8 w-1 rounded-full bg-gradient-to-b from-emerald-500 to-teal-500" />
            <h3 className="text-base sm:text-lg font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.todayAttendanceTitle")}
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 h-7 text-[11px] rounded-lg text-muted-foreground hover:text-foreground ml-auto"
              onClick={() => {
                window.open(`/api/export?madrasaId=${madrasaId}&type=students`, '_blank');
              }}
            >
              <Download className="h-3 w-3" />
              {isUrdu ? "ایکسپورٹ" : "Export"}
            </Button>
          </div>
          {todayClasses.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.noClassFound")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {todayClasses.map((cls: any) => {
                // Get students in this class
                const classStudents = todayStudents.filter(
                  (s: any) => s.currentClassId === cls.id
                );
                // Get attendance records for this class
                const classAttendance = todayAttendance.filter(
                  (r: any) => r.classId === cls.id
                );
                // Build a map of studentId -> status
                const statusMap = new Map<string, string>();
                classAttendance.forEach((r: any) => {
                  statusMap.set(r.studentId, r.status);
                });

                const presentCount = classStudents.filter(
                  (s: any) => statusMap.get(s.id) === "PRESENT"
                ).length;
                const absentCount = classStudents.filter(
                  (s: any) => statusMap.get(s.id) === "ABSENT"
                ).length;
                const leaveCount = classStudents.filter(
                  (s: any) => statusMap.get(s.id) === "LEAVE"
                ).length;
                const totalInClass = classStudents.length;
                const pct = totalInClass > 0 ? Math.round((presentCount / totalInClass) * 100) : 0;
                const isExpanded = expandedClassId === cls.id;

                // Color based on attendance percentage
                const pctColor = pct >= 75 ? "text-emerald-600 dark:text-emerald-400" : pct >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";
                const pctBg = pct >= 75 ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800" : pct >= 50 ? "bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800" : "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800";

                return (
                  <div
                    key={cls.id}
                    className={`rounded-xl border bg-card p-4 cursor-pointer transition-all duration-300 hover:shadow-md ${isExpanded ? "sm:col-span-2 shadow-sm" : "hover:-translate-y-0.5"}`}
                  >
                    {/* Card header - always visible, clickable to toggle */}
                    <div
                      onClick={() => setExpandedClassId(isExpanded ? null : cls.id)}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                          <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <h3 className="font-bold text-sm" style={isUrdu ? urdu : undefined}>
                          {cls.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-[10px] text-muted-foreground font-medium" style={isUrdu ? urdu : undefined}>
                          {presentCount}/{totalInClass} {t("dashboard.present")}
                        </span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${pctBg} ${pctColor}`} dir="ltr">
                          {pct}%
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </div>
                    </div>

                    {/* Progress bar for attendance */}
                    <div className="mt-3">
                      <AttendanceProgressBar
                        present={presentCount}
                        absent={absentCount}
                        leave={leaveCount}
                        total={totalInClass}
                        isUrduStyle={isUrdu}
                        presentLabel={t("dashboard.present")}
                        absentLabel={t("dashboard.absentLabel")}
                        leaveLabel={t("dashboard.leave")}
                      />
                    </div>

                    {/* Expanded content - only when this card is the expanded one */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t space-y-1.5 max-h-64 overflow-y-auto">
                        {classStudents.length === 0 ? (
                          <div className="py-3 text-center text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                            {t("dashboard.noStudentsInClass")}
                          </div>
                        ) : (
                          classStudents.map((s: any) => {
                            const attStatus = statusMap.get(s.id) || "UNMARKED";
                            const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
                              PRESENT: {
                                label: t("dashboard.present"),
                                color: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700",
                                dot: "bg-emerald-500",
                              },
                              ABSENT: {
                                label: t("dashboard.absent"),
                                color: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700",
                                dot: "bg-red-500",
                              },
                              LEAVE: {
                                label: t("dashboard.leave"),
                                color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700",
                                dot: "bg-amber-500",
                              },
                              UNMARKED: {
                                label: t("dashboard.notMarked"),
                                color: "bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800/30 dark:text-gray-400 dark:border-gray-700",
                                dot: "bg-gray-400",
                              },
                            };
                            const cfg = statusConfig[attStatus] || statusConfig.UNMARKED;

                            return (
                              <div
                                key={s.id}
                                className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted/30 transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
                                  <span className="text-xs font-medium" style={isUrdu ? urdu : undefined}>
                                    {s.name}
                                  </span>
                                </div>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] px-2 py-0 rounded-lg font-medium ${cfg.color}`}
                                  style={isUrdu ? urdu : undefined}
                                >
                                  {cfg.label}
                                </Badge>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Weekly Attendance Trend ── */}
      <Card className="rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-teal-400 to-cyan-300 dark:from-emerald-600 dark:via-teal-500 dark:to-cyan-400" />
        <CardContent className="px-3 sm:px-6 py-4 sm:py-5">
          {/* Section Header */}
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 shadow-sm">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.weeklyTrend") || (isUrdu ? "ہفتہ وار حاضری رجحان" : "Weekly Attendance Trend")}
            </h3>
          </div>
          {weeklyTrend.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.noData") || (isUrdu ? "کوئی ڈیٹا نہیں" : "No data available")}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Chart with grid */}
              <div className="relative">
                {/* Background grid lines */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none" style={{ height: "120px" }}>
                  {[100, 75, 50, 25, 0].map((pct) => (
                    <div key={pct} className="flex items-center gap-2">
                      <span className="text-[9px] text-muted-foreground/70 font-medium tabular-nums w-6 text-right shrink-0">{pct}%</span>
                      <div className="flex-1 border-t border-dashed border-muted-foreground/10" />
                    </div>
                  ))}
                </div>
                {/* Bars */}
                <div className="relative flex items-end gap-3" style={{ height: "120px", paddingLeft: "32px" }}>
                  {weeklyTrend.map((day, idx) => {
                    const barHeight = Math.max(day.percentage, 4);
                    const barColor = day.percentage >= 75
                      ? "bg-gradient-to-t from-emerald-600 to-emerald-400 dark:from-emerald-700 dark:to-emerald-500"
                      : day.percentage >= 50
                      ? "bg-gradient-to-t from-amber-500 to-amber-400 dark:from-amber-600 dark:to-amber-500"
                      : "bg-gradient-to-t from-red-500 to-red-400 dark:from-red-600 dark:to-red-500";

                    return (
                      <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-bold tabular-nums text-foreground/70" style={isUrdu ? urdu : undefined}>
                          {day.percentage}%
                        </span>
                        <div className="w-full relative flex-1 flex items-end">
                          <div
                            className={`w-[65%] mx-auto ${barColor} rounded-t-lg trend-bar transition-all duration-700 ease-out`}
                            style={{
                              height: `${barHeight}%`,
                              animationDelay: `${idx * 100}ms`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground font-semibold" style={isUrdu ? urdu : undefined}>
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-5 pt-1">
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {isUrdu ? "≥75%" : "≥75%"}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  {isUrdu ? "50-74%" : "50-74%"}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  {isUrdu ? "<50%" : "<50%"}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Recent Announcements ── */}
      <Card className="rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-purple-500 via-purple-400 to-pink-300 dark:from-purple-600 dark:via-purple-500 dark:to-pink-400" />
        <CardContent className="px-3 sm:px-6 py-4 sm:py-5">
          {/* Section Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="h-8 w-1 rounded-full bg-gradient-to-b from-purple-500 to-pink-500" />
            <h3 className="text-base sm:text-lg font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.recentAnnouncements") || (isUrdu ? "حالیہ اعلانات" : "Recent Announcements")}
            </h3>
          </div>
          {announcements.length === 0 ? (
            <div className="py-6 text-center">
              <div className="empty-state-icon mb-3">
                <Megaphone className="h-6 w-6 text-muted-foreground/70" />
              </div>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "ابھی کوئی اعلان نہیں" : "No announcements yet"}
              </p>
            </div>
          ) : (
            <div className="space-y-3 timeline-line">
              {announcements.slice(0, 5).map((ann) => (
                <div key={ann.id} className="flex items-start gap-3">
                  <div className="timeline-dot bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
                    <Megaphone className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-foreground truncate" style={isUrdu ? urdu : undefined}>
                      {ann.title}
                    </p>
                    {ann.content && (
                      <p className="text-xs text-muted-foreground line-clamp-2" style={isUrdu ? urdu : undefined}>
                        {ann.content}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground/80">
                      {new Date(ann.createdAt).toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Monthly Progress ── */}
      <MonthlyProgress madrasaId={madrasaId} isUrdu={isUrdu} />
    </div>
  );
}

// ─── Monthly Progress Component ──────────────────────────────
function MonthlyProgress({ madrasaId, isUrdu: isUrduProp }: { madrasaId: string; isUrdu: boolean }) {
  const { t, dir, isUrdu: isUrduCtx } = useTranslation();
  const isUrdu = isUrduProp ?? isUrduCtx;
  const [monthlyStats, setMonthlyStats] = useState({ totalSabaq: 0, totalSabqi: 0, totalManzil: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!madrasaId) { setLoaded(true); return; }
    const fetchMonthly = async () => {
      try {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const startDate = new Date(year, month, 1).toISOString().split("T")[0];
        const endDate = new Date(year, month + 1, 0).toISOString().split("T")[0];

        const { data } = await cachedFetch<{ entries: any[] }>(
          `/api/diary?madrasaId=${madrasaId}&startDate=${startDate}&endDate=${endDate}`,
          { madrasaId }
        );
        const entries = data?.entries || [];
        let totalSabaq = 0;
        let totalSabqi = 0;
        let totalManzil = 0;
        entries.forEach((e: any) => {
          if (e.sabaqDelivered) totalSabaq++;
          if (e.sabqiDelivered) totalSabqi++;
          if (e.manzilDelivered) totalManzil++;
        });
        setMonthlyStats({ totalSabaq, totalSabqi, totalManzil });
      } catch {
        // Silent — placeholder shown
      } finally {
        setLoaded(true);
      }
    };
    fetchMonthly();
  }, [madrasaId]);

  // Compute max for progress bar relative scaling
  const maxVal = Math.max(monthlyStats.totalSabaq, monthlyStats.totalSabqi, monthlyStats.totalManzil, 1);

  const metrics = [
    {
      key: "sabaq",
      value: monthlyStats.totalSabaq,
      label: t("dashboard.totalSabaq") || (isUrdu ? "کل سبق" : "Total Sabaq"),
      icon: <BookOpen className="h-4 w-4" />,
      iconBg: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
      barBg: "bg-emerald-500 dark:bg-emerald-400",
      trackBg: "bg-emerald-100 dark:bg-emerald-900/30",
      valueColor: "text-emerald-700 dark:text-emerald-300",
    },
    {
      key: "sabqi",
      value: monthlyStats.totalSabqi,
      label: t("dashboard.totalSabqi") || (isUrdu ? "کل سبقی" : "Total Sabqi"),
      icon: <BookMarked className="h-4 w-4" />,
      iconBg: "bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400",
      barBg: "bg-teal-500 dark:bg-teal-400",
      trackBg: "bg-teal-100 dark:bg-teal-900/30",
      valueColor: "text-teal-700 dark:text-teal-300",
    },
    {
      key: "manzil",
      value: monthlyStats.totalManzil,
      label: t("dashboard.totalManzil") || (isUrdu ? "کل منزل" : "Total Manzil"),
      icon: <ClipboardCheck className="h-4 w-4" />,
      iconBg: "bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400",
      barBg: "bg-cyan-500 dark:bg-cyan-400",
      trackBg: "bg-cyan-100 dark:bg-cyan-900/30",
      valueColor: "text-cyan-700 dark:text-cyan-300",
    },
  ];

  return (
    <Card className="rounded-2xl border border-border/40 shadow-sm overflow-hidden">
      <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-teal-400 to-cyan-300 dark:from-emerald-600 dark:via-teal-500 dark:to-cyan-400" />
      {/* Subtle gradient background */}
      <div className="bg-gradient-to-br from-emerald-50/40 via-teal-50/20 to-cyan-50/30 dark:from-emerald-950/15 dark:via-teal-950/10 dark:to-cyan-950/10">
        <CardHeader className="px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-400 dark:from-teal-500 dark:to-cyan-500 shadow-sm text-white">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
            {t("dashboard.monthlyProgress") || (isUrdu ? "ماہانہ پیش رفت" : "Monthly Progress")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 sm:px-6 py-4 sm:py-5 pt-0">
          {!loaded ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 md:gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-2 sm:space-y-3 p-2 sm:p-3 rounded-xl">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-6 w-12 rounded-lg" />
                  <Skeleton className="h-1.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3 md:gap-6">
              {metrics.map((m) => (
                <div
                  key={m.key}
                  className="flex flex-col items-center gap-1.5 sm:gap-2 p-2 sm:p-3 md:p-4 rounded-xl bg-white/60 dark:bg-white/5 backdrop-blur-sm border border-white/40 dark:border-white/5 shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg shadow-sm ${m.iconBg}`}>
                    {m.icon}
                  </div>
                  <span className={`text-lg sm:text-2xl font-bold tabular-nums leading-none ${m.valueColor}`} style={isUrdu ? urdu : undefined}>
                    {m.value}
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-muted-foreground font-medium text-center leading-tight" style={isUrdu ? urdu : undefined}>
                    {m.label}
                  </span>
                  {/* Mini progress bar */}
                  <div className={`w-full h-1.5 rounded-full ${m.trackBg} overflow-hidden`}>
                    <div
                      className={`h-full rounded-full ${m.barBg} transition-all duration-700 ease-out`}
                      style={{ width: `${Math.round((m.value / maxVal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  );
}

// ─── Ustad Announcements Section ─────────────────────────────
function UstadAnnouncements({ madrasaId, userId }: { madrasaId: string; userId: string }) {
  const { t, dir, isUrdu, locale } = useTranslation();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!madrasaId || !userId) {
      setLoading(false);
      return;
    }

    const fetchAnnouncements = async () => {
      try {
        const { data } = await cachedFetch<{ announcements: any[] }>(
          `/api/announcements?madrasaId=${madrasaId}&role=USTAD&userId=${userId}`,
          { madrasaId }
        );
        setAnnouncements(data.announcements || []);
      } catch {
        // Silently fail — announcements are not critical
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [madrasaId, userId]);

  if (loading || announcements.length === 0) return null;

  return (
    <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
      <div className="h-1.5 bg-gradient-to-l from-amber-500 via-amber-400 to-amber-300 dark:from-amber-600 dark:via-amber-500 dark:to-amber-400" />
      <CardHeader className="bg-amber-50/50 dark:bg-amber-900/10 px-6 py-4">
        <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold text-amber-700 dark:text-amber-400">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/30">
            <Megaphone className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          {t("announcements.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-6 py-4">
        <div className="relative space-y-0">
          {/* Timeline line */}
          <div className="absolute top-0 bottom-0 w-px bg-amber-200 dark:bg-amber-700/50" style={{ insetInlineStart: "15px" }} />

          {announcements.map((ann: any, index: number) => {
            const dateObj = new Date(ann.createdAt);
            const day = dateObj.getDate();
            const month = dateObj.toLocaleDateString(locale, { month: "short" });

            return (
              <div
                key={ann.id}
                className="relative flex gap-4 pb-5 last:pb-0 group"
              >
                {/* Timeline dot + date badge */}
                <div className="flex flex-col items-center shrink-0 z-10">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-500 shadow-sm shadow-amber-200/50 dark:shadow-amber-900/30 text-white ring-4 ring-amber-50 dark:ring-amber-900/20 transition-transform group-hover:scale-110">
                    <Megaphone className="h-3.5 w-3.5" />
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 rounded-xl border border-amber-200/80 bg-gradient-to-bl from-amber-50/60 to-amber-100/30 dark:border-amber-700/40 dark:from-amber-900/10 dark:to-amber-800/5 p-4 space-y-2.5 transition-all group-hover:shadow-sm group-hover:border-amber-300/80 dark:group-hover:border-amber-600/60">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-sm text-amber-800 dark:text-amber-300" style={isUrdu ? urdu : undefined}>
                      {ann.title}
                    </h4>
                    <div className="flex items-center gap-2 shrink-0">
                      {ann.targetType === "INDIVIDUAL" && (
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1.5 py-0 rounded-lg border-amber-300 text-amber-600 dark:border-amber-600 dark:text-amber-400"
                          style={isUrdu ? urdu : undefined}
                        >
                          {t("announcements.individual")}
                        </Badge>
                      )}
                      <div className="flex flex-col items-center leading-none">
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">{day}</span>
                        <span className="text-[9px] text-amber-500 dark:text-amber-500 font-medium">{month}</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed" style={isUrdu ? urdu : undefined}>
                    {ann.content}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════
// USTAD DASHBOARD
// ═══════════════════════════════════════════════════════════════
function UstadDashboard({
  user,
}: {
  user: SessionUser;
}) {
  const { t, dir, isUrdu } = useTranslation();
  const { setActiveView } = useAppStore();
  const [classes, setClasses] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, { present: number; absent: number; total: number }>
  >({});
  const [loading, setLoading] = useState(true);

  const madrasaId = user.madrasaId || "";

  useEffect(() => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        // Fetch assigned classes
        const { data: classesData } = await cachedFetch<{ classes: any[] }>(
          `/api/classes?madrasaId=${madrasaId}`,
          { madrasaId }
        );
        const assignedClasses = classesData.classes || [];
        setClasses(assignedClasses);

        // Fetch today's attendance for each class
        const today = new Date().toISOString().split("T")[0];
        const newMap: Record<
          string,
          { present: number; absent: number; total: number }
        > = {};

        for (const cls of assignedClasses) {
          try {
            const { data: attData } = await cachedFetch<{ records: any[] }>(
              `/api/attendance?classId=${cls.id}&date=${today}`,
              { madrasaId }
            );
            const records = attData.records || [];
            const present = records.filter(
              (r: any) => r.status === "PRESENT"
            ).length;
            const absent = records.filter(
              (r: any) => r.status === "ABSENT"
            ).length;
            newMap[cls.id] = {
              present,
              absent,
              total: cls._count?.students || records.length,
            };
          } catch {
            newMap[cls.id] = {
              present: 0,
              absent: 0,
              total: cls._count?.students || 0,
            };
          }
        }

        setAttendanceMap(newMap);
      } catch {
        toast({
          title: t("dashboard.dataLoadError"),
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [madrasaId, t]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30">
          <UserCheck className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.ustadDashboard")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
            {user.name || t("common.teacher")}
          </p>
          {user.madrasaName && (
            <p className="text-xs text-muted-foreground/70 mt-0.5 font-medium" style={isUrdu ? urdu : undefined}>
              {user.madrasaName}
              {(user.madrasaAddress || user.madrasaPhone) && (
                <span className="text-muted-foreground/80">
                  {user.madrasaAddress && <span> · {user.madrasaAddress}</span>}
                  {user.madrasaPhone && <span> · <span dir="ltr">{user.madrasaPhone}</span></span>}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* ── Assigned Classes ── */}
      <div>
        <SectionHeader
          icon={<BookOpen className="h-4 w-4" />}
          title={t("dashboard.myClasses")}
          accentColor="emerald"
          isUrduStyle={isUrdu}
        />

        {classes.length === 0 ? (
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-12 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.noClassAssigned")}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => {
              const att = attendanceMap[cls.id] || {
                present: 0,
                absent: 0,
                total: 0,
              };
              const percentage =
                att.total > 0
                  ? Math.round((att.present / att.total) * 100)
                  : 0;

              return (
                <Card key={cls.id} className="group overflow-hidden rounded-2xl border-0 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                        {cls.name}
                      </h3>
                      <Badge
                        variant="outline"
                        className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                        style={isUrdu ? urdu : undefined}
                      >
                        {cls._count?.students || 0} {t("dashboard.studentsLabel")}
                      </Badge>
                    </div>

                    {/* Today's attendance summary */}
                    <div className="rounded-xl border bg-gradient-to-bl from-muted/40 to-muted/20 p-4 space-y-3">
                      <p
                        className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
                        style={isUrdu ? urdu : undefined}
                      >
                        {t("dashboard.todayAttendance")}
                      </p>
                      <div className="flex items-center gap-5">
                        <div className="flex items-center gap-1.5">
                          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <span className="text-sm font-semibold" style={isUrdu ? urdu : undefined}>
                            {att.present} {t("dashboard.present")}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-100 dark:bg-red-900/30">
                            <UserX className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                          </div>
                          <span className="text-sm font-semibold" style={isUrdu ? urdu : undefined}>
                            {att.absent} {t("dashboard.absentLabel")}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm text-muted-foreground font-medium" style={isUrdu ? urdu : undefined}>
                            / {att.total}
                          </span>
                        </div>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-muted/50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-emerald-400 dark:from-emerald-600 dark:to-emerald-500 transition-all duration-700 ease-out"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-muted-foreground font-medium" style={isUrdu ? urdu : undefined}>
                          {t("dashboard.attendanceRate")}
                        </span>
                        <span className={`text-xs font-bold ${percentage >= 75 ? "text-emerald-600 dark:text-emerald-400" : percentage >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`} dir="ltr">
                          {percentage}%
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Announcements ── */}
      <UstadAnnouncements madrasaId={madrasaId} userId={user.id || ""} />

      {/* ── Quick Actions ── */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
        <CardHeader className="bg-muted/30 px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <Zap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {t("dashboard.quickAction")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 py-4 sm:py-5">
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Button
              variant="outline"
              className="group/action gap-2 h-10 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700 font-medium transition-all hover:shadow-md hover:-translate-y-0.5"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("diary")}
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 group-hover/action:bg-emerald-200 dark:group-hover/action:bg-emerald-800/50 transition-colors">
                <BookMarked className="h-3.5 w-3.5" />
              </div>
              {t("dashboard.enterDiary")}
            </Button>
            <Button
              variant="outline"
              className="group/action gap-2 h-10 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:border-blue-700 font-medium transition-all hover:shadow-md hover:-translate-y-0.5"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("attendance")}
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 group-hover/action:bg-blue-200 dark:group-hover/action:bg-blue-800/50 transition-colors">
                <ClipboardCheck className="h-3.5 w-3.5" />
              </div>
              {t("dashboard.markAttendance")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MUMTAHIN DASHBOARD
// ═══════════════════════════════════════════════════════════════
function MumtahinDashboard({
  user,
}: {
  user: SessionUser;
}) {
  const { t, dir, isUrdu, locale } = useTranslation();
  const [examinerInfo, setExaminerInfo] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExpired, setIsExpired] = useState(false);

  const madrasaId = user.madrasaId || "";

  useEffect(() => {
    const fetchData = async () => {
      try {
        // For MUMTAHIN, we need to find their examiner assignments
        // The API doesn't have a specific endpoint for this, so we'll fetch exams
        // and filter by examiner userId
        if (!madrasaId) {
          setLoading(false);
          return;
        }

        const { data: examsData } = await cachedFetch<{ exams: any[] }>(
          `/api/exams?madrasaId=${madrasaId}&isActive=true`,
          { madrasaId }
        );
        const exams = examsData.exams || [];

        // Find examiner records that match this user
        const assignedExams = exams
          .map((exam: any) => {
            const examiner = (exam.examiners || []).find(
              (e: any) => e.userId === user.id
            );
            if (!examiner) return null;

            const expired = new Date(examiner.expiresAt) < new Date();
            return {
              examId: exam.id,
              examTitle: exam.title,
              examDate: exam.date,
              totalMarks: exam.totalMarks,
              classes: examiner.classes || [],
              expiresAt: examiner.expiresAt,
              isExpired: expired,
              examinerId: examiner.id,
            };
          })
          .filter(Boolean);

        setExaminerInfo(assignedExams);

        // Check if all are expired
        if (assignedExams.length > 0 && assignedExams.every((e: any) => e.isExpired)) {
          setIsExpired(true);
        }
      } catch {
        toast({
          title: t("dashboard.dataLoadError"),
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [madrasaId, user.id, t]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30">
          <FileCheck className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.mumtahinDashboard")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
            {user.name || t("roles.mumtahin")}
          </p>
        </div>
      </div>

      {/* ── Expired Banner ── */}
      {isExpired && (
        <Alert
          variant="destructive"
          className="border-red-200 bg-gradient-to-l from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-800/10 rounded-2xl"
        >
          <XCircle className="h-5 w-5" />
          <AlertTitle style={isUrdu ? urdu : undefined} className="font-bold">{t("dashboard.accessExpired")}</AlertTitle>
          <AlertDescription style={isUrdu ? urdu : undefined}>
            {t("dashboard.accessExpiredDesc")}
          </AlertDescription>
        </Alert>
      )}

      {examinerInfo.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="p-12 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.noExamAssigned")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {examinerInfo.map((info: any) => {
            const expiresDate = new Date(info.expiresAt);
            const timeRemaining = expiresDate.getTime() - Date.now();
            const hoursRemaining = Math.max(
              0,
              Math.floor(timeRemaining / (1000 * 60 * 60))
            );
            const minutesRemaining = Math.max(
              0,
              Math.floor((timeRemaining % (1000 * 60 * 60)) / (1000 * 60))
            );

            return (
              <Card
                key={info.examinerId}
                className={`group overflow-hidden rounded-2xl border-0 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 ${info.isExpired ? "opacity-60" : ""}`}
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                      {info.examTitle}
                    </h3>
                    <Badge
                      variant={info.isExpired ? "destructive" : "outline"}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-medium ${
                        info.isExpired
                          ? ""
                          : "bg-emerald-100/80 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
                      }`}
                      style={isUrdu ? urdu : undefined}
                    >
                      {info.isExpired ? t("dashboard.expired") : t("dashboard.active")}
                    </Badge>
                  </div>

                  <div className="space-y-2.5 text-sm" style={isUrdu ? urdu : undefined}>
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-muted/60 to-muted/30">
                        <CalendarClock className="h-3.5 w-3.5" />
                      </div>
                      <span>
                        {t("dashboard.examLabel")}{" "}
                        {new Date(info.examDate).toLocaleDateString(locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-muted/60 to-muted/30">
                        <FileCheck className="h-3.5 w-3.5" />
                      </div>
                      <span>
                        {t("dashboard.totalMarksLabel")} {info.totalMarks}
                      </span>
                    </div>
                    {!info.isExpired && (
                      <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100/60 dark:bg-amber-900/20">
                          <Clock className="h-3.5 w-3.5" />
                        </div>
                        <span className="font-medium">
                          {t("dashboard.timeRemaining")} {hoursRemaining} {t("dashboard.hours")}{" "}
                          {minutesRemaining} {t("dashboard.minutes")}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Assigned Classes */}
                  <div className="space-y-2">
                    <p
                      className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("teachers.assignedClasses")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(info.classes || []).map((cls: any) => (
                        <Badge
                          key={cls.classId || cls.id}
                          variant="secondary"
                          className="text-xs rounded-lg px-2.5 py-0.5 font-medium"
                          style={isUrdu ? urdu : undefined}
                        >
                          {cls.class?.name || cls.className || "—"}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PARENT DASHBOARD
// ═══════════════════════════════════════════════════════════════
function ParentDashboard({
  user,
}: {
  user: SessionUser;
}) {
  const { t, dir, isUrdu, locale } = useTranslation();
  const { setSelectedStudentId, setActiveView } = useAppStore();
  const [children, setChildren] = useState<any[]>([]);
  const [attendanceData, setAttendanceData] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<string | null>(null);

  const madrasaId = user.madrasaId || "";

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!madrasaId) {
          setLoading(false);
          return;
        }

        // Fetch students for this madrasa (parent's children)
        const { data: studentsData } = await cachedFetch<{ students: any[] }>(
          `/api/students?madrasaId=${madrasaId}&isActive=true`,
          { madrasaId }
        );
        const allStudents = studentsData.students || [];

        // In a real implementation, we'd filter by ParentStudent links
        // For now, show students from the same madrasa
        setChildren(allStudents);

        // Fetch latest attendance for each child
        const today = new Date().toISOString().split("T")[0];
        const newAttData: Record<string, string> = {};

        for (const student of allStudents) {
          try {
            const { data: attData } = await cachedFetch<{ records: any[] }>(
              `/api/attendance?studentId=${student.id}&date=${today}`,
              { madrasaId }
            );
            const records = attData.records || [];
            if (records.length > 0) {
              newAttData[student.id] = records[0].status;
            } else {
              newAttData[student.id] = "UNMARKED";
            }
          } catch {
            newAttData[student.id] = "UNMARKED";
          }
        }

        setAttendanceData(newAttData);
      } catch {
        toast({
          title: t("dashboard.dataLoadError"),
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [madrasaId, t]);

  if (loading) return <DashboardSkeleton />;

  const handleChildClick = (studentId: string) => {
    setSelectedChild(studentId);
  };

  const handleViewDetails = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveView("students");
  };

  const selectedChildData = children.find((c) => c.id === selectedChild);

  // Attendance status icon mapping
  const statusIconMap: Record<string, React.ReactNode> = {
    PRESENT: <CheckCircle className="h-3.5 w-3.5" />,
    ABSENT: <XCircle className="h-3.5 w-3.5" />,
  };

  const statusDotMap: Record<string, string> = {
    PRESENT: "bg-emerald-500",
    ABSENT: "bg-red-500",
    LEAVE: "bg-amber-500",
    HOLIDAY: "bg-blue-500",
    UNMARKED: "bg-gray-400",
  };

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30">
          <Users className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.parentDashboard")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
            {t("dashboard.viewChildrenPerformance")}
          </p>
        </div>
      </div>

      {children.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="p-12 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.noChildData")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {children.map((child) => {
            const attStatus = attendanceData[child.id] || "UNMARKED";
            const statusLabel: Record<string, string> = {
              PRESENT: t("dashboard.present"),
              ABSENT: t("dashboard.absentLabel"),
              LEAVE: t("dashboard.leave"),
              HOLIDAY: t("dashboard.holiday"),
              UNMARKED: t("dashboard.notMarked"),
            };
            const statusColor: Record<string, string> = {
              PRESENT:
                "bg-emerald-100/80 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700",
              ABSENT:
                "bg-red-100/80 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700",
              LEAVE:
                "bg-amber-100/80 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700",
              HOLIDAY:
                "bg-blue-100/80 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-700",
              UNMARKED:
                "bg-gray-100/80 text-gray-700 border-gray-200 dark:bg-gray-800/30 dark:text-gray-400 dark:border-gray-700",
            };

            return (
              <Card
                key={child.id}
                className={`group cursor-pointer transition-all duration-300 rounded-2xl border-0 shadow-sm hover:shadow-lg hover:-translate-y-0.5 ${
                  selectedChild === child.id
                    ? "ring-2 ring-emerald-500 shadow-lg"
                    : ""
                }`}
                onClick={() => handleChildClick(child.id)}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
                        <GraduationCap className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <h3 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                        {child.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${statusDotMap[attStatus] || statusDotMap.UNMARKED}`} />
                      <Badge
                        variant="outline"
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusColor[attStatus] || statusColor.UNMARKED}`}
                        style={isUrdu ? urdu : undefined}
                      >
                        {statusIconMap[attStatus]}
                        {statusLabel[attStatus] || attStatus}
                      </Badge>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground space-y-1.5" style={isUrdu ? urdu : undefined}>
                    <p className="flex items-center gap-2">
                      <div className="flex h-5 w-5 items-center justify-center rounded-md bg-muted/50">
                        <BookOpen className="h-3 w-3" />
                      </div>
                      {t("dashboard.classLabel")}{" "}
                      {child.currentClass?.name || "—"}
                    </p>
                    <p className="flex items-center gap-2">
                      <div className="flex h-5 w-5 items-center justify-center rounded-md bg-muted/50">
                        <Users className="h-3 w-3" />
                      </div>
                      {t("dashboard.fatherLabel")} {child.fatherName || "—"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Selected Child Detail ── */}
      {selectedChildData && (
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden bg-gradient-to-bl from-emerald-50/50 to-white dark:from-emerald-900/10 dark:to-background">
          <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
          <CardHeader className="px-6 py-4">
            <CardTitle style={isUrdu ? urdu : undefined} className="font-bold flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
                <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              {selectedChildData.name} — {t("dashboard.details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm" style={isUrdu ? urdu : undefined}>
              <div className="rounded-xl bg-muted/30 p-3.5 space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">{t("common.class")}</span>
                <p className="font-semibold">{selectedChildData.currentClass?.name || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3.5 space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.father")}</span>
                <p className="font-semibold">{selectedChildData.fatherName || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3.5 space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.admissionDate")}</span>
                <p className="font-semibold">
                  {selectedChildData.admissionDate
                    ? new Date(selectedChildData.admissionDate).toLocaleDateString(
                        locale
                      )
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3.5 space-y-1.5">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.todayAttendance")}</span>
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${statusDotMap[attendanceData[selectedChildData.id]] || statusDotMap.UNMARKED}`} />
                  <Badge
                    variant="outline"
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-medium ${
                      attendanceData[selectedChildData.id] === "PRESENT"
                        ? "bg-emerald-100/80 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
                        : attendanceData[selectedChildData.id] === "ABSENT"
                          ? "bg-red-100/80 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700"
                          : "bg-gray-100/80 text-gray-700 border-gray-200 dark:bg-gray-800/30 dark:text-gray-400 dark:border-gray-700"
                    }`}
                    style={isUrdu ? urdu : undefined}
                  >
                    {attendanceData[selectedChildData.id] === "PRESENT"
                      ? t("dashboard.present")
                      : attendanceData[selectedChildData.id] === "ABSENT"
                        ? t("dashboard.absentLabel")
                        : t("dashboard.notMarked")}
                  </Badge>
                </div>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="group/btn gap-1.5 mt-2 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700 font-medium transition-all hover:shadow-md hover:-translate-y-0.5"
              style={isUrdu ? urdu : undefined}
              onClick={() => handleViewDetails(selectedChildData.id)}
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 group-hover/btn:bg-emerald-200 dark:group-hover/btn:bg-emerald-800/50 transition-colors">
                <Eye className="h-3.5 w-3.5" />
              </div>
              {t("dashboard.viewFullDetails")}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN DASHBOARD COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Dashboard() {
  const { t, dir, isUrdu } = useTranslation();
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const role = user?.role || "";

  switch (role) {
    case "ADMIN":
      return <AdminDashboard />;
    case "NAZIM":
      return <NazimDashboard user={user!} />;
    case "USTAD":
      return <UstadDashboard user={user!} />;
    case "MUMTAHIN":
      return <MumtahinDashboard user={user!} />;
    case "PARENT":
      return <ParentDashboard user={user!} />;
    default:
      return (
        <div
          className="flex items-center justify-center min-h-[40vh]"
          dir={dir}
        >
          <p className="text-muted-foreground" style={isUrdu ? urdu : undefined}>
            {t("dashboard.dashboardLoading")}
          </p>
        </div>
      );
  }
}
