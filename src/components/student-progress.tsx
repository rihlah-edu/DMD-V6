"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "@/lib/i18n";
import { cachedFetch } from "@/lib/data-cache";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Flame, TrendingUp, Award, BookOpen } from "lucide-react";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Data types from API ─────────────────────────────────────
interface ManzilEntryData {
  id: string;
  parahId: number;
  isHalf: boolean;
  errors: number;
  quality: string | null; // AALA, BEHTAR, KAMZOR
}

interface DiaryEntryData {
  id: string;
  date: string;
  sabaqAyatFrom: number | null;
  sabaqAyatTo: number | null;
  sabaqQuality: string | null;
  sabqiQuality: string | null;
  manzilEntries: ManzilEntryData[];
}

interface AttendanceEntryData {
  id: string;
  date: string;
  status: string; // PRESENT, ABSENT, LEAVE, HOLIDAY
}

// ─── Parah status type ───────────────────────────────────────
type ParahStatus = "completed" | "inProgress" | "notStarted";

interface ParahInfo {
  id: number; // 1-30
  status: ParahStatus;
}

// ═══════════════════════════════════════════════════════════════
// STUDENT PROGRESS COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function StudentProgress({
  studentId,
  madrasaId,
  classId,
}: {
  studentId: string;
  madrasaId: string;
  classId: string;
}) {
  const { t, dir, isUrdu } = useTranslation();
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryData[]>([]);
  const [attendanceEntries, setAttendanceEntries] = useState<AttendanceEntryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // ── Fetch diary & attendance data ──
  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      setLoading(true);
      setError(false);
      try {
        const [diaryRes, attendanceRes] = await Promise.all([
          cachedFetch<{ entries: DiaryEntryData[] }>(
            `/api/diary?madrasaId=${madrasaId}&classId=${classId}&studentId=${studentId}`,
            { madrasaId }
          ),
          cachedFetch<{ attendance: AttendanceEntryData[] }>(
            `/api/attendance?madrasaId=${madrasaId}&classId=${classId}&studentId=${studentId}`,
            { madrasaId }
          ),
        ]);
        if (cancelled) return;
        setDiaryEntries(diaryRes.data.entries || []);
        setAttendanceEntries(attendanceRes.data.attendance || []);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [studentId, madrasaId, classId]);

  // ── Manzil Progress: compute parah status from diary entries ──
  const manzilProgress = useMemo((): ParahInfo[] => {
    const parahMap = new Map<number, ParahStatus>();

    // Process all manzil entries across all diary records
    for (const entry of diaryEntries) {
      for (const m of entry.manzilEntries) {
        const pid = m.parahId;
        if (pid < 1 || pid > 30) continue;
        const existing = parahMap.get(pid);
        if (m.quality === "AALA" || m.quality === "BEHTAR") {
          // Good quality = completed
          parahMap.set(pid, "completed");
        } else if (m.quality === "KAMZOR") {
          // Weak quality = in progress
          if (existing !== "completed") {
            parahMap.set(pid, "inProgress");
          }
        } else {
          // Has an entry but no quality = in progress
          if (!existing || existing === "notStarted") {
            parahMap.set(pid, "inProgress");
          }
        }
      }
    }

    // Build the 30 parah array
    return Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      status: parahMap.get(i + 1) || "notStarted",
    }));
  }, [diaryEntries]);

  const completedCount = manzilProgress.filter((p) => p.status === "completed").length;
  const inProgressCount = manzilProgress.filter((p) => p.status === "inProgress").length;

  // ── Weekly Sabaq Trend: last 7 days ayah count ──
  const weeklySabaq = useMemo(() => {
    const days: { date: string; label: string; count: number }[] = [];
    const now = new Date();
    const dayNames = isUrdu
      ? ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const label = dayNames[d.getDay()];

      // Find diary entries for this date
      let ayahCount = 0;
      for (const entry of diaryEntries) {
        const entryDate = new Date(entry.date).toISOString().split("T")[0];
        if (entryDate === dateStr) {
          const from = entry.sabaqAyatFrom;
          const to = entry.sabaqAyatTo;
          if (from && to && to >= from) {
            ayahCount += to - from + 1;
          }
        }
      }
      days.push({ date: dateStr, label, count: ayahCount });
    }
    return days;
  }, [diaryEntries, isUrdu]);

  const maxSabaqCount = Math.max(...weeklySabaq.map((d) => d.count), 1);

  // ── Quality Trend: last 7 diary entries quality dots ──
  const qualityTrend = useMemo(() => {
    // Get the 7 most recent diary entries with quality info
    const trends: { quality: string | null; type: "sabaq" | "manzil" }[] = [];
    const sorted = [...diaryEntries]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 7);

    for (const entry of sorted) {
      // Prefer sabaq quality, fall back to first manzil quality
      if (entry.sabaqQuality) {
        trends.push({ quality: entry.sabaqQuality, type: "sabaq" });
      } else if (entry.manzilEntries.length > 0 && entry.manzilEntries[0].quality) {
        trends.push({ quality: entry.manzilEntries[0].quality, type: "manzil" });
      } else {
        trends.push({ quality: null, type: "sabaq" });
      }
    }
    return trends;
  }, [diaryEntries]);

  // ── Attendance Streak: consecutive days present ──
  const attendanceStreak = useMemo(() => {
    if (attendanceEntries.length === 0) return 0;

    // Sort attendance by date descending
    const sorted = [...attendanceEntries]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    let streak = 0;
    for (const entry of sorted) {
      if (entry.status === "PRESENT") {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }, [attendanceEntries]);

  // ── Loading State ──
  if (loading) {
    return (
      <section className="space-y-4">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </section>
    );
  }

  // ── Error / Empty State ──
  if (error || (diaryEntries.length === 0 && attendanceEntries.length === 0)) {
    return (
      <section>
        <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
          <TrendingUp className="h-3.5 w-3.5" />
          {t("students.progress")}
        </h3>
        <div className="rounded-xl bg-muted/30 px-4 py-6 text-center">
          <div className="flex justify-center mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/50">
              <TrendingUp className="h-4 w-4 text-muted-foreground/70" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
            {t("students.noProgressData")}
          </p>
        </div>
      </section>
    );
  }

  // ── Quality dot color helper ──
  const getQualityColor = (quality: string | null) => {
    if (!quality) return "bg-muted-foreground/20";
    if (quality === "AALA") return "bg-emerald-500";
    if (quality === "BEHTAR") return "bg-amber-500";
    if (quality === "KAMZOR") return "bg-red-500";
    return "bg-muted-foreground/20";
  };

  const getQualityRing = (quality: string | null) => {
    if (!quality) return "ring-muted-foreground/10";
    if (quality === "AALA") return "ring-emerald-500/30";
    if (quality === "BEHTER") return "ring-amber-500/30";
    if (quality === "KAMZOR") return "ring-red-500/30";
    return "ring-muted-foreground/10";
  };

  const getParahBg = (status: ParahStatus) => {
    if (status === "completed") return "bg-emerald-500 text-white";
    if (status === "inProgress") return "bg-amber-500 text-amber-900 dark:bg-amber-600 dark:text-amber-100";
    return "bg-muted/60 text-muted-foreground/80";
  };

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════
  return (
    <section>
      <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
        <TrendingUp className="h-3.5 w-3.5" />
        {t("students.progress")}
      </h3>

      <div className="space-y-4">
        {/* ── Manzil Progress Bar ── */}
        <div className="rounded-xl bg-muted/30 p-3">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                {t("students.manzilProgress")}
              </span>
            </div>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
              {completedCount}/30
            </span>
          </div>

          {/* 30 parah squares */}
          <div className="flex flex-wrap gap-1">
            {manzilProgress.map((parah) => (
              <div
                key={parah.id}
                className={`h-7 w-7 flex items-center justify-center rounded text-[10px] font-bold transition-all duration-200 ${getParahBg(parah.status)}`}
                title={`${t("students.parah")} ${parah.id} — ${
                  parah.status === "completed"
                    ? isUrdu ? "مکمل" : "Completed"
                    : parah.status === "inProgress"
                    ? isUrdu ? "جاری" : "In Progress"
                    : isUrdu ? "شروع نہیں" : "Not Started"
                }`}
              >
                {parah.id}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 mt-2.5">
            <div className="flex items-center gap-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "مکمل" : "Done"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "جاری" : "Active"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-muted/60" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "باقی" : "Left"}
              </span>
            </div>
          </div>
        </div>

        {/* ── Bottom grid: Weekly Sabaq + Quality & Streak ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Weekly Sabaq Trend */}
          <div className="rounded-xl bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                {t("students.weeklySabaq")}
              </span>
            </div>

            {/* Mini bar chart */}
            <div className="flex items-end gap-1 h-16">
              {weeklySabaq.map((day) => {
                const barHeight = day.count > 0
                  ? Math.max(8, (day.count / maxSabaqCount) * 100)
                  : 4;
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-0.5">
                    <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                      {day.count > 0 ? day.count : ""}
                    </span>
                    <div
                      className={`w-full rounded-sm transition-all duration-300 ${
                        day.count > 0
                          ? "bg-emerald-400 dark:bg-emerald-600"
                          : "bg-muted/40"
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                    <span className="text-[8px] text-muted-foreground/80 leading-none" style={isUrdu ? urdu : undefined}>
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quality Trend + Attendance Streak */}
          <div className="rounded-xl bg-muted/30 p-3 space-y-3">
            {/* Quality Trend */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="text-xs font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                  {t("students.qualityTrend")}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {qualityTrend.length > 0 ? (
                  qualityTrend.map((qt, idx) => (
                    <div
                      key={idx}
                      className={`h-4 w-4 rounded-full ring-2 ${getQualityColor(qt.quality)} ${getQualityRing(qt.quality)}`}
                      title={qt.quality || (isUrdu ? "کوئی کیفیت نہیں" : "No quality")}
                    />
                  ))
                ) : (
                  <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                    —
                  </span>
                )}
              </div>
              {/* Quality legend */}
              <div className="flex items-center gap-2 mt-1.5">
                <div className="flex items-center gap-0.5">
                  <div className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-[9px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>{t("diary.aala")}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  <div className="h-2 w-2 rounded-full bg-amber-500" />
                  <span className="text-[9px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>{t("diary.behtar")}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  <div className="h-2 w-2 rounded-full bg-red-500" />
                  <span className="text-[9px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>{t("diary.kamzor")}</span>
                </div>
              </div>
            </div>

            <Separator className="bg-border/30" />

            {/* Attendance Streak */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className={`h-4 w-4 ${attendanceStreak >= 7 ? "text-orange-500 dark:text-orange-400" : attendanceStreak >= 3 ? "text-amber-500 dark:text-amber-400" : "text-muted-foreground/70"}`} />
                <span className="text-xs font-semibold text-foreground/80" style={isUrdu ? urdu : undefined}>
                  {t("students.attendanceStreak")}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className={`text-lg font-bold ${attendanceStreak >= 7 ? "text-orange-500 dark:text-orange-400" : attendanceStreak >= 3 ? "text-amber-500 dark:text-amber-400" : "text-muted-foreground/80"}`} dir="ltr">
                  {attendanceStreak}
                </span>
                <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                  {t("students.days")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
