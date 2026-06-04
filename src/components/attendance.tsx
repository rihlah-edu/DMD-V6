"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarDays,
  ClipboardCheck,
  UserCheck,
  UserX,
  Save,
  Loader2,
  PartyPopper,
  Minus,
  Plus,
  Check,
  X,
  AlertCircle,
  Users,
  Download,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
import { cachedFetch, queuedFetch, generateCacheKey } from "@/lib/data-cache";
import { cacheStore } from "@/lib/cache-store";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

interface SessionUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
}

interface AttendanceRecord {
  studentId: string;
  studentName: string;
  fatherName: string;
  status: "PRESENT" | "ABSENT" | "LEAVE" | "";
}

interface Holiday {
  id: string;
  title: string;
  fromDate: string;
  toDate: string;
}

const DAY_TO_ENGLISH: Record<number, string> = {
  0: "SUNDAY", 1: "MONDAY", 2: "TUESDAY",
  3: "WEDNESDAY", 4: "THURSDAY", 5: "FRIDAY", 6: "SATURDAY",
};

function formatDate(dateStr: string, t: (key: string) => string, locale: string): string {
  const d = new Date(dateStr);
  const dayKey = DAY_TO_ENGLISH[d.getDay()];
  const dayName = dayKey ? t(`attendance.days.${dayKey}`) : "";
  const formatted = d.toLocaleDateString(locale, {
    year: "numeric", month: "long", day: "numeric",
  });
  return `${dayName} - ${formatted}`;
}

