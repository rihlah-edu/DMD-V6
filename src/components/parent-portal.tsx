"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  User,
  ClipboardCheck,
  BookOpen,
  Award,
  Calendar,
  CheckCircle,
  XCircle,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  BookMarked,
  Trophy,
  TrendingUp,
  Hash,
  FileText,
  Star,
  Users,
  CheckCheck,
  Megaphone,
  Lock,
  Crown,
  Wallet,
  AlertCircle,
  Clock,
} from "lucide-react";
import { HifzProgressCard } from "@/components/hifz-progress-card";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Session user type ───────────────────────────────────────
interface SessionUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
  madrasaAddress?: string;
  madrasaPhone?: string;
  madrasaIsPremium?: boolean;
}

// ─── Data types ──────────────────────────────────────────────
interface ChildInfo {
  id: string;
  name: string;
  fatherName: string;
  currentClassId: string;
  currentClass?: {
    id: string;
    name: string;
    teachers?: { teacher: { id: string; name: string } }[];
  };
  fatherWhatsapp?: string;
  madrasaId: string;
  madrasa?: { id: string; name: string };
  parentLinks?: { parent: { id: string; name: string } }[];
  admissionDate?: string;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
}

interface ManzilEntryData {
  parahId: number;
  isHalf: boolean;
  errors: number;
  quality?: string;
}

interface DiaryEntry {
  id: string;
  date: string;
  sabaqSurahId?: number;
  sabaqAyatFrom?: number;
  sabaqAyatTo?: number;
  sabaqErrors: number;
  sabaqQuality?: string;
  sabqiDelivered: boolean;
  sabqiErrors: number;
  sabqiQuality?: string;
  note?: string;
  noteSeenByParent?: boolean;
  noteSeenAt?: string; // When parent first saw the note
  ustadId: string;
  ustad?: { id: string; name: string };
  manzilEntries: ManzilEntryData[];
}

interface ResultMark {
  id: string;
  categoryId: string;
  obtained: number;
  category: { id: string; name: string; totalMarks: number };
}

interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  totalObtained: number;
  position?: number | null;
  examinerNote?: string | null;
  exam: {
    id: string;
    title: string;
    totalMarks: number;
    date: string;
  };
  marks?: ResultMark[];
}

interface SurahData {
  id: number;
  nameUrdu: string;
  nameArabic: string;
  totalAyat: number;
}

interface ParahData {
  id: number;
  name: string;
  startSurahId: number;
  startAyat: number;
  endSurahId: number;
  endAyat: number;
}

interface ExaminerInfo {
  id: string;
  userId: string;
  username: string;
  user?: { id: string; name: string };
  classes?: { class: { id: string; name: string } }[];
  classNote?: string | null;
}

interface ExamDetail {
  id: string;
  title: string;
  totalMarks: number;
  date: string;
  examiners?: ExaminerInfo[];
}

// ─── Helper: Format date in Urdu ─────────────────────────────
function formatUrduDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString("ur-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

// ─── Helper: Get current month range ─────────────────────────
function getCurrentMonthRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from, to };
}

// ─── Helper: Get previous month range ────────────────────────
function getPreviousMonthRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const to = new Date(now.getFullYear(), now.getMonth(), 0);
  return { from, to };
}

// ─── Helper: Grade from percentage ───────────────────────────
function getGrade(percentage: number, t: (key: string) => string): { label: string; color: string } {
  if (percentage >= 90) return { label: t("parentPortal.gradeExcellent"), color: "text-emerald-600 dark:text-emerald-400" };
  if (percentage >= 80) return { label: t("parentPortal.gradeVeryGood"), color: "text-emerald-500 dark:text-emerald-400" };
  if (percentage >= 70) return { label: t("parentPortal.gradeGood"), color: "text-blue-500 dark:text-blue-400" };
  if (percentage >= 60) return { label: t("parentPortal.gradeAboveAverage"), color: "text-amber-500 dark:text-amber-400" };
  if (percentage >= 50) return { label: t("parentPortal.gradeAverage"), color: "text-orange-500 dark:text-orange-400" };
  if (percentage >= 40) return { label: t("parentPortal.gradeBelowAverage"), color: "text-red-500 dark:text-red-400" };
  return { label: t("parentPortal.gradeFail"), color: "text-red-600 dark:text-red-500" };
}

// ─── Helper: Position label ──────────────────────────────────
function getPositionLabel(pos: number, t: (key: string) => string): string {
  if (pos === 1) return t("parentPortal.positionFirst");
  if (pos === 2) return t("parentPortal.positionSecond");
  if (pos === 3) return t("parentPortal.positionThird");
  if (pos === 4) return t("parentPortal.positionFourth");
  if (pos === 5) return t("parentPortal.positionFifth");
  return `${pos}${t("parentPortal.positionOther")}`;
}

// ─── Helper: Expiry label for diary notes (3 days after seen) ──
function getExpiryLabel(seenAt: Date, days: number, t: (key: string) => string): string {
  const now = new Date();
  const expiresAt = new Date(seenAt.getTime() + days * 24 * 60 * 60 * 1000);
  const remainingMs = expiresAt.getTime() - now.getTime();

  if (remainingMs <= 0) return t("parentPortal.expired");

  const remainingHours = Math.floor(remainingMs / (60 * 60 * 1000));
  const remainingDays = Math.floor(remainingHours / 24);

  if (remainingDays > 0) {
    return t("parentPortal.expiresInDays").replace("{days}", String(remainingDays));
  }
  return t("parentPortal.expiresInHours").replace("{hours}", String(remainingHours));
}

// ─── Helper: Expiry label for announcements ────────────────────
function getAnnouncementExpiryLabel(ann: any, t: (key: string) => string): string {
  const now = new Date();
  // If expiryDate is set, use it; otherwise 1 week from creation
  const expiresAt = ann.expiryDate
    ? new Date(ann.expiryDate)
    : new Date(new Date(ann.createdAt).getTime() + 7 * 24 * 60 * 60 * 1000);
  const remainingMs = expiresAt.getTime() - now.getTime();

  if (remainingMs <= 0) return t("parentPortal.expired");

  const remainingHours = Math.floor(remainingMs / (60 * 60 * 1000));
  const remainingDays = Math.floor(remainingHours / 24);

  if (remainingDays > 0) {
    return t("parentPortal.expiresInDays").replace("{days}", String(remainingDays));
  }
  return t("parentPortal.expiresInHours").replace("{hours}", String(remainingHours));
}

// ─── Attendance Calendar Day ─────────────────────────────────
function AttendanceDayCell({ date, status }: { date: number; status: string | null }) {
  const { t, isUrdu } = useTranslation();
  const bgMap: Record<string, string> = {
    PRESENT: "bg-emerald-500 text-white",
    ABSENT: "bg-red-500 text-white",
    LEAVE: "bg-amber-500 text-white",
    HOLIDAY: "bg-muted text-muted-foreground",
  };
  const labelMap: Record<string, string> = {
    PRESENT: t("parentPortal.presentShort"),
    ABSENT: t("parentPortal.absentShort"),
    LEAVE: t("parentPortal.leaveShort"),
    HOLIDAY: t("parentPortal.holidayShort"),
  };

  return (
    <div
      className={`flex items-center justify-center h-8 w-8 rounded-lg text-[11px] font-bold ${
        status ? bgMap[status] || "bg-muted/50" : "bg-muted/30 text-muted-foreground/70"
      }`}
      style={isUrdu ? urdu : undefined}
    >
      {status ? labelMap[status] || "—" : date}
    </div>
  );
}

