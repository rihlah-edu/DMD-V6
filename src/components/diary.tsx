"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CalendarDays,
  BookOpen,
  BookMarked,
  BookCheck,
  BookText,
  PartyPopper,
  XCircle,
  AlertCircle,
  ClipboardCheck,
  UserCheck,
  Save,
  Loader2,
  Plus,
  Trash2,
  Minus,
  Check,
  X,
  Clock,
  Users,

} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
import { cachedFetch, queuedFetch, generateCacheKey } from "@/lib/data-cache";
import { cacheStore } from "@/lib/cache-store";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Types ───────────────────────────────────────────────────
interface SessionUser {
  id?: string; name?: string; email?: string; role?: string;
  status?: string; isPremium?: boolean; madrasaId?: string; madrasaName?: string;
}

interface Surah {
  id: number; nameUrdu: string; nameArabic: string; totalAyat: number;
}

interface Parah {
  id: number; name: string;
}

interface ManzilEntryData {
  parahId: number; isHalf: boolean; errors: number; quality: string | null;
}

interface DiaryEntryData {
  studentId: string; studentName: string; fatherName: string; rollNumber: string;
  sabaqSurahId: number | null; sabaqAyatFrom: number | null; sabaqAyatTo: number | null;
  sabaqErrors: number; sabaqQuality: string | null;
  sabaqDelivered: boolean;
  sabqiDelivered: boolean; sabqiErrors: number; sabqiQuality: string | null;
  manzilDelivered: boolean;
  manzil: ManzilEntryData[]; note: string;
}

interface Holiday {
  id: string; title: string; fromDate: string; toDate: string;
}

interface LastEntry {
  sabaqSurahId: number | null;
  sabaqAyatFrom: number | null;
  sabaqAyatTo: number | null;
  sabaqQuality: string | null;
  date: string;
}

const DAY_TO_ENGLISH: Record<number, string> = {
  0: "SUNDAY", 1: "MONDAY", 2: "TUESDAY",
  3: "WEDNESDAY", 4: "THURSDAY", 5: "FRIDAY", 6: "SATURDAY",
};

function formatDate(dateStr: string, t: (key: string) => string, locale: string): string {
  const d = new Date(dateStr);
  const dayKey = DAY_TO_ENGLISH[d.getDay()];
  const dayName = dayKey ? t(`diary.days.${dayKey}`) : "";
  const formatted = d.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
  return `${dayName} - ${formatted}`;
}