// ═══════════════════════════════════════════════════════════════
// MAIN ATTENDANCE COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Attendance() {
  const { data: session, status: sessionStatus } = useSession();
  const user = (session?.user || {}) as SessionUser;
  const madrasaId = user.madrasaId || "";
  const userId = user.id || "";
  const { t, dir, isUrdu, locale } = useTranslation();

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [classes, setClasses] = useState<any[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [weeklyHoliday, setWeeklyHoliday] = useState("FRIDAY");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [attendanceSaved, setAttendanceSaved] = useState(false);

  // Holiday check
  const isWeeklyHoliday = DAY_TO_ENGLISH[new Date(selectedDate).getDay()] === weeklyHoliday;
  const customHoliday = holidays.find((h) => {
    const from = new Date(h.fromDate).toISOString().split("T")[0];
    const to = new Date(h.toDate).toISOString().split("T")[0];
    return selectedDate >= from && selectedDate <= to;
  });
  const isHoliday = isWeeklyHoliday || !!customHoliday;
  const holidayTitle = customHoliday?.title || (isWeeklyHoliday ? `${t(`attendance.days.${weeklyHoliday}`)}${t("attendance.weeklyHoliday")}` : "");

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
            toast({ title: t("attendance.classesLoadError"), variant: "destructive" });
            setInitialLoad(false);
            setLoading(false);
          }
        } catch {
          toast({ title: t("attendance.classesLoadError"), variant: "destructive" });
          setInitialLoad(false);
          setLoading(false);
        }
      }
    };
    fetchClasses();
  }, [madrasaId, t, sessionStatus, userId]);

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

  // Fetch students + existing attendance
  const fetchData = useCallback(async () => {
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
      const { data: studentsData } = await cachedFetch<{ students: any[] }>(`/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`, { madrasaId });
      const studentList = studentsData.students || [];

      const existingRecords: any[] = [];
      try {
        const { data: attData } = await cachedFetch<{ records: any[] }>(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`, { madrasaId });
        (attData.records || []).forEach((r: any) => existingRecords.push(r));
      } catch {
        // Fallback: try direct fetch for attendance
        try {
          const attRes = await fetch(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`);
          if (attRes.ok) {
            const attFallback = await attRes.json();
            (attFallback.records || []).forEach((r: any) => existingRecords.push(r));
          }
        } catch { /* attendance might not exist yet */ }
      }

      const newRecords: AttendanceRecord[] = studentList.map((s: any) => {
        const existing = existingRecords.find((r: any) => r.studentId === s.id);
        return {
          studentId: s.id,
          studentName: s.name,
          fatherName: s.fatherName || "",
          status: existing?.status || "",
        };
      });
      setRecords(newRecords);
    } catch {
      // Fallback: try direct fetch for students if cachedFetch fails
      try {
        const studentsRes = await fetch(`/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`);
        if (studentsRes.ok) {
          const studentsFallback = await studentsRes.json();
          const studentList = studentsFallback.students || [];

          const existingRecords: any[] = [];
          try {
            const attRes = await fetch(`/api/attendance?classId=${selectedClassId}&date=${selectedDate}`);
            if (attRes.ok) {
              const attFallback = await attRes.json();
              (attFallback.records || []).forEach((r: any) => existingRecords.push(r));
            }
          } catch { /* attendance might not exist yet */ }

          const newRecords: AttendanceRecord[] = studentList.map((s: any) => {
            const existing = existingRecords.find((r: any) => r.studentId === s.id);
            return {
              studentId: s.id,
              studentName: s.name,
              fatherName: s.fatherName || "",
              status: existing?.status || "",
            };
          });
          setRecords(newRecords);
        } else {
          toast({ title: t("attendance.studentsLoadError"), variant: "destructive" });
        }
      } catch {
        toast({ title: t("attendance.studentsLoadError"), variant: "destructive" });
      }
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  }, [selectedClassId, selectedDate, madrasaId, t]);

  useEffect(() => {
    setAttendanceSaved(false);
    if (selectedClassId) fetchData();
  }, [selectedClassId, selectedDate, fetchData]);

  const updateStatus = (studentId: string, status: "PRESENT" | "ABSENT" | "LEAVE") => {
    setRecords((prev) => prev.map((r) => r.studentId === studentId ? { ...r, status } : r));
  };

  const setAllPresent = () => {
    setRecords((prev) => prev.map((r) => ({ ...r, status: "PRESENT" as const })));
  };
  const setAllAbsent = () => {
    setRecords((prev) => prev.map((r) => ({ ...r, status: "ABSENT" as const })));
  };

  // Save
  const handleSave = async () => {
    if (isHoliday) {
      toast({ title: t("attendance.holidayNoEntry"), variant: "destructive" });
      return;
    }
    const unmarked = records.filter((r) => !r.status);
    if (unmarked.length > 0) {
      toast({
        title: t("attendance.markAllStudents"),
        description: `${unmarked.length} ${t("attendance.studentsPending")}`,
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const payload = records.map((r) => ({
        studentId: r.studentId,
        date: selectedDate,
        status: r.status,
        markedBy: user.id,
        classId: selectedClassId,
      }));
      const res = await queuedFetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: payload }),
      }, { invalidatePatterns: ["/api/attendance", "/api/classes"], madrasaId });
      if (res.ok) {
        const data = await res.json();
        toast({ title: t("attendance.attendanceSaved"), description: `${data.count || records.length} ${t("attendance.studentsAttendanceSaved")}` });
        setAttendanceSaved(true);
      } else {
        const data = await res.json();
        toast({ title: data.error || t("attendance.attendanceSaveError"), variant: "destructive" });
      }
    } catch {
      toast({ title: t("attendance.attendanceSaveProblem"), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Summary
  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;
  const leaveCount = records.filter((r) => r.status === "LEAVE").length;
  const unmarkedCount = records.filter((r) => !r.status).length;
  const totalCount = records.length;

  // Show loading skeleton while session is loading
  if (sessionStatus === "loading" || (!madrasaId && initialLoad)) {
    return (
      <div className="space-y-6" dir={dir}>
        <div className="flex gap-4"><Skeleton className="h-10 w-40 rounded-xl" /><Skeleton className="h-10 w-40 rounded-xl" /></div>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  // Show message only when session is loaded but madrasaId is missing
  if (!madrasaId) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]" dir={dir}>
        <p className="text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("attendance.madrasaInfoNotAvailable")}</p>
      </div>
    );
  }

  if (initialLoad) {
    return (
      <div className="space-y-6" dir={dir}>
        <div className="flex gap-4"><Skeleton className="h-10 w-40 rounded-xl" /><Skeleton className="h-10 w-40 rounded-xl" /></div>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4" dir={dir}>
      {/* ── Header ── */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 shadow-sm shadow-primary/10">
          <ClipboardCheck className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight" style={isUrdu ? urdu : undefined}>{t("attendance.title")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>{t("attendance.subtitle")}</p>
        </div>
      </div>

      {/* ── Date + Class + Quick Actions ── */}
      <Card className="border-0 shadow-md shadow-black/[0.04] dark:shadow-black/20 bg-card rounded-2xl overflow-hidden">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1.5 min-w-0 sm:min-w-[180px]">
              <Label style={isUrdu ? urdu : undefined} className="text-xs font-semibold text-foreground/80 flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-primary" />{t("attendance.date")}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  dir="ltr"
                  disabled={isHoliday}
                  className="rounded-xl h-10 bg-gray-50/50 dark:bg-gray-800/50"
                />
                <span className="text-xs text-muted-foreground whitespace-nowrap" style={isUrdu ? urdu : undefined}>
                  {formatDate(selectedDate, t, locale)}
                </span>
              </div>
            </div>
            <div className="space-y-1.5 min-w-0 sm:min-w-[180px]">
              <Label style={isUrdu ? urdu : undefined} className="text-xs font-semibold text-foreground/80">{t("attendance.class")}</Label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger className="h-10 rounded-xl" style={isUrdu ? urdu : undefined}>
                  <SelectValue placeholder={t("attendance.pleaseSelectClass")} />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      <span style={isUrdu ? urdu : undefined}>{cls.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Quick Actions */}
          {!isHoliday && records.length > 0 && (
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                className="h-9 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm shadow-emerald-200 dark:shadow-emerald-900/30"
                style={isUrdu ? urdu : undefined}
                onClick={setAllPresent}
              >
                <UserCheck className="h-3.5 w-3.5" />{t("attendance.allPresent")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-9 text-xs gap-1.5 text-red-600 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-900/20 rounded-xl"
                style={isUrdu ? urdu : undefined}
                onClick={setAllAbsent}
              >
                <UserX className="h-3.5 w-3.5" />{t("attendance.allAbsent")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Summary Stats Row ── */}
      {selectedClassId && !loading && records.length > 0 && !isHoliday && !attendanceSaved && (
        <div className="flex items-center gap-2 flex-wrap px-1">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800">
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>{presentCount} {t("attendance.presentCount")}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800">
            <X className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
            <span className="text-xs font-bold text-red-600 dark:text-red-400" style={isUrdu ? urdu : undefined}>{absentCount} {t("attendance.absentCount")}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800">
            <AlertCircle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400" style={isUrdu ? urdu : undefined}>{leaveCount} {t("attendance.leaveCount")}</span>
          </div>
          {unmarkedCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
              <Minus className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500" />
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400" style={isUrdu ? urdu : undefined}>{unmarkedCount} {t("attendance.unmarkedCount")}</span>
            </div>
          )}
          <span className="text-[11px] text-muted-foreground mr-auto" style={isUrdu ? urdu : undefined}>{t("attendance.total")}: {totalCount}</span>
        </div>
      )}

      {/* ── Holiday Banner ── */}
      {isHoliday && (
        <Card className="border-0 shadow-md shadow-amber-500/10 dark:shadow-amber-500/5 bg-gradient-to-l from-amber-50 to-amber-100/50 dark:from-amber-950/40 dark:to-amber-900/20 rounded-2xl overflow-hidden">
          <CardContent className="p-4 flex items-center gap-3">
            <PartyPopper className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <span className="font-bold text-amber-900 dark:text-amber-200 text-sm" style={isUrdu ? urdu : undefined}>{holidayTitle}</span>
              <p className="text-xs text-amber-700/80 dark:text-amber-400/80" style={isUrdu ? urdu : undefined}>{t("attendance.todayHoliday")}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── No Class Selected ── */}
      {!selectedClassId && !initialLoad && (
        <Card className="border-0 shadow-md shadow-black/[0.04] dark:shadow-black/20 rounded-2xl overflow-hidden">
          <CardContent className="p-10 text-center" style={isUrdu ? urdu : undefined}>
            <p className="text-muted-foreground text-sm">{t("attendance.pleaseSelectClass")}</p>
          </CardContent>
        </Card>
      )}

      {selectedClassId && loading && (
        <div className="space-y-3" dir={dir}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {/* ── No Students ── */}
      {selectedClassId && !loading && records.length === 0 && (
        <Card className="border-0 shadow-md shadow-black/[0.04] dark:shadow-black/20 rounded-2xl overflow-hidden">
          <CardContent className="p-10 text-center" style={isUrdu ? urdu : undefined}>
            <p className="text-muted-foreground text-sm">{t("attendance.noStudentsInClass")}</p>
          </CardContent>
        </Card>
      )}

      {/* ── Attendance Complete Message ── */}
      {selectedClassId && !loading && records.length > 0 && !isHoliday && attendanceSaved && (
        <Card className="border-0 shadow-md shadow-emerald-500/10 bg-gradient-to-br from-emerald-50 to-green-50/80 dark:from-emerald-950/40 dark:to-emerald-900/20 rounded-2xl overflow-hidden">
          <CardContent className="p-8 flex flex-col items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
              <Check className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300" style={isUrdu ? urdu : undefined}>{t("attendance.attendanceComplete")}</p>
            <Button
              variant="outline"
              className="gap-2 rounded-xl px-6 h-10 text-sm font-semibold border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
              style={isUrdu ? urdu : undefined}
              onClick={() => setAttendanceSaved(false)}
            >
              {t("diary.editEntry")}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Student List with Inline Status Buttons ── */}
      {selectedClassId && !loading && records.length > 0 && !isHoliday && !attendanceSaved && (
        <>
          {/* Compact Summary Bar */}
          <div className="flex items-center gap-3 px-1" style={isUrdu ? urdu : undefined}>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{presentCount}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-900/20">
              <X className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
              <span className="text-xs font-bold text-red-600 dark:text-red-400">{absentCount}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/20">
              <AlertCircle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">{leaveCount}</span>
            </div>
            <span className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("attendance.total")}: {totalCount}</span>
          </div>

          {/* Student Rows */}
          <div className="space-y-2">
            {records.map((rec, idx) => {
              const hasStatus = !!rec.status;
              return (
                <div
                  key={rec.studentId}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-200 ${
                    rec.status === "PRESENT"
                      ? "bg-emerald-50/60 border-emerald-200/60 dark:bg-emerald-950/20 dark:border-emerald-800/40"
                      : rec.status === "ABSENT"
                      ? "bg-red-50/60 border-red-200/60 dark:bg-red-950/20 dark:border-red-800/40"
                      : rec.status === "LEAVE"
                      ? "bg-amber-50/60 border-amber-200/60 dark:bg-amber-950/20 dark:border-amber-800/40"
                      : "bg-card border-gray-100 dark:border-gray-800"
                  }`}
                >
                  {/* Serial Number */}
                  <span className="text-[11px] text-muted-foreground w-5 text-center shrink-0" dir="ltr">
                    {idx + 1}
                  </span>

                  {/* Student Name */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate" style={isUrdu ? urdu : undefined}>{rec.studentName}</p>
                    {rec.fatherName && (
                      <p className="text-[10px] text-muted-foreground truncate" style={isUrdu ? urdu : undefined}>{isUrdu ? "و/" : "S/O"} {rec.fatherName}</p>
                    )}
                  </div>

                  {/* Status Buttons — large, touch-friendly */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Present */}
                    <button
                      type="button"
                      onClick={() => updateStatus(rec.studentId, "PRESENT")}
                      className={`flex items-center justify-center h-10 w-10 rounded-xl border-2 transition-all duration-200 ${
                        rec.status === "PRESENT"
                          ? "bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-emerald-900/40 scale-105"
                          : "bg-card border-gray-200 text-gray-400 hover:border-emerald-300 hover:text-emerald-500 hover:bg-emerald-50 dark:border-gray-700 dark:text-gray-500 dark:hover:border-emerald-600 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20"
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </button>

                    {/* Absent */}
                    <button
                      type="button"
                      onClick={() => updateStatus(rec.studentId, "ABSENT")}
                      className={`flex items-center justify-center h-10 w-10 rounded-xl border-2 transition-all duration-200 ${
                        rec.status === "ABSENT"
                          ? "bg-red-500 border-red-500 text-white shadow-md shadow-red-200 dark:shadow-red-900/40 scale-105"
                          : "bg-card border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-500 hover:bg-red-50 dark:border-gray-700 dark:text-gray-500 dark:hover:border-red-600 dark:hover:text-red-400 dark:hover:bg-red-900/20"
                      }`}
                    >
                      <X className="h-4 w-4" />
                    </button>

                    {/* Leave */}
                    <button
                      type="button"
                      onClick={() => updateStatus(rec.studentId, "LEAVE")}
                      className={`flex items-center justify-center h-10 min-w-[42px] px-2 rounded-xl border-2 transition-all duration-200 ${
                        rec.status === "LEAVE"
                          ? "bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-200 dark:shadow-amber-900/40 scale-105"
                          : "bg-card border-gray-200 text-gray-400 hover:border-amber-300 hover:text-amber-500 hover:bg-amber-50 dark:border-gray-700 dark:text-gray-500 dark:hover:border-amber-600 dark:hover:text-amber-400 dark:hover:bg-amber-900/20"
                      }`}
                      style={isUrdu ? urdu : undefined}
                    >
                      <span className="text-xs font-bold">{t("attendance.leave")}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Export Attendance */}
          <div className="flex justify-end">
            <button
              className="export-btn"
              onClick={() => window.open(`/api/export?madrasaId=${madrasaId}&type=attendance&classId=${selectedClassId}&date=${selectedDate}`, '_blank')}
            >
              <Download className="h-3 w-3" />
              {isUrdu ? "حاضری ایکسپورٹ" : "Export Attendance"}
            </button>
          </div>

          {/* ── Save Button ── */}
          <div className="sticky bottom-4 z-10 flex justify-center">
            <Button
              className="gap-2.5 bg-gradient-to-l from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 text-primary-foreground rounded-2xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 h-13 px-8 text-base font-semibold transition-all duration-300"
              style={isUrdu ? urdu : undefined}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
              {saving ? t("attendance.saving") : t("attendance.saveAttendance")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
