"use client";

import { useState, useEffect, useCallback } from "react";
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
          className="text-emerald-500 transition-all duration-700 ease-out"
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

// ─── Stat Card Component ─────────────────────────────────────
function StatCard({
  title,
  value,
  icon,
  color = "emerald",
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color?: string;
}) {
  const { isUrdu } = useTranslation();
  const colorMap: Record<string, string> = {
    emerald:
      "bg-emerald-100/80 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
    blue: "bg-blue-100/80 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    amber:
      "bg-amber-100/80 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    purple:
      "bg-purple-100/80 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
    rose: "bg-rose-100/80 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400",
  };

  const gradientMap: Record<string, string> = {
    emerald: "stat-card-emerald",
    blue: "stat-card-blue",
    amber: "stat-card-amber",
    purple: "stat-card-purple",
    rose: "stat-card-rose",
  };

  return (
    <Card className={`overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow duration-300 rounded-2xl ${gradientMap[color] || gradientMap.emerald}`}>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>
              {title}
            </p>
            <p className="text-3xl md:text-4xl font-bold tracking-tight" style={isUrdu ? urdu : undefined}>
              {value}
            </p>
          </div>
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${colorMap[color] || colorMap.emerald}`}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-5 md:p-6">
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <Building2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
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
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="text-lg font-bold">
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
                                className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm shadow-emerald-200 dark:shadow-none"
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
                                className="h-8 text-xs gap-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-sm shadow-red-200 dark:shadow-none"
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
                                className="h-8 text-xs gap-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg shadow-sm shadow-amber-200 dark:shadow-none"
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
        // Fetch classes
        const { data: classesData } = await cachedFetch<{ classes: any[] }>(
          `/api/classes?madrasaId=${madrasaId}`,
          { madrasaId }
        );
        const classes = classesData.classes || [];
        setClassCount(classes.length);
        setTodayClasses(classes);

        // Fetch students
        const { data: studentsData } = await cachedFetch<{ students: any[] }>(
          `/api/students?madrasaId=${madrasaId}&isActive=true`,
          { madrasaId }
        );
        const students = studentsData.students || [];
        setStudentCount(students.length);
        setTodayStudents(students);

        // Fetch today's attendance
        const today = new Date().toISOString().split("T")[0];
        const { data: attendanceData } = await cachedFetch<{ records: any[] }>(
          `/api/attendance?madrasaId=${madrasaId}&date=${today}`,
          { madrasaId }
        );
        const records = attendanceData.records || [];
        const present = records.filter(
          (r: any) => r.status === "PRESENT"
        ).length;
        const total = records.length;
        setAttendancePercent(total > 0 ? (present / total) * 100 : 0);
        setTodayAttendance(records);

        // Fetch pending exams
        const { data: examsData } = await cachedFetch<{ exams: any[] }>(
          `/api/exams?madrasaId=${madrasaId}&isActive=true`,
          { madrasaId }
        );
        const exams = examsData.exams || [];
        // Exams that haven't been completed (no results yet or future date)
        const pending = exams.filter(
          (e: any) => new Date(e.date) >= new Date() || e.results?.length === 0
        );
        setPendingExams(pending.length);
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
  }, [madrasaId, t]);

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

      {/* ── Premium Feature Banner ── */}
      {isNormalNazim && status !== "PENDING" && (
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-l from-amber-400/90 via-amber-500/80 to-amber-600/70 dark:from-amber-700/60 dark:via-amber-800/50 dark:to-amber-900/40">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 dark:bg-white/10 backdrop-blur-sm">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  className="font-bold text-white text-lg"
                  style={isUrdu ? urdu : undefined}
                >
                  {t("dashboard.premiumFeatures")}
                </h3>
                <p
                  className="text-sm text-white/80"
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
                  className="gap-1.5 bg-card/90 hover:bg-card text-amber-700 h-10 rounded-xl font-semibold shadow-lg shadow-amber-900/20"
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <BookOpen className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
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

      {/* ── Stat Cards - Bento Grid ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        <StatCard
          title={t("dashboard.classCount")}
          value={classCount}
          icon={<BookOpen className="h-7 w-7" />}
          color="emerald"
        />
        <StatCard
          title={t("dashboard.studentCount")}
          value={studentCount}
          icon={<GraduationCap className="h-7 w-7" />}
          color="blue"
        />
        <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow duration-300 rounded-2xl stat-card-emerald">
          <CardContent className="p-5 md:p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>
                  {t("dashboard.todayAttendance")}
                </p>
                <p className="text-3xl md:text-4xl font-bold tracking-tight" style={isUrdu ? urdu : undefined}>
                  {Math.round(attendancePercent)}%
                </p>
              </div>
              <CircularProgress value={attendancePercent} />
            </div>
          </CardContent>
        </Card>
        <StatCard
          title={t("dashboard.pendingExams")}
          value={pendingExams}
          icon={<FileCheck className="h-7 w-7" />}
          color="amber"
        />
      </div>

      {/* ── Quick Actions ── */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
        <CardHeader className="bg-muted/30 px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {t("dashboard.quickAction")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 py-5">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="gap-2 h-10 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("classes")}
            >
              <Plus className="h-4 w-4" />
              {t("dashboard.newClass")}
            </Button>
            <Button
              variant="outline"
              className="gap-2 h-10 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:border-blue-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("students")}
            >
              <Plus className="h-4 w-4" />
              {t("dashboard.newStudent")}
            </Button>
            <Button
              variant="outline"
              className="gap-2 h-10 rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20 dark:hover:border-amber-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("exams")}
            >
              <Plus className="h-4 w-4" />
              {t("dashboard.createExam")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Today's Attendance by Class ── */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-teal-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-teal-400" />
        <CardHeader className="bg-muted/30 px-6 py-4">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <ClipboardCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {t("dashboard.todayAttendanceTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 py-5">
          {todayClasses.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("dashboard.noClassFound")}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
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
                const totalInClass = classStudents.length;
                const pct = totalInClass > 0 ? Math.round((presentCount / totalInClass) * 100) : 0;
                const isExpanded = expandedClassId === cls.id;

                return (
                  <div
                    key={cls.id}
                    className={`rounded-xl border bg-card p-3 cursor-pointer transition-all hover:shadow-sm ${isExpanded ? "col-span-2" : ""}`}
                  >
                    {/* Card header - always visible, clickable to toggle */}
                    <div
                      onClick={() => setExpandedClassId(isExpanded ? null : cls.id)}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="font-bold text-sm" style={isUrdu ? urdu : undefined}>
                          {cls.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground font-medium" style={isUrdu ? urdu : undefined}>
                          {presentCount}/{totalInClass} {t("dashboard.present")}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                          {pct}%
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </div>
                    </div>

                    {/* Expanded content - only when this card is the expanded one */}
                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t space-y-1">
                        {classStudents.length === 0 ? (
                          <div className="py-3 text-center text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                            {t("dashboard.noStudentsInClass")}
                          </div>
                        ) : (
                          classStudents.map((s: any) => {
                            const attStatus = statusMap.get(s.id) || "UNMARKED";
                            const statusConfig: Record<string, { label: string; color: string }> = {
                              PRESENT: {
                                label: t("dashboard.present"),
                                color: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700",
                              },
                              ABSENT: {
                                label: t("dashboard.absent"),
                                color: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700",
                              },
                              LEAVE: {
                                label: t("dashboard.leave"),
                                color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700",
                              },
                              UNMARKED: {
                                label: t("dashboard.notMarked"),
                                color: "bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800/30 dark:text-gray-400 dark:border-gray-700",
                              },
                            };
                            const cfg = statusConfig[attStatus] || statusConfig.UNMARKED;

                            return (
                              <div
                                key={s.id}
                                className="flex items-center justify-between py-1.5"
                              >
                                <span className="text-xs font-medium" style={isUrdu ? urdu : undefined}>
                                  {s.name}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] px-1.5 py-0 rounded-lg font-medium ${cfg.color}`}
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
    </div>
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
    <Card className="rounded-2xl border-0 shadow-sm overflow-hidden border-r-4 border-r-amber-400">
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
        <div className="space-y-3">
          {announcements.map((ann: any) => (
            <div
              key={ann.id}
              className="rounded-xl border border-amber-200 bg-gradient-to-bl from-amber-50/80 to-amber-100/40 dark:border-amber-700/50 dark:from-amber-900/15 dark:to-amber-800/10 p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-bold text-sm text-amber-800 dark:text-amber-300" style={isUrdu ? urdu : undefined}>
                  {ann.title}
                </h4>
                {ann.targetType === "INDIVIDUAL" && (
                  <Badge
                    variant="outline"
                    className="text-[9px] px-1.5 py-0 rounded-lg shrink-0 border-amber-300 text-amber-600 dark:border-amber-600 dark:text-amber-400"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("announcements.individual")}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed" style={isUrdu ? urdu : undefined}>
                {ann.content}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground/60">
                <Clock className="h-3 w-3" />
                <span style={isUrdu ? urdu : undefined}>
                  {new Date(ann.createdAt).toLocaleDateString(locale, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              </div>
            </div>
          ))}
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <UserCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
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
                <span className="text-muted-foreground/50">
                  {user.madrasaAddress && <span> · {user.madrasaAddress}</span>}
                  {user.madrasaPhone && <span> · <span dir="ltr">{user.madrasaPhone}</span></span>}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* ── Assigned Classes ── */}
      <div className="space-y-5">
        <h2 className="text-lg font-bold" style={isUrdu ? urdu : undefined}>
          {t("dashboard.myClasses")}
        </h2>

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
                <Card key={cls.id} className="overflow-hidden rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow duration-300">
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
                      <div className="h-2 w-full rounded-full bg-emerald-100 dark:bg-emerald-900/30 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-emerald-400 transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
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
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {t("dashboard.quickAction")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 py-5">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="gap-2 h-10 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("diary")}
            >
              <BookMarked className="h-4 w-4" />
              {t("dashboard.enterDiary")}
            </Button>
            <Button
              variant="outline"
              className="gap-2 h-10 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:border-blue-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => setActiveView("attendance")}
            >
              <ClipboardCheck className="h-4 w-4" />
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <FileCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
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
                className={`overflow-hidden rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow duration-300 ${info.isExpired ? "opacity-60" : ""}`}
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
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/50">
                        <CalendarClock className="h-3.5 w-3.5" />
                      </div>
                      <span>
                        {t("dashboard.examLabel")}{" "}
                        {new Date(info.examDate).toLocaleDateString(locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/50">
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

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <Users className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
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
                className={`cursor-pointer transition-all duration-300 rounded-2xl border-0 shadow-sm hover:shadow-md ${
                  selectedChild === child.id
                    ? "ring-2 ring-emerald-500 shadow-md"
                    : ""
                }`}
                onClick={() => handleChildClick(child.id)}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                      {child.name}
                    </h3>
                    <Badge
                      variant="outline"
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusColor[attStatus] || statusColor.UNMARKED}`}
                      style={isUrdu ? urdu : undefined}
                    >
                      {attStatus === "PRESENT" && (
                        <CheckCircle className="h-3 w-3 ml-0.5" />
                      )}
                      {attStatus === "ABSENT" && (
                        <XCircle className="h-3 w-3 ml-0.5" />
                      )}
                      {statusLabel[attStatus] || attStatus}
                    </Badge>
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
            <CardTitle style={isUrdu ? urdu : undefined} className="font-bold">
              {selectedChildData.name} — {t("dashboard.details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm" style={isUrdu ? urdu : undefined}>
              <div className="rounded-xl bg-muted/30 p-3 space-y-1">
                <span className="text-muted-foreground text-xs font-medium">{t("common.class")}</span>
                <p className="font-semibold">{selectedChildData.currentClass?.name || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3 space-y-1">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.father")}</span>
                <p className="font-semibold">{selectedChildData.fatherName || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3 space-y-1">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.admissionDate")}</span>
                <p className="font-semibold">
                  {selectedChildData.admissionDate
                    ? new Date(selectedChildData.admissionDate).toLocaleDateString(
                        locale
                      )
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-muted/30 p-3 space-y-1">
                <span className="text-muted-foreground text-xs font-medium">{t("dashboard.todayAttendance")}</span>
                <Badge
                  variant="outline"
                  className={`mt-1 px-2.5 py-0.5 rounded-lg text-xs font-medium ${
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
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 mt-2 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700 font-medium"
              style={isUrdu ? urdu : undefined}
              onClick={() => handleViewDetails(selectedChildData.id)}
            >
              <Eye className="h-4 w-4" />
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