// ─── Big Quality Toggle Buttons ─────────────────────────────
function QualityToggle({
  value, onChange, disabled = false,
}: {
  value: string | null; onChange: (val: string) => void; disabled?: boolean;
}) {
  const { t, isUrdu } = useTranslation();
  const options = [
    { key: "AALA", label: t("diary.aala"), activeClass: "bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105", inactiveClass: "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-800/30" },
    { key: "BEHTER", label: t("diary.behtar"), activeClass: "bg-amber-500 text-white shadow-md shadow-amber-500/30 scale-105", inactiveClass: "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800 dark:hover:bg-amber-800/30" },
    { key: "KAMZOR", label: t("diary.kamzor"), activeClass: "bg-red-500 text-white shadow-md shadow-red-500/30 scale-105", inactiveClass: "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-800/30" },
  ];
  return (
    <div className="flex flex-wrap gap-2" style={isUrdu ? urdu : undefined}>
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt.key)}
          className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl font-bold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
            value === opt.key ? opt.activeClass : opt.inactiveClass
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── Error Counter (+/-) ────────────────────────────────────
function ErrorCounter({ value, onChange, disabled }: {
  value: number; onChange: (val: number) => void; disabled?: boolean;
}) {
  const { dir, isUrdu } = useTranslation();
  return (
    <div className="flex items-center gap-1" dir={dir}>
      <button type="button" disabled={disabled || value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex items-center justify-center h-9 w-9 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 transition-all">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-center justify-center h-9 min-w-[44px] rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
        <span className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{value}</span>
      </div>
      <button type="button" disabled={disabled}
        onClick={() => onChange(value + 1)}
        className="flex items-center justify-center h-9 w-9 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 transition-all">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ─── Box Status Colors ──────────────────────────────────────
type BoxStatus = "GREEN" | "YELLOW" | "RED";

function getBoxStatus(entry: DiaryEntryData): BoxStatus {
  if (entry.sabaqDelivered && entry.sabaqQuality === "KAMZOR") return "RED";
  if (entry.sabqiDelivered && entry.sabqiQuality === "KAMZOR") return "RED";
  if (entry.manzilDelivered && entry.manzil.some((m) => m.quality === "KAMZOR")) return "RED";
  if (entry.sabaqDelivered && entry.sabaqSurahId !== null) return "GREEN";
  return "YELLOW";
}

const BOX_STYLES: Record<BoxStatus, { container: string; nameColor: string; dotColor: string; glowColor: string }> = {
  GREEN: {
    container: "bg-gradient-to-br from-emerald-50 to-green-50/80 border-emerald-300/80 dark:from-emerald-950/40 dark:to-emerald-900/20 dark:border-emerald-700/60",
    nameColor: "text-emerald-900 dark:text-emerald-200",
    dotColor: "bg-emerald-400 shadow-emerald-400/60",
    glowColor: "shadow-emerald-200/50 dark:shadow-emerald-800/30",
  },
  YELLOW: {
    container: "bg-gradient-to-br from-amber-50 to-yellow-50/80 border-amber-300/80 dark:from-amber-950/30 dark:to-amber-900/10 dark:border-amber-700/60",
    nameColor: "text-amber-900 dark:text-amber-200",
    dotColor: "bg-amber-400 shadow-amber-400/60",
    glowColor: "shadow-amber-200/50 dark:shadow-amber-800/30",
  },
  RED: {
    container: "bg-gradient-to-br from-red-50 to-rose-50/80 border-red-300/80 dark:from-red-950/40 dark:to-red-900/20 dark:border-red-700/60",
    nameColor: "text-red-900 dark:text-red-200",
    dotColor: "bg-red-400 shadow-red-400/60",
    glowColor: "shadow-red-200/50 dark:shadow-red-800/30",
  },
};

// ═══════════════════════════════════════════════════════════════
// MAIN DIARY COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function DailyDiary() {
  const { data: session, status: sessionStatus } = useSession();
  const user = (session?.user || {}) as SessionUser;
  const madrasaId = user.madrasaId || "";
  const userId = user.id || "";
  const { t, dir, isUrdu, locale } = useTranslation();

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [classes, setClasses] = useState<any[]>([]);
  const [entries, setEntries] = useState<DiaryEntryData[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Map<string, string>>(new Map());
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [parahs, setParahs] = useState<Parah[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [weeklyHoliday, setWeeklyHoliday] = useState("FRIDAY");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

  // Which student is selected for data entry
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  // Save confirmation
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  // Completed students
  const [completedStudents, setCompletedStudents] = useState<Set<string>>(new Set());

  // Holiday check
  const isWeeklyHoliday = DAY_TO_ENGLISH[new Date(selectedDate).getDay()] === weeklyHoliday;
  const customHoliday = holidays.find((h) => {
    const from = new Date(h.fromDate).toISOString().split("T")[0];
    const to = new Date(h.toDate).toISOString().split("T")[0];
    return selectedDate >= from && selectedDate <= to;
  });
  const isHoliday = isWeeklyHoliday || !!customHoliday;
  const holidayTitle = customHoliday?.title || (isWeeklyHoliday ? `${t(`diary.days.${weeklyHoliday}`)}${t("diary.weeklyHoliday")}` : "");

  const presentEntries = entries.filter((e) => attendanceMap.get(e.studentId) === "PRESENT");
  const greenCount = presentEntries.filter((e) => getBoxStatus(e) === "GREEN").length;
  const yellowCount = presentEntries.filter((e) => getBoxStatus(e) === "YELLOW").length;
  const redCount = presentEntries.filter((e) => getBoxStatus(e) === "RED").length;

  const totalStudents = entries.length;
  const presentCount = entries.filter((e) => attendanceMap.get(e.studentId) === "PRESENT").length;
  const absentCount = entries.filter((e) => attendanceMap.get(e.studentId) === "ABSENT").length;
  const unmarkedCount = entries.filter((e) => !attendanceMap.get(e.studentId)).length;

  // Selected entry for editing
  const selectedEntry = selectedIndex >= 0 ? presentEntries[selectedIndex] : null;

  // Fetch classes
  useEffect(() => {
    if (!madrasaId || sessionStatus === "loading") return;
    const fetchClasses = async () => {
      // Clear potentially stale cache for teacher role
      if (user.role === "USTAD") {
        try {
          const classesCacheKey = generateCacheKey(`/api/classes?madrasaId=${madrasaId}`);
          await cacheStore.invalidate(classesCacheKey);
        } catch { /* cache clear failure shouldn't block */ }
      }
      try {
        const { data } = await cachedFetch<{ classes: any[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId, userId });
        const classList = data.classes || [];
        setClasses(classList);
        // Auto-select first class, or reset if current selection is invalid
        if (classList.length > 0) {
          const validIds = classList.map((c: any) => c.id);
          if (!selectedClassId || !validIds.includes(selectedClassId)) {
            setSelectedClassId(classList[0].id);
          }
        } else {
          setSelectedClassId("");
          // No classes available — prevent permanent loading state
          setInitialLoad(false);
          setLoading(false);
        }
      } catch {
        // Fallback: try direct fetch if cachedFetch fails
        try {
          const res = await fetch(`/api/classes?madrasaId=${madrasaId}`);
          if (res.ok) {
            const fallbackData = await res.json();
            const classList = fallbackData.classes || [];
            setClasses(classList);
            if (classList.length > 0) {
              const validIds = classList.map((c: any) => c.id);
              if (!selectedClassId || !validIds.includes(selectedClassId)) {
                setSelectedClassId(classList[0].id);
              }
            } else {
              setSelectedClassId("");
              setInitialLoad(false);
              setLoading(false);
            }
          } else {
            toast({ title: t("diary.classesLoadError"), variant: "destructive" });
            setInitialLoad(false);
            setLoading(false);
          }
        } catch {
          toast({ title: t("diary.classesLoadError"), variant: "destructive" });
          setInitialLoad(false);
          setLoading(false);
        }
      }
    };
    fetchClasses();
  }, [madrasaId, t, sessionStatus, userId]);

  // Fetch Quran data
  useEffect(() => {
    const fetchQuran = async () => {
      try {
        const { data } = await cachedFetch<{ surahs: Surah[]; parahs: Parah[] }>('/api/quran?type=both', {});
        setSurahs(data.surahs || []);
        setParahs(data.parahs || []);
      } catch { /* silent */ }
    };
    fetchQuran();
  }, []);

  // Fetch holidays + settings
  useEffect(() => {
    if (!madrasaId || sessionStatus === "loading") return;
    const fetchHolidays = async () => {
      try {
        const [holidaysResult, settingsResult] = await Promise.all([
          cachedFetch<{ holidays: Holiday[] }>(`/api/holidays?madrasaId=${madrasaId}`, { madrasaId }),
          cachedFetch<{ settings: { weeklyHoliday: string } }>(`/api/settings?madrasaId=${madrasaId}`, { madrasaId }),
        ]);
        setHolidays(holidaysResult.data.holidays || []);
        setWeeklyHoliday(settingsResult.data.settings?.weeklyHoliday || "FRIDAY");
      } catch { /* silent */ }
    };
    fetchHolidays();
  }, [madrasaId]);

  // Fetch students + attendance + diary entries + last entries
  const fetchStudentsAndEntries = useCallback(async () => {
    if (!selectedClassId || !selectedDate) return;
    setLoading(true);
    // Clear potentially stale cache for teacher role
    if (user.role === "USTAD") {
      try {
        const studentsCacheKey = generateCacheKey(`/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`);
        await cacheStore.invalidate(studentsCacheKey);
      } catch { /* cache clear failure shouldn't block */ }
    }
    try {
      // Fetch students
      const { data: studentsData } = await cachedFetch<{ students: any[] }>(`/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`, { madrasaId });
      const studentList = studentsData.students || [];

      // Fetch attendance
      const newAttMap = new Map<string, string>();
      try {
        const { data: attData } = await cachedFetch<{ records: any[] }>(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`, { madrasaId });
        (attData.records || []).forEach((r: any) => { newAttMap.set(r.studentId, r.status); });
      } catch {
        // Fallback: try direct fetch for attendance
        try {
          const attRes = await fetch(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`);
          if (attRes.ok) {
            const attFallback = await attRes.json();
            (attFallback.records || []).forEach((r: any) => { newAttMap.set(r.studentId, r.status); });
          }
        } catch { /* attendance might not exist yet */ }
      }
      setAttendanceMap(newAttMap);

      // Fetch today's diary entries
      const existingEntries: any[] = [];
      try {
        const { data: diaryData } = await cachedFetch<{ entries: any[] }>(`/api/diary?classId=${selectedClassId}&date=${selectedDate}`, { madrasaId });
        (diaryData.entries || []).forEach((e: any) => existingEntries.push(e));
      } catch {
        // Fallback: try direct fetch for diary entries
        try {
          const diaryRes = await fetch(`/api/diary?classId=${selectedClassId}&date=${selectedDate}`);
          if (diaryRes.ok) {
            const diaryFallback = await diaryRes.json();
            (diaryFallback.entries || []).forEach((e: any) => existingEntries.push(e));
          }
        } catch { /* diary might not exist yet */ }
      }

      // Fetch last entries for auto-continue
      let lastEntriesMap: Record<string, LastEntry> = {};
      try {
        const { data: lastData } = await cachedFetch<{ lastEntries: Record<string, LastEntry> }>(`/api/diary/last-entries?classId=${selectedClassId}`, { madrasaId });
        lastEntriesMap = lastData.lastEntries || {};
      } catch {
        // Fallback: try direct fetch for last entries
        try {
          const lastRes = await fetch(`/api/diary/last-entries?classId=${selectedClassId}`);
          if (lastRes.ok) {
            const lastFallback = await lastRes.json();
            lastEntriesMap = lastFallback.lastEntries || {};
          }
        } catch { /* silent */ }
      }

      // Build entries + track which students already have SAVED diary entries
      const savedStudentIds = new Set<string>();
      const newEntries: DiaryEntryData[] = studentList.map((s: any) => {
        const existing = existingEntries.find((e: any) => e.studentId === s.id);
        const lastEntry = lastEntriesMap[s.id];

        const hasExisting = !!existing;
        const sabaqDelivered = hasExisting ? (existing.sabaqQuality !== null || existing.sabaqSurahId !== null) : false;

        if (hasExisting && sabaqDelivered && existing.sabaqSurahId !== null) {
          savedStudentIds.add(s.id);
        }

        return {
          studentId: s.id, studentName: s.name, fatherName: s.fatherName || "", rollNumber: s.rollNumber || "",
          sabaqSurahId: existing?.sabaqSurahId ?? (lastEntry?.sabaqSurahId || null),
          sabaqAyatFrom: existing?.sabaqAyatFrom ?? (lastEntry ? (lastEntry.sabaqAyatTo ? lastEntry.sabaqAyatTo + 1 : lastEntry.sabaqAyatFrom) : null),
          sabaqAyatTo: existing?.sabaqAyatTo ?? null,
          sabaqErrors: existing?.sabaqErrors ?? 0,
          sabaqQuality: existing?.sabaqQuality ?? null,
          sabaqDelivered,
          sabqiDelivered: existing ? (existing.sabqiDelivered ?? false) : false,
          sabqiErrors: existing?.sabqiErrors ?? 0,
          sabqiQuality: existing?.sabqiQuality ?? null,
          manzilDelivered: existing ? (existing.manzilEntries && existing.manzilEntries.length > 0 ? true : false) : false,
          manzil: existing?.manzilEntries?.map((m: any) => ({
            parahId: m.parahId, isHalf: m.isHalf || false, errors: m.errors || 0, quality: m.quality || null,
          })) ?? [],
          note: existing?.note ?? "",
        };
      });
      setEntries(newEntries);
      setCompletedStudents(savedStudentIds);
    } catch {
      // Fallback: try direct fetch for students if cachedFetch fails
      try {
        const studentsRes = await fetch(`/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`);
        if (studentsRes.ok) {
          const studentsFallback = await studentsRes.json();
          const studentList = studentsFallback.students || [];

          // Try to fetch attendance directly too
          const newAttMap = new Map<string, string>();
          try {
            const attRes = await fetch(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`);
            if (attRes.ok) {
              const attFallback = await attRes.json();
              (attFallback.records || []).forEach((r: any) => { newAttMap.set(r.studentId, r.status); });
            }
          } catch { /* attendance might not exist yet */ }
          setAttendanceMap(newAttMap);

          const newRecords: DiaryEntryData[] = studentList.map((s: any) => ({
            studentId: s.id, studentName: s.name, fatherName: s.fatherName || "", rollNumber: s.rollNumber || "",
            sabaqSurahId: null, sabaqAyatFrom: null, sabaqAyatTo: null,
            sabaqErrors: 0, sabaqQuality: null, sabaqDelivered: false,
            sabqiDelivered: false, sabqiErrors: 0, sabqiQuality: null,
            manzilDelivered: false, manzil: [], note: "",
          }));
          setEntries(newRecords);
          setCompletedStudents(new Set());
        } else {
          toast({ title: t("diary.studentsLoadError"), variant: "destructive" });
        }
      } catch {
        toast({ title: t("diary.studentsLoadError"), variant: "destructive" });
      }
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  }, [selectedClassId, selectedDate, madrasaId, t]);


  useEffect(() => {
    setCompletedStudents(new Set());
    if (selectedClassId) fetchStudentsAndEntries();
  }, [selectedClassId, selectedDate, fetchStudentsAndEntries]);

  const updateEntry = (studentId: string, updates: Partial<DiaryEntryData>) => {
    setEntries((prev) => prev.map((e) => e.studentId === studentId ? { ...e, ...updates } : e));
  };

  const addManzil = (studentId: string) => {
    setEntries((prev) => prev.map((e) =>
      e.studentId === studentId
        ? { ...e, manzil: [...e.manzil, { parahId: parahs.length > 0 ? parahs[0].id : 1, isHalf: false, errors: 0, quality: null }] }
        : e
    ));
  };

  const removeManzil = (studentId: string, index: number) => {
    setEntries((prev) => prev.map((e) =>
      e.studentId === studentId ? { ...e, manzil: e.manzil.filter((_, i) => i !== index) } : e
    ));
  };

  const updateManzil = (studentId: string, index: number, updates: Partial<ManzilEntryData>) => {
    setEntries((prev) => prev.map((e) =>
      e.studentId === studentId
        ? { ...e, manzil: e.manzil.map((m, i) => i === index ? { ...m, ...updates } : m) }
        : e
    ));
  };

  // Save all entries
  const handleSave = async () => {
    if (isHoliday) { toast({ title: t("diary.holidayNoEntry"), variant: "destructive" }); return; }
    const toSave = presentEntries.filter((e) => e.sabaqDelivered && e.sabaqSurahId !== null);
    if (toSave.length === 0) { toast({ title: t("diary.noDiaryEntry"), variant: "destructive" }); return; }
    setSaving(true);
    let successCount = 0, errorCount = 0;
    const promises = toSave.map((entry) => {
      const payload = {
        studentId: entry.studentId, date: selectedDate, ustadId: user.id, classId: selectedClassId,
        sabaqSurahId: entry.sabaqSurahId, sabaqAyatFrom: entry.sabaqAyatFrom, sabaqAyatTo: entry.sabaqAyatTo,
        sabaqErrors: entry.sabaqErrors, sabaqQuality: entry.sabaqQuality,
        sabqiDelivered: entry.sabqiDelivered, sabqiErrors: entry.sabqiDelivered ? entry.sabqiErrors : 0, sabqiQuality: entry.sabqiDelivered ? entry.sabqiQuality : null,
        manzil: entry.manzilDelivered ? entry.manzil : [], note: entry.note,
      };
      return queuedFetch("/api/diary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, { invalidatePatterns: ["/api/diary", "/api/classes"], madrasaId })
        .then((res) => { if (res.ok) successCount++; else errorCount++; })
        .catch(() => { errorCount++; });
    });
    await Promise.all(promises);
    if (errorCount === 0) {
      toast({ title: t("diary.diarySaved"), description: `${successCount}` });
      setCompletedStudents((prev) => {
        const next = new Set(prev);
        toSave.forEach((e) => next.add(e.studentId));
        return next;
      });
    }
    else toast({ title: t("diary.partialSave"), description: `${successCount} ${t("diary.successCount")}${isUrdu ? "،" : ","} ${errorCount} ${t("diary.failCount")}`, variant: "destructive" });
    setSaving(false);
    setShowSaveConfirm(false);
  };

  const getSurah = (id: number | null) => id ? surahs.find((s) => s.id === id) : null;

  // Select student
  const selectStudent = (idx: number) => {
    setSelectedIndex(idx === selectedIndex ? -1 : idx);
  };

  const goNext = () => {
    if (selectedIndex < presentEntries.length - 1) setSelectedIndex(selectedIndex + 1);
  };
  const goPrev = () => {
    if (selectedIndex > 0) setSelectedIndex(selectedIndex - 1);
  };

  // Show loading skeleton while session is loading
  if (sessionStatus === "loading" || (!madrasaId && initialLoad)) {
    return (
      <div className="space-y-6" dir={dir}>
        <div className="flex gap-4"><Skeleton className="h-12 w-48 rounded-xl" /><Skeleton className="h-12 w-48 rounded-xl" /></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      </div>
    );
  }

  // Show message only when session is loaded but madrasaId is missing
  if (!madrasaId) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]" dir={dir}>
        <p className="text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("diary.madrasaInfoNotAvailable")}</p>
      </div>
    );
  }

  if (initialLoad) {
    return (
      <div className="space-y-6" dir={dir}>
        <div className="flex gap-4"><Skeleton className="h-12 w-48 rounded-xl" /><Skeleton className="h-12 w-48 rounded-xl" /></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 shadow-sm shadow-primary/10">
          <BookMarked className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight" style={isUrdu ? urdu : undefined}>{t("diary.title")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>{t("diary.subtitle")}</p>
        </div>
      </div>

      {/* ── Date + Class ── */}
      <Card className="border-0 shadow-md shadow-black/[0.04] dark:shadow-black/20 bg-card rounded-2xl overflow-hidden">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1.5 min-w-0 sm:min-w-[180px]">
              <Label style={isUrdu ? urdu : undefined} className="text-xs font-semibold text-foreground/80 flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-primary" />{t("diary.date")}
              </Label>
              <div className="flex items-center gap-2">
                <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-xl h-10 bg-gray-50/50 dark:bg-gray-800/50" dir="ltr" disabled={isHoliday} />
                <span className="text-xs text-muted-foreground whitespace-nowrap" style={isUrdu ? urdu : undefined}>{formatDate(selectedDate, t, locale)}</span>
              </div>
            </div>
            <div className="space-y-1.5 min-w-0 sm:min-w-[180px]">
              <Label style={isUrdu ? urdu : undefined} className="text-xs font-semibold text-foreground/80">{t("diary.class")}</Label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger className="h-10 rounded-xl" style={isUrdu ? urdu : undefined}><SelectValue placeholder={t("diary.class")} /></SelectTrigger>
                <SelectContent>
                  {classes.map((cls) => <SelectItem key={cls.id} value={cls.id}><span style={isUrdu ? urdu : undefined}>{cls.name}</span></SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Holiday Banner ── */}
      {isHoliday && (
        <Card className="border-0 shadow-md shadow-amber-500/10 bg-gradient-to-l from-amber-50 to-amber-100/50 dark:from-amber-950/40 dark:to-amber-900/20 rounded-2xl">
          <CardContent className="p-4 flex items-center gap-3">
            <PartyPopper className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-bold text-amber-900 dark:text-amber-200 text-sm" style={isUrdu ? urdu : undefined}>{holidayTitle} — {t("diary.todayHoliday")}</span>
          </CardContent>
        </Card>
      )}

      {!selectedClassId && !initialLoad && (
        <Card className="border-0 shadow-md rounded-2xl"><CardContent className="p-10 text-center" style={isUrdu ? urdu : undefined}><p className="text-muted-foreground text-sm">{t("diary.pleaseSelectClass")}</p></CardContent></Card>
      )}

      {selectedClassId && loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3" dir={dir}>
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      )}

      {/* ── Attendance Warning ── */}
      {selectedClassId && !loading && unmarkedCount > 0 && !isHoliday && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/40">
          <ClipboardCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300" style={isUrdu ? urdu : undefined}>
            {t("diary.markAttendanceFirst")} — {unmarkedCount} {t("diary.studentsAttendancePending")}
          </p>
        </div>
      )}

      {/* ── No Present Students ── */}
      {selectedClassId && !loading && entries.length > 0 && presentEntries.length === 0 && !isHoliday && (
        <Card className="border-0 shadow-md rounded-2xl"><CardContent className="p-8 text-center" style={isUrdu ? urdu : undefined}>
          <p className="font-bold text-foreground/80 text-sm">{t("diary.noStudentsPresent")}</p>
        </CardContent></Card>
      )}

      {selectedClassId && !loading && entries.length === 0 && (
        <Card className="border-0 shadow-md rounded-2xl"><CardContent className="p-8 text-center" style={isUrdu ? urdu : undefined}>
          <p className="text-muted-foreground text-sm">{t("diary.noStudentsInClass")}</p>
        </CardContent></Card>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STUDENT NAME BOXES + INLINE ENTRY PANEL
          ═══════════════════════════════════════════════════════════ */}
      {selectedClassId && !loading && presentEntries.length > 0 && !isHoliday && (
        <>
          {/* Summary Statistics Row */}
          <div className="flex flex-wrap items-center gap-2 px-1" style={isUrdu ? urdu : undefined}>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200/60 dark:border-gray-700/60">
              <Users className="h-3 w-3 text-gray-500 dark:text-gray-400" />
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{totalStudents}</span>
              <span className="text-[10px] text-gray-500 dark:text-gray-400">{t("diary.totalStudents")}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200/60 dark:border-emerald-800/40">
              <div className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{presentCount}</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t("diary.totalPresent")}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200/60 dark:border-emerald-800/40">
              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{greenCount}</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t("diary.completed")}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200/60 dark:border-amber-800/40">
              <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-bold text-amber-700 dark:text-amber-400">{yellowCount + redCount}</span>
              <span className="text-[10px] text-amber-600 dark:text-amber-400">{t("diary.pending")}</span>
            </div>
            {redCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 dark:bg-red-900/20 border border-red-200/60 dark:border-red-800/40">
                <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs font-bold text-red-700 dark:text-red-400">{redCount}</span>
              </div>
            )}
          </div>

          {/* ── Student Name Boxes ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-2.5">
            {presentEntries.map((entry, idx) => {
              const status = getBoxStatus(entry);
              const style = BOX_STYLES[status];
              const isSelected = idx === selectedIndex;
              const isWeak = status === "RED";
              const isCompleted = completedStudents.has(entry.studentId);

              return (
                <button
                  key={entry.studentId}
                  onClick={() => selectStudent(idx)}
                  className={`relative rounded-xl border-2 p-3 transition-all duration-200 text-center cursor-pointer ${
                    isSelected
                      ? "border-primary ring-4 ring-primary/25 shadow-xl scale-[1.05] " + style.glowColor
                      : style.container + " hover:scale-[1.02] hover:shadow-md"
                  } ${isWeak ? "diary-box-weak" : ""}`}
                  style={isUrdu ? urdu : undefined}
                >
                  {/* Status Light */}
                  <div className={`absolute top-2 left-2 h-3 w-3 rounded-full ${style.dotColor} shadow-sm ${isWeak ? "animate-pulse" : ""}`} />

                  {/* Completion Checkmark */}
                  {isCompleted && !isSelected && (
                    <div className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/40">
                      <Check className="h-2.5 w-2.5 text-white" />
                    </div>
                  )}

                  {/* Name */}
                  <p className={`font-bold text-sm truncate ${isSelected ? "text-primary" : style.nameColor}`}>
                    {entry.studentName}
                  </p>

                  {/* Roll Number */}
                  {entry.rollNumber && (
                    <p className="text-[10px] text-muted-foreground/70 mt-0.5 font-mono" dir="ltr">
                      {entry.rollNumber}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* ═══════════════════════════════════════════════════════
              INLINE ENTRY PANEL — Appears below grid when student selected
              ═══════════════════════════════════════════════════════ */}
          {selectedEntry && (
            <Card className="border-2 border-primary/20 shadow-lg shadow-primary/5 dark:shadow-primary/10 bg-card rounded-2xl overflow-hidden">
              {/* Emerald Accent Bar (RTL-aware) */}
              <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
              <CardContent className="p-3 sm:p-5 space-y-4 sm:space-y-5">
                {/* ── Student Name + Navigation ── */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <BookMarked className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-primary" style={isUrdu ? urdu : undefined}>{selectedEntry.studentName}</h3>
                      {selectedEntry.fatherName && (
                        <p className="text-[10px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "و/" : "S/O"} {selectedEntry.fatherName}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-primary" dir="ltr">{selectedIndex + 1}/{presentEntries.length}</span>
                    <button type="button" disabled={selectedIndex <= 0} onClick={goPrev}
                      className="flex items-center justify-center h-9 min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 transition-all"
                      style={isUrdu ? urdu : undefined}>
                      {t("diary.previousStudent")}
                    </button>
                    <button type="button" disabled={selectedIndex >= presentEntries.length - 1} onClick={goNext}
                      className="flex items-center justify-center h-9 min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 transition-all"
                      style={isUrdu ? urdu : undefined}>
                      {t("diary.nextStudent")}
                    </button>
                  </div>
                </div>

                {/* ══════ Completion Message ══════ */}
                {completedStudents.has(selectedEntry.studentId) ? (
                  <div className="flex flex-col items-center gap-4 py-6">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                      <Check className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="text-base font-bold text-emerald-700 dark:text-emerald-300" style={isUrdu ? urdu : undefined}>{t("diary.workComplete")}</p>
                    <Button
                      variant="outline"
                      className="gap-2 rounded-xl px-5 h-9 text-sm font-semibold border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                      style={isUrdu ? urdu : undefined}
                      onClick={() => {
                        setCompletedStudents((prev) => {
                          const next = new Set(prev);
                          next.delete(selectedEntry.studentId);
                          return next;
                        });
                      }}
                    >
                      {t("diary.editEntry")}
                    </Button>
                  </div>
                ) : (
                <>
                {/* ══════ Sabaq Delivered Toggle ══════ */}
                <div className="space-y-2">
                  <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("diary.sabaq")}</Label>
                  <div className="flex gap-2" style={isUrdu ? urdu : undefined}>
                    <button
                      type="button"
                      onClick={() => updateEntry(selectedEntry.studentId, {
                        sabaqDelivered: true,
                      })}
                      className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                        selectedEntry.sabaqDelivered
                          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 scale-[1.02]"
                          : "bg-emerald-50 text-emerald-700 border-2 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-800/30"
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Check className="h-5 w-5" />
                        <span>{t("diary.delivered")}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateEntry(selectedEntry.studentId, {
                        sabaqDelivered: false,
                        sabaqQuality: null,
                      })}
                      className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                        !selectedEntry.sabaqDelivered
                          ? "bg-gray-500 text-white shadow-lg shadow-gray-500/30 scale-[1.02]"
                          : "bg-gray-50 text-gray-500 border-2 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700 dark:hover:bg-gray-700"
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <X className="h-5 w-5" />
                        <span>{t("diary.notDelivered")}</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* ══════ If Delivered → Show Detail Fields ══════ */}
                {selectedEntry.sabaqDelivered && (
                  <div className="space-y-4 pt-2 border-t border-gray-100 dark:border-gray-800">
                    {/* Surah Dropdown */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.surah")}</Label>
                      <Select
                        value={selectedEntry.sabaqSurahId?.toString() || ""}
                        onValueChange={(val) => updateEntry(selectedEntry.studentId, {
                          sabaqSurahId: val ? parseInt(val) : null,
                          sabaqAyatFrom: null, sabaqAyatTo: null,
                        })}
                      >
                        <SelectTrigger className="h-11 text-sm rounded-xl" style={isUrdu ? urdu : undefined}>
                          <SelectValue placeholder={t("diary.selectSurah")} />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {surahs.map((s) => (
                            <SelectItem key={s.id} value={s.id.toString()}>
                              <span style={isUrdu ? urdu : undefined}>{s.nameUrdu}</span> <span className="text-muted-foreground text-xs">({s.nameArabic})</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Ayat Range */}
                    {selectedEntry.sabaqSurahId && (
                      <div className="flex gap-3 items-end">
                        <div className="flex-1 space-y-1">
                          <Label className="text-[10px] font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("diary.ayatFrom")}</Label>
                          <Input type="number" min={1}
                            max={getSurah(selectedEntry.sabaqSurahId)?.totalAyat || 286}
                            value={selectedEntry.sabaqAyatFrom ?? ""}
                            onChange={(e) => updateEntry(selectedEntry.studentId, { sabaqAyatFrom: e.target.value ? parseInt(e.target.value) : null })}
                            className="h-10 rounded-xl text-center" dir="ltr" />
                        </div>
                        <span className="text-muted-foreground text-xs mb-3" style={isUrdu ? urdu : undefined}>{t("diary.ayatTo")}</span>
                        <div className="flex-1 space-y-1">
                          <Label className="text-[10px] font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("diary.ayat")}</Label>
                          <Input type="number" min={1}
                            max={getSurah(selectedEntry.sabaqSurahId)?.totalAyat || 286}
                            value={selectedEntry.sabaqAyatTo ?? ""}
                            onChange={(e) => updateEntry(selectedEntry.studentId, { sabaqAyatTo: e.target.value ? parseInt(e.target.value) : null })}
                            className="h-10 rounded-xl text-center" dir="ltr" />
                        </div>
                      </div>
                    )}

                    {/* Quality + Errors */}
                    <div className="flex flex-wrap items-start gap-5">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.quality")}</Label>
                        <QualityToggle
                          value={selectedEntry.sabaqQuality}
                          onChange={(val) => updateEntry(selectedEntry.studentId, { sabaqQuality: val })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.errors")}</Label>
                        <ErrorCounter
                          value={selectedEntry.sabaqErrors}
                          onChange={(val) => updateEntry(selectedEntry.studentId, { sabaqErrors: val })}
                        />
                      </div>
                    </div>

                    {/* ══════ Sabqi ══════ */}
                    <div className="pt-4 border-t-2 border-dashed border-emerald-200 dark:border-emerald-800/40 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                          <BookCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("diary.sabqi")}</Label>
                      </div>
                      <div className="flex gap-2" style={isUrdu ? urdu : undefined}>
                        <button
                          type="button"
                          onClick={() => updateEntry(selectedEntry.studentId, { sabqiDelivered: true })}
                          className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                            selectedEntry.sabqiDelivered
                              ? "bg-blue-500 text-white shadow-lg shadow-blue-500/30 scale-[1.02]"
                              : "bg-blue-50 text-blue-700 border-2 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800 dark:hover:bg-blue-800/30"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <Check className="h-5 w-5" />
                            <span>{t("diary.sabqiDelivered")}</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateEntry(selectedEntry.studentId, { sabqiDelivered: false, sabqiQuality: null })}
                          className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                            !selectedEntry.sabqiDelivered
                              ? "bg-gray-500 text-white shadow-lg shadow-gray-500/30 scale-[1.02]"
                              : "bg-gray-50 text-gray-500 border-2 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700 dark:hover:bg-gray-700"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <X className="h-5 w-5" />
                            <span>{t("diary.sabqiNotDelivered")}</span>
                          </div>
                        </button>
                      </div>
                      {selectedEntry.sabqiDelivered && (
                        <div className="flex flex-wrap items-start gap-5 pt-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.quality")}</Label>
                            <QualityToggle value={selectedEntry.sabqiQuality}
                              onChange={(val) => updateEntry(selectedEntry.studentId, { sabqiQuality: val })} />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.errors")}</Label>
                            <ErrorCounter value={selectedEntry.sabqiErrors}
                              onChange={(val) => updateEntry(selectedEntry.studentId, { sabqiErrors: val })} />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* ══════ Manzil ══════ */}
                    <div className="pt-4 border-t-2 border-dashed border-blue-200 dark:border-blue-800/40 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-900/30">
                          <BookText className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("diary.manzil")}</Label>
                      </div>
                      <div className="flex gap-2" style={isUrdu ? urdu : undefined}>
                        <button
                          type="button"
                          onClick={() => updateEntry(selectedEntry.studentId, { manzilDelivered: true })}
                          className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                            selectedEntry.manzilDelivered
                              ? "bg-purple-500 text-white shadow-lg shadow-purple-500/30 scale-[1.02]"
                              : "bg-purple-50 text-purple-700 border-2 border-purple-200 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400 dark:border-purple-800 dark:hover:bg-purple-800/30"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <Check className="h-5 w-5" />
                            <span>{t("diary.manzilDelivered")}</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateEntry(selectedEntry.studentId, { manzilDelivered: false })}
                          className={`flex-1 py-3 rounded-xl text-base font-bold transition-all duration-200 ${
                            !selectedEntry.manzilDelivered
                              ? "bg-gray-500 text-white shadow-lg shadow-gray-500/30 scale-[1.02]"
                              : "bg-gray-50 text-gray-500 border-2 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700 dark:hover:bg-gray-700"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <X className="h-5 w-5" />
                            <span>{t("diary.manzilNotDelivered")}</span>
                          </div>
                        </button>
                      </div>
                      {selectedEntry.manzilDelivered && (
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-purple-600 dark:text-purple-400" style={isUrdu ? urdu : undefined}>{t("diary.parah")}</span>
                            <button type="button" onClick={() => addManzil(selectedEntry.studentId)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400 dark:border-purple-800 dark:hover:bg-purple-800/30 transition-all"
                              style={isUrdu ? urdu : undefined}>
                              <Plus className="h-3 w-3" />{t("diary.addManzil")}
                            </button>
                          </div>
                          {selectedEntry.manzil.map((mz, mIdx) => (
                            <div key={mIdx} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-purple-600 dark:text-purple-400" style={isUrdu ? urdu : undefined}>{t("diary.manzil")} {mIdx + 1}</span>
                                <button type="button" onClick={() => removeManzil(selectedEntry.studentId, mIdx)}
                                  className="h-7 w-7 flex items-center justify-center rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="flex gap-3 items-end">
                                <div className="flex-1 space-y-1">
                                  <Label className="text-[10px]" style={isUrdu ? urdu : undefined}>{t("diary.parah")}</Label>
                                  <Select value={mz.parahId.toString()} onValueChange={(val) => updateManzil(selectedEntry.studentId, mIdx, { parahId: parseInt(val) })}>
                                    <SelectTrigger className="h-9 text-xs rounded-lg" style={isUrdu ? urdu : undefined}><SelectValue /></SelectTrigger>
                                    <SelectContent className="max-h-48">
                                      {parahs.map((p) => <SelectItem key={p.id} value={p.id.toString()}><span style={isUrdu ? urdu : undefined}>{t("diary.parah")} {p.id}</span></SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[10px]" style={isUrdu ? urdu : undefined}>{t("diary.half")}</Label>
                                  <div className="flex gap-1" style={isUrdu ? urdu : undefined}>
                                    <button type="button" onClick={() => updateManzil(selectedEntry.studentId, mIdx, { isHalf: false })}
                                      className={`px-2 py-1 text-xs rounded-lg font-bold ${!mz.isHalf ? "bg-purple-500 text-white" : "bg-card text-gray-500 border dark:text-gray-400"}`}
                                    >{t("diary.full")}</button>
                                    <button type="button" onClick={() => updateManzil(selectedEntry.studentId, mIdx, { isHalf: true })}
                                      className={`px-2 py-1 text-xs rounded-lg font-bold ${mz.isHalf ? "bg-purple-500 text-white" : "bg-card text-gray-500 border dark:text-gray-400"}`}
                                    >{t("diary.half")}</button>
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                <QualityToggle value={mz.quality} onChange={(val) => updateManzil(selectedEntry.studentId, mIdx, { quality: val })} />
                                <ErrorCounter value={mz.errors} onChange={(val) => updateManzil(selectedEntry.studentId, mIdx, { errors: val })} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* ══════ Note ══════ */}
                    <div className="pt-4 border-t-2 border-dashed border-purple-200 dark:border-purple-800/40 space-y-1.5">
                      <Label className="text-xs font-semibold" style={isUrdu ? urdu : undefined}>{t("diary.note")}</Label>
                      <Textarea value={selectedEntry.note} onChange={(e) => updateEntry(selectedEntry.studentId, { note: e.target.value })}
                        placeholder={t("diary.notePlaceholder")} className="text-sm rounded-xl min-h-[60px]" style={isUrdu ? urdu : undefined} />
                    </div>
                  </div>
                )}

                {/* ── Bottom Nav ── */}
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1 h-11 rounded-xl text-sm gap-1.5" style={isUrdu ? urdu : undefined}
                    onClick={goPrev} disabled={selectedIndex <= 0}>
                    {t("diary.previousStudent")}
                  </Button>
                  <Button className="flex-1 h-11 rounded-xl text-sm gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground" style={isUrdu ? urdu : undefined}
                    onClick={goNext} disabled={selectedIndex >= presentEntries.length - 1}>
                    {t("diary.nextStudent")}
                  </Button>
                </div>
                </>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── Save Button ── */}
          <div className="sticky bottom-4 z-10 flex justify-center">
            <Button
              className="gap-2.5 bg-gradient-to-l from-emerald-600 via-emerald-500 to-emerald-400 hover:from-emerald-700 hover:via-emerald-600 hover:to-emerald-500 dark:from-emerald-500 dark:via-emerald-400 dark:to-emerald-300 dark:hover:from-emerald-600 dark:hover:via-emerald-500 dark:hover:to-emerald-400 text-white rounded-2xl shadow-lg shadow-emerald-500/30 dark:shadow-emerald-400/20 h-13 px-8 text-base font-semibold transition-all duration-300 hover:shadow-xl hover:shadow-emerald-500/40 hover:scale-[1.02]"
              style={isUrdu ? urdu : undefined}
              onClick={() => setShowSaveConfirm(true)}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
              {saving ? t("attendance.saving") : t("common.save")}
            </Button>
          </div>
        </>
      )}

      {/* ── Save Confirmation ── */}
      <AlertDialog open={showSaveConfirm} onOpenChange={setShowSaveConfirm}>
        <AlertDialogContent dir={dir} className="max-w-[95vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>{t("common.save")}</AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {presentEntries.filter((e) => e.sabaqDelivered).length} {t("diary.diarySaved")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2">
            <AlertDialogCancel style={isUrdu ? urdu : undefined}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleSave} style={isUrdu ? urdu : undefined} className="bg-primary text-primary-foreground">{t("common.save")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