// ─── Attendance Month Grid ───────────────────────────────────
function AttendanceMonthGrid({
  records,
  year,
  month,
  monthLabel,
}: {
  records: AttendanceRecord[];
  year: number;
  month: number;
  monthLabel: string;
}) {
  const { t, isUrdu } = useTranslation();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const adjustedFirstDay = (firstDayOfWeek + 1) % 7;

  const statusMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of records) {
      const d = new Date(r.date);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      map[key] = r.status;
    }
    return map;
  }, [records]);

  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;
  const leaveCount = records.filter((r) => r.status === "LEAVE").length;
  const totalMarked = records.filter((r) => r.status !== "HOLIDAY").length;
  const percentage = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

  const dayNames = [t("parentPortal.dayNames.0"), t("parentPortal.dayNames.1"), t("parentPortal.dayNames.2"), t("parentPortal.dayNames.3"), t("parentPortal.dayNames.4"), t("parentPortal.dayNames.5"), t("parentPortal.dayNames.6")];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-sm" style={isUrdu ? urdu : undefined}>
          {monthLabel}
        </h4>
        <Badge
          variant="outline"
          className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
          style={isUrdu ? urdu : undefined}
        >
          {percentage}% {t("parentPortal.attendancePercent")}
        </Badge>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {dayNames.map((name, i) => (
          <div key={i} className="text-center text-[10px] text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>
            {name}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: adjustedFirstDay }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const key = `${year}-${month}-${day}`;
          const status = statusMap[key] || null;
          return (
            <div key={day} className="flex flex-col items-center gap-0.5">
              <span className="text-[9px] text-muted-foreground/70">{day}</span>
              <AttendanceDayCell date={day} status={status} />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 pt-1 text-xs" style={isUrdu ? urdu : undefined}>
        <span className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
          {t("parentPortal.presentLabel")} {presentCount}
        </span>
        <span className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-red-500" />
          {t("parentPortal.absentLabel")} {absentCount}
        </span>
        <span className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
          {t("parentPortal.leaveLabel")} {leaveCount}
        </span>
      </div>
    </div>
  );
}

// ─── Collapsible Section Card (accordion controlled) ──────────
function SectionCard({
  id,
  title,
  icon,
  colorClass,
  bgIconClass,
  children,
  isOpen,
  onToggle,
  badge,
}: {
  id: string;
  title: string;
  icon: React.ReactNode;
  colorClass: string;
  bgIconClass: string;
  children: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  badge?: React.ReactNode;
}) {
  const { isUrdu } = useTranslation();
  return (
    <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
      <CardHeader
        className="pb-0 cursor-pointer select-none py-4 px-5"
        onClick={onToggle}
      >
        <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center justify-between text-[15px]">
          <div className="flex items-center gap-2.5">
            <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${bgIconClass}`}>
              {icon}
            </div>
            <span className={`font-bold ${colorClass}`}>{title}</span>
            {badge}
          </div>
          <div className={`transition-transform duration-300 ${isOpen ? "rotate-180" : "rotate-0"}`}>
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardTitle>
      </CardHeader>
      <div
        className="grid transition-[grid-template-rows] duration-300 ease-in-out"
        style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <CardContent className="pt-2 px-5 pb-5">
            {children}
          </CardContent>
        </div>
      </div>
    </Card>
  );
}

// ─── Empty State Component ───────────────────────────────────
function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  const { isUrdu } = useTranslation();
  return (
    <div className="py-8 text-center" style={isUrdu ? urdu : undefined}>
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-3">
        {icon}
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

// ─── Circular Mini Progress ──────────────────────────────────
function MiniProgress({ value, size = 56, strokeWidth = 6, colorClass = "text-emerald-500 dark:text-emerald-400" }: {
  value: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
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
          className="text-muted/30"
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
          className={`${colorClass} transition-all duration-700 ease-out`}
        />
      </svg>
      <span
        className={`absolute text-xs font-bold ${colorClass}`}
        style={isUrdu ? urdu : undefined}
      >
        {Math.round(value)}%
      </span>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function ParentSkeleton({ dir }: { dir: string }) {
  return (
    <div className="space-y-5" dir={dir}>
      <Skeleton className="h-10 w-36 rounded-2xl" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PARENT PORTAL COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function ParentPortal() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const userId = user?.id || "";
  const { t, dir, isUrdu } = useTranslation();

  // ── State ──
  const [children, setChildren] = useState<ChildInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  // ── Child data ──
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // ── Quran data ──
  const [surahs, setSurahs] = useState<SurahData[]>([]);
  const [parahs, setParahs] = useState<ParahData[]>([]);

  // ── Teacher name cache ──
  const [teacherName, setTeacherName] = useState<string>("");

  // ── Examiner name for latest exam ──
  const [examinerName, setExaminerName] = useState<string>("");

  // ── Messages: track which are read ──
  const [readMessages, setReadMessages] = useState<Set<string>>(new Set());
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);

  // ── Attendance calendar state ──
  const now = new Date();
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth());
  const [calendarYear, setCalendarYear] = useState(now.getFullYear());
  const touchStartX = useRef(0);

  // ── Accordion: which section is open ──
  const [openSection, setOpenSection] = useState<string | null>(null);

  // ── Active Tab: "dashboard" or "fee" ──
  const [activeTab, setActiveTab] = useState<"dashboard" | "fee">("dashboard");

  // ── Announcements ──
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // ── Fee data ──
  const [feeRecords, setFeeRecords] = useState<any[]>([]);
  const [feeLoading, setFeeLoading] = useState(false);

  // ── Refs for stable access in effects without causing re-runs ──
  const childrenRef = useRef<ChildInfo[]>(children);
  childrenRef.current = children;
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const tRef = useRef(t);
  tRef.current = t;

  // ── Fetch Quran data once ──
  useEffect(() => {
    const fetchQuran = async () => {
      try {
        const res = await fetch("/api/quran?type=both");
        if (res.ok) {
          const data = await res.json();
          setSurahs(data.surahs || []);
          setParahs(data.parahs || []);
        }
      } catch {
        // Silent fail for quran data
      }
    };
    fetchQuran();
  }, []);

  // ── Fetch children (PARENT role auto-filters by parentId) ──
  const fetchChildren = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/students?parentId=${userId}&isActive=true`);
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      const kids = data.students || [];
      setChildren(kids);

      if (kids.length > 0) {
        setSelectedChildId((prev) => prev || kids[0].id);
      }
    } catch {
      toastRef.current({
        title: tRef.current("parentPortal.childrenLoadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  // ── Selected child ──
  const selectedChild = children.find((c) => c.id === selectedChildId);

  // ── Fetch selected child data ──
  // Only depends on selectedChildId — reads children from ref to avoid re-triggering
  useEffect(() => {
    if (!selectedChildId) return;

    let cancelled = false;

    const fetchChildData = async () => {
      setDataLoading(true);
      try {
        const { to: curTo } = getCurrentMonthRange();
        // Read children from ref to avoid dependency on children state
        const child = childrenRef.current.find((c) => c.id === selectedChildId);
        const admissionDate = child?.admissionDate;
        const attendanceFrom = admissionDate
          ? new Date(admissionDate).toISOString().split("T")[0]
          : new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];

        const [attendanceRes, diaryRes, resultsRes] = await Promise.all([
          fetch(
            `/api/attendance?studentId=${selectedChildId}&from=${attendanceFrom}&to=${curTo.toISOString().split("T")[0]}`
          ),
          fetch(`/api/diary?studentId=${selectedChildId}`),
          fetch(`/api/results?studentId=${selectedChildId}`),
        ]);

        if (cancelled) return;

        if (attendanceRes.ok) {
          const data = await attendanceRes.json();
          setAttendance(data.records || data.attendance || []);
        }

        if (diaryRes.ok) {
          const data = await diaryRes.json();
          const entries: DiaryEntry[] = data.entries || data.diary || [];
          setDiaryEntries(entries);
          // Initialize read messages from DB noteSeenByParent field
          const alreadyRead = new Set(
            entries.filter((e) => e.noteSeenByParent === true).map((e) => e.id)
          );
          setReadMessages(alreadyRead);
          // Set teacher name: first try from diary entries, then fallback to class teachers
          if (entries.length > 0 && entries[0].ustad?.name) {
            setTeacherName(entries[0].ustad.name);
          } else {
            // Fallback: get teacher name from the child's class data
            const child = childrenRef.current.find((c) => c.id === selectedChildId);
            const classTeachers = child?.currentClass?.teachers;
            if (classTeachers && classTeachers.length > 0) {
              const names = classTeachers.map((ct) => ct.teacher.name).filter(Boolean);
              setTeacherName(names.join("، "));
            } else {
              setTeacherName("");
            }
          }
        }

        if (resultsRes.ok) {
          const data = await resultsRes.json();
          setExamResults(data.results || []);
        }
      } catch {
        if (!cancelled) {
          toastRef.current({
            title: tRef.current("parentPortal.childDataLoadError"),
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) {
          setDataLoading(false);
        }
      }
    };

    fetchChildData();

    return () => {
      cancelled = true;
    };
  }, [selectedChildId]);

  // ── Set teacher name from class data whenever selectedChild changes ──
  useEffect(() => {
    if (!selectedChild) {
      setTeacherName("");
      return;
    }
    // Try to get teacher name from class data
    const classTeachers = selectedChild.currentClass?.teachers;
    if (classTeachers && classTeachers.length > 0) {
      const names = classTeachers.map((ct: any) => ct.teacher.name).filter(Boolean);
      if (names.length > 0) {
        setTeacherName(names.join("، "));
      }
    }
  }, [selectedChild]);

  // ── Fetch announcements for parent ──
  useEffect(() => {
    if (!user?.madrasaId || !userId) return;
    const fetchAnnouncements = async () => {
      try {
        const res = await fetch(`/api/announcements?madrasaId=${user.madrasaId}&role=PARENT&userId=${userId}`);
        if (res.ok) {
          const data = await res.json();
          setAnnouncements(data.announcements || []);
        }
      } catch {
        // Silent fail
      }
    };
    fetchAnnouncements();
  }, [user?.madrasaId, userId]);

  // ── Fetch fee records ──
  useEffect(() => {
    if (!selectedChildId) return;
    let cancelled = false;
    const fetchFeeData = async () => {
      setFeeLoading(true);
      try {
        const res = await fetch(`/api/fees?studentId=${selectedChildId}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setFeeRecords(data.feeRecords || []);
        }
      } catch {
        // Silent fail
      } finally {
        if (!cancelled) setFeeLoading(false);
      }
    };
    fetchFeeData();
    return () => { cancelled = true; };
  }, [selectedChildId]);

  // ── Current month diary entries ──
  const currentMonthDiary = useMemo(() => {
    const { from, to } = getCurrentMonthRange();
    return diaryEntries.filter((e) => {
      const d = new Date(e.date);
      return d >= from && d <= to;
    });
  }, [diaryEntries]);

  // ── Previous month attendance (kept for compatibility) ──
  const prevMonthAttendance = useMemo(() => {
    const { from, to } = getPreviousMonthRange();
    return attendance.filter((r) => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });
  }, [attendance]);

  // ── Current month attendance ──
  const curMonthAttendance = useMemo(() => {
    const { from, to } = getCurrentMonthRange();
    return attendance.filter((r) => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });
  }, [attendance]);

  // ── Calendar month attendance (for displayed month in swipeable calendar) ──
  const calendarMonthAttendance = useMemo(() => {
    const from = new Date(calendarYear, calendarMonth, 1);
    const to = new Date(calendarYear, calendarMonth + 1, 0);
    return attendance.filter((r) => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });
  }, [attendance, calendarMonth, calendarYear]);

  // ── Enrollment date bounds for calendar navigation ──
  const enrollmentDate = selectedChild?.admissionDate;
  const minMonth = enrollmentDate ? new Date(enrollmentDate).getMonth() : 0;
  const minYear = enrollmentDate ? new Date(enrollmentDate).getFullYear() : 2020;
  const maxMonth = now.getMonth();
  const maxYear = now.getFullYear();

  // ── Calendar navigation helpers ──
  const canGoPrev = calendarYear > minYear || (calendarYear === minYear && calendarMonth > minMonth);
  const canGoNext = calendarYear < maxYear || (calendarYear === maxYear && calendarMonth < maxMonth);

  const goToPrevMonth = useCallback(() => {
    if (!canGoPrev) return;
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear(calendarYear - 1);
    } else {
      setCalendarMonth(calendarMonth - 1);
    }
  }, [calendarMonth, calendarYear, canGoPrev]);

  const goToNextMonth = useCallback(() => {
    if (!canGoNext) return;
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear(calendarYear + 1);
    } else {
      setCalendarMonth(calendarMonth + 1);
    }
  }, [calendarMonth, calendarYear, canGoNext]);

  // ── Touch handlers for swipe ──
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) goToNextMonth(); // swipe left → next month (towards current)
      else goToPrevMonth(); // swipe right → prev month (towards enrollment)
    }
  }, [goToNextMonth, goToPrevMonth]);

  // ── Reset calendar when child changes ──
  useEffect(() => {
    setCalendarMonth(now.getMonth());
    setCalendarYear(now.getFullYear());
  }, [selectedChildId]);

  // ── Monthly Progress Stats ──
  const monthlyStats = useMemo(() => {
    const nonHolidayCur = curMonthAttendance.filter((a) => a.status !== "HOLIDAY");
    const presentCount = nonHolidayCur.filter((a) => a.status === "PRESENT").length;
    const attendancePct = nonHolidayCur.length > 0 ? Math.round((presentCount / nonHolidayCur.length) * 100) : 0;

    const sabakEntries = currentMonthDiary.filter(
      (e) => e.sabaqAyatFrom != null && e.sabaqAyatTo != null
    );
    const totalAyatThisMonth = sabakEntries.reduce(
      (sum, e) => sum + ((e.sabaqAyatTo || 0) - (e.sabaqAyatFrom || 0) + 1),
      0
    );
    const avgDailyAyat = presentCount > 0 ? (totalAyatThisMonth / presentCount).toFixed(1) : "0";

    const completeDays = currentMonthDiary.filter((e) => {
      const hasSabak = e.sabaqAyatFrom != null && e.sabaqAyatTo != null;
      const hasSabqi = e.sabqiDelivered === true;
      const hasManzil = e.manzilEntries && e.manzilEntries.length > 0;
      return hasSabak && hasSabqi && hasManzil;
    }).length;
    const completionRatio = presentCount > 0 ? Math.round((completeDays / presentCount) * 100) : 0;

    const totalSabakAyat = totalAyatThisMonth;

    const totalManzilParas = currentMonthDiary.reduce(
      (sum, e) => sum + (e.manzilEntries?.length || 0),
      0
    );

    const lastSabakEntry = diaryEntries.find(
      (e) => e.sabaqSurahId != null && e.sabaqAyatFrom != null && e.sabaqAyatTo != null
    );
    let lastSabakInfo = "—";
    if (lastSabakEntry) {
      const surah = surahs.find((s) => s.id === lastSabakEntry.sabaqSurahId);
      if (surah) {
        lastSabakInfo = `${surah.nameUrdu} ${t("parentPortal.ayat")} ${lastSabakEntry.sabaqAyatFrom} ${t("parentPortal.fromTo")} ${lastSabakEntry.sabaqAyatTo}`;
      }
    }

    const lastManzilEntry = diaryEntries.find((e) => e.manzilEntries?.length > 0);
    let lastManzilInfo = "—";
    if (lastManzilEntry?.manzilEntries?.length) {
      const lastParah = lastManzilEntry.manzilEntries[lastManzilEntry.manzilEntries.length - 1];
      const parah = parahs.find((p) => p.id === lastParah.parahId);
      if (parah) {
        lastManzilInfo = `${t("parentPortal.parah")} ${parah.id} - ${parah.name}${lastParah.isHalf ? ` ${t("parentPortal.half")}` : ""}`;
      }
    }

    return {
      attendancePct,
      avgDailyAyat,
      completionRatio,
      totalSabakAyat,
      totalManzilParas,
      lastSabakInfo,
      lastManzilInfo,
    };
  }, [curMonthAttendance, currentMonthDiary, diaryEntries, surahs, parahs, t]);

  // ── Latest exam result with details ──
  const latestExam = useMemo(() => {
    if (examResults.length === 0) return null;
    const sorted = [...examResults].sort(
      (a, b) => new Date(b.exam.date).getTime() - new Date(a.exam.date).getTime()
    );
    return sorted[0];
  }, [examResults]);

  // ── Fee computed stats ──
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentMonthFee = feeRecords.find((r) => r.month === currentMonth && r.year === currentYear);
  const yearFeeRecords = feeRecords.filter((r) => r.year === currentYear);
  const totalPaidThisYear = yearFeeRecords.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
  const totalOutstanding = yearFeeRecords.reduce((sum, r) => sum + (r.payableAmount - r.paidAmount), 0);
  const allPayments = yearFeeRecords.flatMap((r) => r.payments || []).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const lastPayment = allPayments.length > 0 ? allPayments[0] : null;

  // ── Fetch examiner name when latest exam changes ──
  useEffect(() => {
    if (!latestExam) {
      setExaminerName("");
      return;
    }
    const fetchExaminer = async () => {
      try {
        const res = await fetch(`/api/exams/${latestExam.examId}`);
        if (res.ok) {
          const data = await res.json();
          const examDetail = data.exam;
          if (examDetail?.examiners && examDetail.examiners.length > 0) {
            const names = examDetail.examiners
              .map((ex: any) => ex.user?.name)
              .filter(Boolean);
            setExaminerName(names.length > 0 ? names.join("، ") : "");
          } else {
            setExaminerName("");
          }
        }
      } catch {
        setExaminerName("");
      }
    };
    fetchExaminer();
  }, [latestExam]);

  // ── Latest exam class position ──
  const [classPosition, setClassPosition] = useState<number | null>(null);
  useEffect(() => {
    if (!latestExam) {
      setClassPosition(null);
      return;
    }
    if (latestExam.position != null) {
      setClassPosition(latestExam.position);
      return;
    }
    const fetchPosition = async () => {
      try {
        const res = await fetch(`/api/results?examId=${latestExam.examId}`);
        if (res.ok) {
          const data = await res.json();
          const allResults: ExamResult[] = data.results || [];
          const sorted = [...allResults].sort((a, b) => b.totalObtained - a.totalObtained);
          const idx = sorted.findIndex((r) => r.studentId === latestExam.studentId);
          setClassPosition(idx >= 0 ? idx + 1 : null);
        }
      } catch {
        setClassPosition(null);
      }
    };
    fetchPosition();
  }, [latestExam]);

  // ── Messages (diary entries with notes, auto-expire 3 days after seen) ──
  const messages = useMemo(() => {
    const now = new Date();
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
    return diaryEntries
      .filter((e) => e.note && e.note.trim().length > 0)
      .filter((e) => {
        // If not seen yet, always show
        if (!e.noteSeenByParent || !e.noteSeenAt) return true;
        // If seen, show for 3 days after seen
        const seenAt = new Date(e.noteSeenAt);
        return now.getTime() - seenAt.getTime() < THREE_DAYS_MS;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [diaryEntries]);

  const unreadCount = useMemo(() => {
    return messages.filter((m) => !readMessages.has(m.id)).length;
  }, [messages, readMessages]);

  // ── Mark message as read ──
  const markAsRead = (msgId: string) => {
    setReadMessages((prev) => {
      const next = new Set(prev);
      next.add(msgId);
      return next;
    });
    // Also try to mark on backend
    fetch(`/api/diary`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diaryId: msgId, noteSeenByParent: true }),
    }).catch(() => {});
  };

  // ── Loading ──
  if (loading) return <ParentSkeleton dir={dir} />;

  // ── Premium check: Parent access requires premium institution ──
  if (!user?.madrasaIsPremium) {
    return (
      <div className="space-y-6" dir={dir}>
        <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
          {t("parentPortal.title")}
        </h1>
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1.5 bg-gradient-to-l from-gray-300 via-gray-200 to-gray-300 dark:from-gray-600 dark:via-gray-500 dark:to-gray-600" />
          <CardContent className="py-14 text-center" style={isUrdu ? urdu : undefined}>
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-bl from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 shadow-inner">
              <Lock className="h-10 w-10 text-gray-400 dark:text-gray-500" />
            </div>
            <div className="flex items-center justify-center gap-2 mb-2">
              <Crown className="h-5 w-5 text-amber-500 dark:text-amber-400" />
              <p className="text-lg font-bold text-muted-foreground/80">{t("accounts.parentAccountsPremium")}</p>
            </div>
            <p className="text-sm text-muted-foreground/80 max-w-xs mx-auto mb-4">{t("accounts.parentAccountsPremiumDesc")}</p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50/60 dark:bg-amber-900/10 border border-amber-200/60 dark:border-amber-800/30 mb-6">
              <Lock className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">{t("accounts.premiumOnlyBadge")}</span>
            </div>
            <div>
              <Button
                variant="outline"
                className="rounded-xl gap-2"
                onClick={() => signOut({ redirect: false })}
                style={isUrdu ? urdu : undefined}
              >
                {t("common.back")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // NO CHILDREN
  // ═══════════════════════════════════════════════════════════
  if (children.length === 0) {
    return (
      <div className="space-y-6" dir={dir}>
        <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
          {t("parentPortal.title")}
        </h1>
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-16 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <User className="h-8 w-8 text-muted-foreground/70" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              {t("parentPortal.noChildData")}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {t("parentPortal.noChildDataDesc")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-5" dir={dir}>
      {/* ── Title ── */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 shadow-sm">
          <Users className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("parentPortal.title")}
          </h1>
          {user?.madrasaName && (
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
          {!user?.madrasaName && (
            <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("parentPortal.subtitle")}
            </p>
          )}
        </div>
      </div>

      {/* ── Tab Buttons ── */}
      <div className="flex gap-1 p-1 rounded-xl bg-muted/40 dark:bg-muted/20">
        <button
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTab === "dashboard"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
          onClick={() => setActiveTab("dashboard")}
          style={isUrdu ? urdu : undefined}
        >
          <ClipboardCheck className="h-4 w-4" />
          {t("parentPortal.dashboardTab")}
        </button>
        <button
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTab === "fee"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
          onClick={() => setActiveTab("fee")}
          style={isUrdu ? urdu : undefined}
        >
          <Wallet className="h-4 w-4" />
          {t("parentPortal.feeTab")}
          {feeRecords.some((r) => r.status === "UNPAID" || r.status === "PARTIAL") && (
            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          )}
        </button>
      </div>

      {/* ── Children Selector ── */}
      {children.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {children.map((child) => (
            <Button
              key={child.id}
              variant={selectedChildId === child.id ? "default" : "outline"}
              size="sm"
              className={`gap-2 rounded-xl transition-all ${
                selectedChildId === child.id
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20"
                  : "hover:bg-emerald-50 dark:hover:bg-emerald-900/10"
              }`}
              onClick={() => setSelectedChildId(child.id)}
              style={isUrdu ? urdu : undefined}
            >
              <GraduationCap className="h-4 w-4" />
              {child.name}
            </Button>
          ))}
        </div>
      )}

      {/* ── Child Data ── */}
      {selectedChild && (
        <>
          {dataLoading ? (
            <ParentSkeleton dir={dir} />
          ) : activeTab === "dashboard" ? (
            <div className="space-y-4">

              {/* ════════════════════════════════════════════════
                  1. STUDENT INFO CARD (always visible, no collapse)
                  ════════════════════════════════════════════════ */}
              <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20 flex items-center justify-center flex-shrink-0 shadow-sm">
                      <User className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="font-bold text-lg truncate" style={isUrdu ? urdu : undefined}>
                        {selectedChild.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1" style={isUrdu ? urdu : undefined}>
                        <span className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5" />
                          {t("parentPortal.fatherName")} {selectedChild.fatherName}
                        </span>
                        {selectedChild.currentClass?.name && (
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5" />
                            {t("parentPortal.className")} {selectedChild.currentClass.name}
                          </span>
                        )}
                        <span className="flex items-center gap-1.5">
                          <GraduationCap className="h-3.5 w-3.5" />
                          {t("parentPortal.teacherName")} {teacherName || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ════════════════════════════════════════════════
                  HIFZ PROGRESS CARD (clickable → detail dialog)
                  ════════════════════════════════════════════════ */}
              {selectedChildId && (
                <HifzProgressCard studentId={selectedChildId} />
              )}

              {/* ════════════════════════════════════════════════
                  2. MONTHLY RATIOS CARD (collapsible)
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="monthly-ratios"
                title={t("parentPortal.monthlyRatios")}
                icon={<TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                colorClass="text-emerald-700 dark:text-emerald-300"
                bgIconClass="bg-emerald-100 dark:bg-emerald-900/30"
                isOpen={openSection === "monthly-ratios"}
                onToggle={() => setOpenSection(openSection === "monthly-ratios" ? null : "monthly-ratios")}
              >
                <div className="space-y-4">
                  {/* Attendance Ratio */}
                  <div className="flex items-center gap-4 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/10">
                    <div className="flex-1 min-w-0" style={isUrdu ? urdu : undefined}>
                      <p className="text-xs text-muted-foreground mb-0.5">{t("parentPortal.attendanceRatio")}</p>
                      <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                        {monthlyStats.attendancePct}%
                      </p>
                    </div>
                    <div className="shrink-0">
                      <MiniProgress value={monthlyStats.attendancePct} colorClass="text-emerald-500 dark:text-emerald-400" />
                    </div>
                  </div>

                  {/* Daily Sabak Ayat Ratio */}
                  <div className="flex items-center gap-4 p-3 rounded-xl bg-blue-50/60 dark:bg-blue-900/10">
                    <div className="flex-1 min-w-0" style={isUrdu ? urdu : undefined}>
                      <p className="text-xs text-muted-foreground mb-0.5">{t("parentPortal.dailySabaqAyat")}</p>
                      <p className="text-xl font-bold text-blue-600 dark:text-blue-400" dir="ltr">
                        {monthlyStats.avgDailyAyat}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <MiniProgress value={Math.min(100, Math.round(Number(monthlyStats.avgDailyAyat) * 10))} colorClass="text-blue-500 dark:text-blue-400" />
                    </div>
                  </div>

                  {/* Work Completion Ratio */}
                  <div className="flex items-center gap-4 p-3 rounded-xl bg-purple-50/60 dark:bg-purple-900/10">
                    <div className="flex-1 min-w-0" style={isUrdu ? urdu : undefined}>
                      <p className="text-xs text-muted-foreground mb-0.5">{t("parentPortal.workCompletionRatio")}</p>
                      <p className="text-xl font-bold text-purple-600 dark:text-purple-400" dir="ltr">
                        {monthlyStats.completionRatio}%
                      </p>
                    </div>
                    <div className="shrink-0">
                      <MiniProgress value={monthlyStats.completionRatio} colorClass="text-purple-500 dark:text-purple-400" />
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  3. TOTAL SABAK & TOTAL MANZIL CARD (collapsible)
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="total-sabak-manzil"
                title={t("parentPortal.totalSabaqManzil")}
                icon={<BookOpen className="h-4 w-4 text-teal-600 dark:text-teal-400" />}
                colorClass="text-teal-700 dark:text-teal-300"
                bgIconClass="bg-teal-100 dark:bg-teal-900/30"
                isOpen={openSection === "total-sabak-manzil"}
                onToggle={() => setOpenSection(openSection === "total-sabak-manzil" ? null : "total-sabak-manzil")}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                  <div className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-900/10 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-900/30 mx-auto mb-2">
                      <BookOpen className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    </div>
                    <p className="text-2xl font-bold text-teal-600 dark:text-teal-400" dir="ltr">
                      {monthlyStats.totalSabakAyat}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1" style={isUrdu ? urdu : undefined}>{t("parentPortal.sabaqAyahs")}</p>
                  </div>
                  {/* Total Manzil Paras */}
                  <div className="p-4 rounded-xl bg-orange-50/60 dark:bg-orange-900/10 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30 mx-auto mb-2">
                      <BookMarked className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <p className="text-2xl font-bold text-orange-600 dark:text-orange-400" dir="ltr">
                      {monthlyStats.totalManzilParas}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1" style={isUrdu ? urdu : undefined}>{t("parentPortal.manzilParas")}</p>
                  </div>
                </div>
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  4. LAST SABAK & LAST MANZIL CARD (collapsible)
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="last-sabak-manzil"
                title={t("parentPortal.lastSabakInfo")}
                icon={<Hash className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                colorClass="text-rose-700 dark:text-rose-300"
                bgIconClass="bg-rose-100 dark:bg-rose-900/30"
                isOpen={openSection === "last-sabak-manzil"}
                onToggle={() => setOpenSection(openSection === "last-sabak-manzil" ? null : "last-sabak-manzil")}
              >
                <div className="space-y-3">
                  {/* Last Sabak */}
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-50/60 dark:bg-rose-900/10">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-900/30">
                      <BookOpen className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div style={isUrdu ? urdu : undefined}>
                      <p className="text-xs text-muted-foreground">{t("parentPortal.lastSabakInfo")}</p>
                      <p className="font-bold text-sm text-rose-600 dark:text-rose-400">
                        {monthlyStats.lastSabakInfo}
                      </p>
                    </div>
                  </div>
                  {/* Last Manzil */}
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-orange-50/60 dark:bg-orange-900/10">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30">
                      <BookMarked className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div style={isUrdu ? urdu : undefined}>
                      <p className="text-xs text-muted-foreground">{t("parentPortal.lastManzilInfo")}</p>
                      <p className="font-bold text-sm text-orange-600 dark:text-orange-400">
                        {monthlyStats.lastManzilInfo}
                      </p>
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  5. ATTENDANCE CARD - Swipeable Monthly Calendar
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="attendance"
                title={t("parentPortal.attendanceSummary")}
                icon={<ClipboardCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                colorClass="text-emerald-700 dark:text-emerald-300"
                bgIconClass="bg-emerald-100 dark:bg-emerald-900/30"
                isOpen={openSection === "attendance"}
                onToggle={() => setOpenSection(openSection === "attendance" ? null : "attendance")}
                badge={
                  calendarYear === maxYear && calendarMonth === maxMonth ? (
                    <Badge className="h-5 px-1.5 text-[10px] bg-emerald-500 text-white rounded-full">{t("parentPortal.thisMonth")}</Badge>
                  ) : undefined
                }
              >
                <div className="space-y-3">
                  {/* Month Navigation Header */}
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg shrink-0"
                      onClick={goToNextMonth}
                      disabled={!canGoNext}
                      style={isUrdu ? urdu : undefined}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex-1 text-center min-w-0">
                      <h3 className="font-bold text-sm truncate" style={isUrdu ? urdu : undefined}>
                        {new Date(calendarYear, calendarMonth, 1).toLocaleDateString("ur-PK", { month: "long", year: "numeric" })}
                      </h3>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg shrink-0"
                      onClick={goToPrevMonth}
                      disabled={!canGoPrev}
                      style={isUrdu ? urdu : undefined}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Swipeable Calendar Area */}
                  <div
                    className="touch-pan-y select-none"
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                  >
                    <AttendanceMonthGrid
                      records={calendarMonthAttendance}
                      year={calendarYear}
                      month={calendarMonth}
                      monthLabel={new Date(calendarYear, calendarMonth, 1).toLocaleDateString("ur-PK", { month: "long", year: "numeric" })}
                    />
                  </div>

                  {/* Summary Row */}
                  <div className="grid grid-cols-3 gap-1 sm:gap-2 pt-1">
                    {(() => {
                      const present = calendarMonthAttendance.filter((r) => r.status === "PRESENT").length;
                      const absent = calendarMonthAttendance.filter((r) => r.status === "ABSENT").length;
                      const leave = calendarMonthAttendance.filter((r) => r.status === "LEAVE").length;
                      return (
                        <>
                          <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/10 text-center">
                            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">{present}</p>
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("attendance.present")}</p>
                          </div>
                          <div className="p-2 rounded-xl bg-red-50/60 dark:bg-red-900/10 text-center">
                            <p className="text-lg font-bold text-red-600 dark:text-red-400" dir="ltr">{absent}</p>
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("attendance.absent")}</p>
                          </div>
                          <div className="p-2 rounded-xl bg-amber-50/60 dark:bg-amber-900/10 text-center">
                            <p className="text-lg font-bold text-amber-600 dark:text-amber-400" dir="ltr">{leave}</p>
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("attendance.leave")}</p>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Swipe hint */}
                  <p className="text-center text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                    ← {t("parentPortal.swipeHint")} →
                  </p>
                </div>
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  6. EXAM CARD (collapsible)
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="exam"
                title={t("parentPortal.examResults")}
                icon={<Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                colorClass="text-amber-700 dark:text-amber-300"
                bgIconClass="bg-amber-100 dark:bg-amber-900/30"
                isOpen={openSection === "exam"}
                onToggle={() => setOpenSection(openSection === "exam" ? null : "exam")}
              >
                {latestExam ? (
                  <div className="space-y-3">
                    {/* Exam Name */}
                    <div>
                      <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.lastExamName")}</p>
                      <p className="font-bold text-sm truncate" style={isUrdu ? urdu : undefined}>
                        {latestExam.exam.title}
                      </p>
                    </div>

                    {/* Examiner Name */}
                    {examinerName && (
                      <div>
                        <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.examinerNameLabel")}</p>
                        <p className="font-medium text-sm" style={isUrdu ? urdu : undefined}>
                          {examinerName}
                        </p>
                      </div>
                    )}

                    {/* Exam Date */}
                    <div>
                      <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("common.date")}</p>
                      <p className="text-sm" style={isUrdu ? urdu : undefined}>
                        <Calendar className="h-3 w-3 inline-block ml-1" />
                        {formatUrduDate(latestExam.exam.date)}
                      </p>
                    </div>

                    {/* Marks by Category */}
                    {latestExam.marks && latestExam.marks.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
                          {t("parentPortal.marksByCategory")}
                        </p>
                        <div className="space-y-1.5">
                          {latestExam.marks.map((mark) => {
                            const pct = mark.category.totalMarks > 0
                              ? Math.round((mark.obtained / mark.category.totalMarks) * 100)
                              : 0;
                            return (
                              <div key={mark.id} className="p-2.5 rounded-xl bg-muted/20">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs font-medium" style={isUrdu ? urdu : undefined}>
                                    {mark.category.name}
                                  </span>
                                  <span className="text-xs font-bold" dir="ltr">
                                    {mark.obtained}/{mark.category.totalMarks}
                                  </span>
                                </div>
                                <div className="w-full bg-muted rounded-full h-1.5">
                                  <div
                                    className={`h-1.5 rounded-full transition-all ${
                                      pct >= 80 ? "bg-emerald-500" :
                                      pct >= 60 ? "bg-amber-500" : "bg-red-500"
                                    }`}
                                    style={{ width: `${Math.min(100, pct)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Total Marks */}
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-900/10">
                      <span className="font-bold text-xs" style={isUrdu ? urdu : undefined}>{t("parentPortal.totalMarks")}</span>
                      <span className="font-bold text-sm text-amber-600 dark:text-amber-400" dir="ltr">
                        {latestExam.totalObtained}/{latestExam.exam.totalMarks}
                      </span>
                    </div>

                    {/* Percentage Bar */}
                    {latestExam.exam.totalMarks > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs" style={isUrdu ? urdu : undefined}>
                          <span className="text-muted-foreground">{t("results.percentage")}</span>
                          <span className="font-bold" dir="ltr">
                            {Math.round((latestExam.totalObtained / latestExam.exam.totalMarks) * 100)}%
                          </span>
                        </div>
                        <Progress
                          value={Math.round((latestExam.totalObtained / latestExam.exam.totalMarks) * 100)}
                          className="h-2"
                        />
                      </div>
                    )}

                    {/* Grade & Position Row */}
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      {(() => {
                        const pct = latestExam.exam.totalMarks > 0
                          ? Math.round((latestExam.totalObtained / latestExam.exam.totalMarks) * 100)
                          : 0;
                        const grade = getGrade(pct, t);
                        return (
                          <div className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-900/10 text-center">
                            <p className="text-[10px] text-muted-foreground mb-0.5" style={isUrdu ? urdu : undefined}>{t("results.grade")}</p>
                            <p className={`font-bold text-base ${grade.color}`} style={isUrdu ? urdu : undefined}>
                              {grade.label}
                            </p>
                          </div>
                        );
                      })()}
                      {classPosition != null ? (
                        <div className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-900/10 text-center">
                          <p className="text-[10px] text-muted-foreground mb-0.5" style={isUrdu ? urdu : undefined}>{t("parentPortal.classPosition")}</p>
                          <p className="font-bold text-base text-amber-600 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                            {getPositionLabel(classPosition, t)}
                          </p>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-muted/20 text-center">
                          <p className="text-[10px] text-muted-foreground mb-0.5" style={isUrdu ? urdu : undefined}>{t("parentPortal.classPosition")}</p>
                          <p className="font-bold text-base text-muted-foreground" style={isUrdu ? urdu : undefined}>—</p>
                        </div>
                      )}
                    </div>

                    {/* Examiner Note */}
                    {latestExam.examinerNote && (
                      <div className="p-2.5 rounded-xl bg-muted/30 border" style={isUrdu ? urdu : undefined}>
                        <p className="text-[10px] font-medium text-muted-foreground mb-0.5">
                          {t("reports.examinerComment")}:
                        </p>
                        <p className="text-xs leading-relaxed">{latestExam.examinerNote}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <EmptyState
                    icon={<Award className="h-7 w-7 text-amber-400/50 dark:text-amber-400/40" />}
                    message={t("parentPortal.noExamResults")}
                  />
                )}
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  FEE INFORMATION CARD
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="fees"
                title={t("parentPortal.feeInfo")}
                icon={<Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                colorClass="text-emerald-700 dark:text-emerald-300"
                bgIconClass="bg-emerald-100 dark:bg-emerald-900/30"
                isOpen={openSection === "fees"}
                onToggle={() => setOpenSection(openSection === "fees" ? null : "fees")}
                badge={currentMonthFee && currentMonthFee.status !== "PAID" ? (
                  <Badge className="h-5 min-w-[20px] px-1.5 text-[10px] bg-red-500 text-white rounded-full">
                    {isUrdu ? "بقایا" : "Due"}
                  </Badge>
                ) : currentMonthFee?.status === "PAID" ? (
                  <Badge className="h-5 min-w-[20px] px-1.5 text-[10px] bg-emerald-500 text-white rounded-full">
                    ✓
                  </Badge>
                ) : undefined}
              >
                {feeLoading ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-1 sm:gap-2">
                      {[1,2,3].map(i => (
                        <div key={i} className="h-16 bg-muted/30 animate-pulse rounded-xl" />
                      ))}
                    </div>
                    <div className="h-20 bg-muted/30 animate-pulse rounded-xl" />
                  </div>
                ) : feeRecords.length === 0 ? (
                  <EmptyState
                    icon={<Wallet className="h-7 w-7 text-emerald-400/50 dark:text-emerald-400/40" />}
                    message={t("parentPortal.noFeeRecords")}
                  />
                ) : (
                  <div className="space-y-4">
                    {/* ── Current Month Fee Card ── */}
                    {currentMonthFee && (
                      <div className={`rounded-xl p-4 border ${
                        currentMonthFee.status === "PAID"
                          ? "bg-emerald-50/60 dark:bg-emerald-900/10 border-emerald-200/60 dark:border-emerald-800/30"
                          : currentMonthFee.status === "PARTIAL"
                            ? "bg-amber-50/60 dark:bg-amber-900/10 border-amber-200/60 dark:border-amber-800/30"
                            : "bg-red-50/60 dark:bg-red-900/10 border-red-200/60 dark:border-red-800/30"
                      }`}>
                        <div className="flex items-center justify-between mb-3">
                          <p className="font-bold text-sm" style={isUrdu ? urdu : undefined}>
                            {t("parentPortal.currentMonthFee")}
                          </p>
                          {currentMonthFee.status === "PAID" ? (
                            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800 text-[10px] rounded-lg">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              {t("parentPortal.paid")}
                            </Badge>
                          ) : currentMonthFee.status === "PARTIAL" ? (
                            <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800 text-[10px] rounded-lg">
                              {t("parentPortal.partial")}
                            </Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800 text-[10px] rounded-lg">
                              {t("parentPortal.unpaid")}
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                          <div className="text-center p-2 rounded-lg bg-white/50 dark:bg-gray-800/50">
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.payableAmount")}</p>
                            <p className="font-bold text-sm" dir="ltr">Rs {currentMonthFee.payableAmount.toLocaleString()}/-</p>
                          </div>
                          <div className="text-center p-2 rounded-lg bg-white/50 dark:bg-gray-800/50">
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.paidAmount")}</p>
                            <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400" dir="ltr">Rs {currentMonthFee.paidAmount.toLocaleString()}/-</p>
                          </div>
                        </div>

                        {currentMonthFee.status !== "PAID" && (
                          <div className="mt-3 text-center p-2.5 rounded-lg bg-white/70 dark:bg-gray-800/70">
                            <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.remainingAmount")}</p>
                            <p className="font-bold text-base text-red-600 dark:text-red-400" dir="ltr">Rs {(currentMonthFee.payableAmount - currentMonthFee.paidAmount).toLocaleString()}/-</p>
                          </div>
                        )}

                        {currentMonthFee.dueDate && currentMonthFee.status !== "PAID" && (
                          <p className="text-[10px] text-muted-foreground/80 mt-2 text-center" style={isUrdu ? urdu : undefined}>
                            {t("parentPortal.dueDate")}: {new Date(currentMonthFee.dueDate).toLocaleDateString(isUrdu ? "ur-PK" : "en-PK", { day: "numeric", month: "long", year: "numeric" })}
                          </p>
                        )}
                      </div>
                    )}

                    {/* ── Fee Overview Stats ── */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                      <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-900/10 text-center">
                        <p className="text-[10px] text-muted-foreground mb-1" style={isUrdu ? urdu : undefined}>{t("parentPortal.totalPaidThisYear")}</p>
                        <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400" dir="ltr">Rs {totalPaidThisYear.toLocaleString()}/-</p>
                      </div>
                      <div className="p-3 rounded-xl bg-red-50/50 dark:bg-red-900/10 text-center">
                        <p className="text-[10px] text-muted-foreground mb-1" style={isUrdu ? urdu : undefined}>{t("parentPortal.totalOutstanding")}</p>
                        <p className="font-bold text-sm text-red-600 dark:text-red-400" dir="ltr">Rs {totalOutstanding.toLocaleString()}/-</p>
                      </div>
                    </div>

                    {/* ── Fee Breakdown Table ── */}
                    <div className="space-y-2">
                      <p className="font-bold text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.feeDetails")}</p>
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {yearFeeRecords.slice().reverse().map((record) => {
                          const MONTHS = [
                            "", "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
                            "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"
                          ];
                          const MONTHS_EN = [
                            "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
                          ];
                          const monthLabel = isUrdu ? MONTHS[record.month] : MONTHS_EN[record.month];
                          const remaining = record.payableAmount - record.paidAmount;

                          return (
                            <div
                              key={record.id}
                              className={`flex items-center justify-between p-2.5 rounded-lg text-xs ${
                                record.status === "PAID"
                                  ? "bg-emerald-50/40 dark:bg-emerald-900/5"
                                  : record.status === "PARTIAL"
                                    ? "bg-amber-50/40 dark:bg-amber-900/5"
                                    : "bg-red-50/40 dark:bg-red-900/5"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-medium" style={isUrdu ? urdu : undefined}>{monthLabel} {record.year}</span>
                                {record.status === "PAID" ? (
                                  <CheckCircle className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
                                ) : record.status === "PARTIAL" ? (
                                  <Clock className="h-3 w-3 text-amber-500 dark:text-amber-400" />
                                ) : (
                                  <AlertCircle className="h-3 w-3 text-red-500 dark:text-red-400" />
                                )}
                              </div>
                              <div className="text-left" dir="ltr">
                                {record.status === "PAID" ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Rs {record.paidAmount.toLocaleString()}/-</span>
                                ) : (
                                  <span className="text-red-600 dark:text-red-400 font-medium">Rs {remaining.toLocaleString()}/-</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* ── Payment History ── */}
                    {allPayments.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-bold text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("parentPortal.paymentHistory")}</p>
                        <div className="max-h-40 overflow-y-auto space-y-1.5">
                          {allPayments.slice(0, 10).map((payment: any) => {
                            const methodLabel = (() => {
                              switch (payment.paymentMethod) {
                                case "CASH": return t("parentPortal.cash");
                                case "BANK": return t("parentPortal.bankTransfer");
                                case "JAZZCASH": return t("parentPortal.jazzCash");
                                case "EASYPAISA": return t("parentPortal.easyPaisa");
                                default: return t("parentPortal.other");
                              }
                            })();
                            return (
                              <div key={payment.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/20 text-xs">
                                <div>
                                  <p className="font-medium" dir="ltr">Rs {payment.amount.toLocaleString()}/-</p>
                                  <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{methodLabel}</p>
                                </div>
                                <p className="text-[10px] text-muted-foreground/80" dir="ltr">
                                  {new Date(payment.createdAt).toLocaleDateString(isUrdu ? "ur-PK" : "en-PK", { day: "numeric", month: "short" })}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </SectionCard>

              {/* ════════════════════════════════════════════════
                  7. ANNOUNCEMENTS CARD (highlighted, collapsible)
                  ════════════════════════════════════════════════ */}
              {announcements.length > 0 && (
                <SectionCard
                  id="announcements"
                  title={t("parentPortal.announcements")}
                  icon={<Megaphone className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                  colorClass="text-amber-700 dark:text-amber-300"
                  bgIconClass="bg-amber-100 dark:bg-amber-900/30"
                  isOpen={openSection === "announcements"}
                  onToggle={() => setOpenSection(openSection === "announcements" ? null : "announcements")}
                  badge={
                    <Badge className="h-5 min-w-[20px] px-1.5 text-[10px] bg-amber-500 text-white rounded-full">
                      {announcements.length}
                    </Badge>
                  }
                >
                  <div className="space-y-2.5">
                    {announcements.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl p-3 bg-gradient-to-bl from-amber-50/80 to-amber-100/40 dark:from-amber-900/15 dark:to-amber-800/5 border border-amber-200/60 dark:border-amber-700/30"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-200/60 dark:bg-amber-800/40 mt-0.5">
                            <Megaphone className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm text-amber-800 dark:text-amber-300 truncate" style={isUrdu ? urdu : undefined}>
                              {ann.title}
                            </p>
                            <p className="text-xs leading-relaxed text-amber-700/80 dark:text-amber-400/80 mt-1" style={isUrdu ? urdu : undefined}>
                              {ann.content}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="text-[10px] text-amber-600/60 dark:text-amber-400/60" style={isUrdu ? urdu : undefined}>
                                <Calendar className="h-2.5 w-2.5 inline-block ml-0.5" />
                                {new Date(ann.createdAt).toLocaleDateString("ur-PK", { year: "numeric", month: "long", day: "numeric" })}
                              </span>
                              {ann.expiryDate ? (
                                <span className="text-[10px] text-amber-600/60 dark:text-amber-400/60" style={isUrdu ? urdu : undefined}>
                                  تا {new Date(ann.expiryDate).toLocaleDateString("ur-PK", { month: "long", day: "numeric" })}
                                </span>
                              ) : (
                                <span className="text-[10px] text-amber-600/60 dark:text-amber-400/60" dir="ltr">
                                  {getAnnouncementExpiryLabel(ann, t)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              )}

              {/* ════════════════════════════════════════════════
                  8. MESSAGES CARD (collapsible)
                  ════════════════════════════════════════════════ */}
              <SectionCard
                id="messages"
                title={t("parentPortal.messages")}
                icon={<MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                colorClass="text-blue-700 dark:text-blue-300"
                bgIconClass="bg-blue-100 dark:bg-blue-900/30"
                isOpen={openSection === "messages"}
                onToggle={() => setOpenSection(openSection === "messages" ? null : "messages")}
                badge={unreadCount > 0 ? (
                  <Badge className="h-5 min-w-[20px] px-1.5 text-[10px] bg-red-500 text-white rounded-full">
                    {unreadCount}
                  </Badge>
                ) : undefined}
              >
                {messages.length === 0 ? (
                  <EmptyState
                    icon={<MessageSquare className="h-7 w-7 text-blue-400/50" />}
                    message={t("parentPortal.noMessages")}
                  />
                ) : (
                  <div className="space-y-2.5">
                    {messages.map((entry) => {
                      const isRead = readMessages.has(entry.id);
                      const isOpen = openMessageId === entry.id;

                      return (
                        <div
                          key={entry.id}
                          className={`rounded-xl transition-all duration-200 cursor-pointer ${
                            isRead
                              ? "bg-muted/30"
                              : "bg-blue-50/60 dark:bg-blue-900/10 ring-1 ring-blue-200/50 dark:ring-blue-800/30"
                          }`}
                          onClick={() => {
                            setOpenMessageId(isOpen ? null : entry.id);
                          }}
                        >
                          {/* Header row */}
                          <div className="flex items-center justify-between p-3">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {!isRead && (
                                <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className={`text-sm truncate ${isRead ? "text-muted-foreground" : "font-semibold"}`} style={isUrdu ? urdu : undefined}>
                                  {entry.note && entry.note.length > 50
                                    ? entry.note.substring(0, 50) + "..."
                                    : entry.note}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>
                                    <Calendar className="h-2.5 w-2.5 inline-block ml-0.5" />
                                    {formatUrduDate(entry.date)}
                                  </span>
                                  {entry.ustad?.name && (
                                    <span className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>
                                      <GraduationCap className="h-2.5 w-2.5 inline-block ml-0.5" />
                                      {entry.ustad.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </div>

                          {/* Expanded content */}
                          <div
                            className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                            style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                          >
                            <div className="overflow-hidden">
                            <div className="px-3 pb-3 space-y-2.5">
                              <Separator />
                              <p className="text-sm leading-relaxed" style={isUrdu ? urdu : undefined}>
                                {entry.note}
                              </p>
                              {!isRead && (
                                <Button
                                  size="sm"
                                  className="w-full h-9 gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs"
                                  style={isUrdu ? urdu : undefined}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markAsRead(entry.id);
                                  }}
                                >
                                  <CheckCheck className="h-4 w-4" />
                                  {t("parentPortal.markAsRead")}
                                </Button>
                              )}
                              {isRead && (
                                <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                                  <CheckCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                                  <span>{t("parentPortal.alreadyRead")}</span>
                                  {entry.noteSeenAt && (
                                    <span className="text-[10px] text-muted-foreground/80" dir="ltr">
                                      · {getExpiryLabel(new Date(entry.noteSeenAt), 3, t)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SectionCard>

            </div>
          ) : activeTab === "fee" ? (
            <div className="space-y-4">
              {/* ════════════════════════════════════════════════
                  FEE TAB — Professional Fee Information
                  ════════════════════════════════════════════════ */}

              {feeLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-28 w-full rounded-2xl" />
                  <Skeleton className="h-20 w-full rounded-2xl" />
                  <Skeleton className="h-48 w-full rounded-2xl" />
                </div>
              ) : feeRecords.length === 0 ? (
                <Card className="rounded-2xl border-0 shadow-sm">
                  <CardContent className="py-14 text-center" style={isUrdu ? urdu : undefined}>
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-900/10">
                      <Wallet className="h-8 w-8 text-amber-500 dark:text-amber-400" />
                    </div>
                    <p className="text-lg font-medium text-foreground">{t("parentPortal.noFeeRecords")}</p>
                    <p className="text-sm text-muted-foreground mt-1">{t("parentPortal.noFeeRecordsDesc")}</p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* ── Current Month Fee Status ── */}
                  <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
                    <div className={`h-1.5 ${
                      currentMonthFee?.status === "PAID"
                        ? "bg-gradient-to-l from-emerald-400 to-emerald-600"
                        : currentMonthFee?.status === "PARTIAL"
                        ? "bg-gradient-to-l from-amber-400 to-amber-600"
                        : "bg-gradient-to-l from-red-400 to-red-600"
                    }`} />
                    <CardContent className="p-5" style={isUrdu ? urdu : undefined}>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
                            <Wallet className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <h3 className="font-bold text-base">{t("parentPortal.currentMonthFee")}</h3>
                        </div>
                        {currentMonthFee && (
                          <Badge
                            className={`text-xs font-bold px-3 py-1 rounded-lg ${
                              currentMonthFee.status === "PAID"
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                                : currentMonthFee.status === "PARTIAL"
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                                : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800"
                            }`}
                          >
                            {currentMonthFee.status === "PAID"
                              ? t("parentPortal.paid")
                              : currentMonthFee.status === "PARTIAL"
                              ? t("parentPortal.partial")
                              : t("parentPortal.unpaid")}
                          </Badge>
                        )}
                      </div>

                      {currentMonthFee ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                            <div className="p-3 rounded-xl bg-muted/30">
                              <p className="text-[11px] text-muted-foreground mb-0.5">{t("parentPortal.baseFee")}</p>
                              <p className="text-lg font-bold text-foreground" dir="ltr">
                                {t("parentPortal.rs")} {currentMonthFee.baseAmount.toLocaleString()}
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-muted/30">
                              <p className="text-[11px] text-muted-foreground mb-0.5">{t("parentPortal.discount")}</p>
                              <p className="text-lg font-bold text-foreground" dir="ltr">
                                {currentMonthFee.discountPercent}%
                              </p>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/10">
                              <p className="text-[11px] text-muted-foreground mb-0.5">{t("parentPortal.paidAmount")}</p>
                              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                                {t("parentPortal.rs")} {currentMonthFee.paidAmount.toLocaleString()}
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-900/10">
                              <p className="text-[11px] text-muted-foreground mb-0.5">{t("parentPortal.remainingAmount")}</p>
                              <p className="text-lg font-bold text-amber-600 dark:text-amber-400" dir="ltr">
                                {t("parentPortal.rs")} {(currentMonthFee.payableAmount - currentMonthFee.paidAmount).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          {currentMonthFee.dueDate && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                              <Clock className="h-3.5 w-3.5" />
                              <span>{t("parentPortal.dueDate")}: {formatUrduDate(currentMonthFee.dueDate)}</span>
                            </div>
                          )}
                          {currentMonthFee.paidAt && (
                            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 pt-1">
                              <CheckCircle className="h-3.5 w-3.5" />
                              <span>{t("parentPortal.paidOn")}: {formatUrduDate(currentMonthFee.paidAt)}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-6">
                          <p className="text-sm text-muted-foreground">{t("parentPortal.noFeeRecordsDesc")}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* ── Year Overview Stats ── */}
                  <Card className="rounded-2xl border-0 shadow-sm">
                    <CardHeader className="pb-2 pt-4 px-5">
                      <CardTitle className="flex items-center gap-2 text-[15px]" style={isUrdu ? urdu : undefined}>
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                          <TrendingUp className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <span className="font-bold text-blue-700 dark:text-blue-300">{t("parentPortal.yearOverview")}</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-5 pb-5" style={isUrdu ? urdu : undefined}>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                        <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/10 text-center">
                          <p className="text-[10px] text-muted-foreground mb-1">{t("parentPortal.totalPaidThisYear")}</p>
                          <p className="text-base font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                            {t("parentPortal.rs")} {totalPaidThisYear.toLocaleString()}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-900/10 text-center">
                          <p className="text-[10px] text-muted-foreground mb-1">{t("parentPortal.totalOutstanding")}</p>
                          <p className="text-base font-bold text-amber-600 dark:text-amber-400" dir="ltr">
                            {t("parentPortal.rs")} {totalOutstanding.toLocaleString()}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-900/10 text-center">
                          <p className="text-[10px] text-muted-foreground mb-1">{t("parentPortal.lastPayment")}</p>
                          <p className="text-xs font-bold text-blue-600 dark:text-blue-400">
                            {lastPayment
                              ? formatUrduDate(lastPayment.createdAt)
                              : t("parentPortal.noPaymentsYet")}
                          </p>
                        </div>
                      </div>

                      {/* Paid/Unpaid month count */}
                      <div className="flex items-center justify-center gap-6 mt-4 pt-3 border-t border-border/50">
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                          <span className="text-muted-foreground">{t("parentPortal.monthsPaid")}:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {yearFeeRecords.filter((r) => r.status === "PAID").length}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                          <span className="text-muted-foreground">{t("parentPortal.monthsUnpaid")}:</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {yearFeeRecords.filter((r) => r.status !== "PAID").length}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* ── Fee Reminders (Unpaid Months) ── */}
                  {yearFeeRecords.filter((r) => r.status === "UNPAID" || r.status === "PARTIAL").length > 0 && (
                    <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
                      <div className="h-1 bg-gradient-to-l from-amber-400 to-amber-600" />
                      <CardHeader className="pb-2 pt-4 px-5">
                        <CardTitle className="flex items-center gap-2 text-[15px]" style={isUrdu ? urdu : undefined}>
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                            <AlertCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          </div>
                          <span className="font-bold text-amber-700 dark:text-amber-300">{t("parentPortal.feeReminders")}</span>
                          <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800 text-[10px] px-2 py-0.5 rounded-md">
                            {yearFeeRecords.filter((r) => r.status === "UNPAID" || r.status === "PARTIAL").length}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="px-5 pb-4" style={isUrdu ? urdu : undefined}>
                        <div className="space-y-2">
                          {yearFeeRecords
                            .filter((r) => r.status === "UNPAID" || r.status === "PARTIAL")
                            .sort((a, b) => (a.month !== b.month ? a.month - b.month : a.year - b.year))
                            .map((record) => {
                              const monthNames = isUrdu
                                ? ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"]
                                : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
                              const remaining = record.payableAmount - record.paidAmount;
                              return (
                                <div
                                  key={record.id}
                                  className="flex items-center justify-between p-3 rounded-xl bg-amber-50/40 dark:bg-amber-900/5"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={`w-2 h-8 rounded-full ${
                                      record.status === "PARTIAL" ? "bg-amber-400" : "bg-red-400"
                                    }`} />
                                    <div>
                                      <p className="text-sm font-semibold">
                                        {monthNames[record.month - 1]} {record.year}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground">
                                        {t("parentPortal.rs")} {record.payableAmount.toLocaleString()} {t("parentPortal.payableAmount")}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="text-end">
                                    <p className="text-sm font-bold text-amber-600 dark:text-amber-400" dir="ltr">
                                      {t("parentPortal.rs")} {remaining.toLocaleString()}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground">
                                      {record.status === "PARTIAL" ? t("parentPortal.partial") : t("parentPortal.unpaid")}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* ── Monthly Fee Breakdown ── */}
                  <SectionCard
                    id="fee-monthly-breakdown"
                    title={t("parentPortal.monthlyBreakdown")}
                    icon={<FileText className="h-4 w-4 text-teal-600 dark:text-teal-400" />}
                    colorClass="text-teal-700 dark:text-teal-300"
                    bgIconClass="bg-teal-100 dark:bg-teal-900/30"
                    isOpen={openSection === "fee-monthly-breakdown"}
                    onToggle={() => setOpenSection(openSection === "fee-monthly-breakdown" ? null : "fee-monthly-breakdown")}
                  >
                    <div className="space-y-2">
                      {yearFeeRecords
                        .sort((a, b) => b.month - a.month)
                        .map((record) => {
                          const monthNames = isUrdu
                            ? ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"]
                            : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
                          const remaining = record.payableAmount - record.paidAmount;
                          const paidPercent = record.payableAmount > 0 ? Math.round((record.paidAmount / record.payableAmount) * 100) : 0;
                          return (
                            <div
                              key={record.id}
                              className="p-3 rounded-xl border border-border/40 hover:border-border transition-colors"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold" style={isUrdu ? urdu : undefined}>
                                    {monthNames[record.month - 1]}
                                  </span>
                                  <Badge
                                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                                      record.status === "PAID"
                                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                                        : record.status === "PARTIAL"
                                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800"
                                    }`}
                                  >
                                    {record.status === "PAID"
                                      ? t("parentPortal.paid")
                                      : record.status === "PARTIAL"
                                      ? t("parentPortal.partial")
                                      : t("parentPortal.unpaid")}
                                  </Badge>
                                </div>
                                <span className="text-sm font-bold" dir="ltr" style={isUrdu ? urdu : undefined}>
                                  {t("parentPortal.rs")} {record.payableAmount.toLocaleString()}
                                </span>
                              </div>
                              {/* Payment progress bar */}
                              <div className="w-full h-1.5 rounded-full bg-muted/50 mb-2">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    record.status === "PAID"
                                      ? "bg-emerald-500"
                                      : record.status === "PARTIAL"
                                      ? "bg-amber-500"
                                      : "bg-red-400"
                                  }`}
                                  style={{ width: `${paidPercent}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span>{t("parentPortal.paidAmount")}: {t("parentPortal.rs")} {record.paidAmount.toLocaleString()}</span>
                                {remaining > 0 && (
                                  <span className="text-amber-600 dark:text-amber-400">
                                    {t("parentPortal.remainingAmount")}: {t("parentPortal.rs")} {remaining.toLocaleString()}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </SectionCard>

                  {/* ── Payment History ── */}
                  <SectionCard
                    id="fee-payment-history"
                    title={t("parentPortal.paymentHistory")}
                    icon={<CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                    colorClass="text-emerald-700 dark:text-emerald-300"
                    bgIconClass="bg-emerald-100 dark:bg-emerald-900/30"
                    isOpen={openSection === "fee-payment-history"}
                    onToggle={() => setOpenSection(openSection === "fee-payment-history" ? null : "fee-payment-history")}
                  >
                    {allPayments.length === 0 ? (
                      <div className="py-6 text-center" style={isUrdu ? urdu : undefined}>
                        <p className="text-sm text-muted-foreground">{t("parentPortal.noPaymentsYet")}</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {allPayments.map((payment: any) => {
                          const methodLabels: Record<string, string> = {
                            CASH: t("parentPortal.cash"),
                            BANK: t("parentPortal.bankTransfer"),
                            JAZZCASH: t("parentPortal.jazzCash"),
                            EASYPAISA: t("parentPortal.easyPaisa"),
                            OTHER: t("parentPortal.other"),
                          };
                          return (
                            <div
                              key={payment.id}
                              className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/30 dark:bg-emerald-900/5"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-2 h-8 rounded-full bg-emerald-400" />
                                <div>
                                  <p className="text-sm font-semibold" dir="ltr">
                                    {t("parentPortal.rs")} {payment.amount.toLocaleString()}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>
                                    {methodLabels[payment.paymentMethod] || payment.paymentMethod}
                                    {payment.paymentRef && (
                                      <span className="text-muted-foreground/80" dir="ltr"> · {payment.paymentRef}</span>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="text-end">
                                <p className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>
                                  {formatUrduDate(payment.createdAt)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </SectionCard>
                </>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
