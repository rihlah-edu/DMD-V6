"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "@/lib/i18n";
import { useSession } from "next-auth/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
} from "lucide-react";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── API Response types ──────────────────────────────────────
interface CurrentSabaq {
  surahId: number;
  surahNameUrdu: string;
  surahNameArabic: string;
  ayatFrom: number;
  ayatTo: number;
  totalAyatInSurah: number;
  paraId: number;
  paraName: string;
  paraProgress: number;
  ayatReachedInPara: number;
  totalAyatInPara: number;
}

interface ParaInfo {
  id: number;
  name: string;
  status: "completed" | "inProgress" | "notStarted";
  quality: string | null;
}

interface ProgressData {
  studentId: string;
  studentName: string;
  currentSabaq: CurrentSabaq | null;
  paraProgress: ParaInfo[];
  completedParas: number;
  inProgressParas: number;
  overallPercent: number;
}

// ═══════════════════════════════════════════════════════════════
// HIFZ PROGRESS CARD — For Parent Dashboard & Student Profile
// Shows current para progress bar + click to open detail
// ═══════════════════════════════════════════════════════════════
export function HifzProgressCard({
  studentId,
  compact = false,
}: {
  studentId: string;
  compact?: boolean; // compact mode for student profile dialog
}) {
  const { t, dir, isUrdu } = useTranslation();
  const [data, setData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    const fetchProgress = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/students/${studentId}/progress`);
        if (res.ok) {
          const json = await res.json();
          if (!cancelled) setData(json);
        }
      } catch {
        // silent
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchProgress();
    return () => { cancelled = true; };
  }, [studentId]);

  if (loading) {
    return (
      <div className="rounded-xl bg-gradient-to-br from-emerald-50/80 to-emerald-100/40 dark:from-emerald-900/20 dark:to-emerald-800/10 p-4 border border-emerald-200/40 dark:border-emerald-700/20">
        <Skeleton className="h-4 w-24 mb-3 rounded" />
        <Skeleton className="h-3 w-full mb-2 rounded-full" />
        <Skeleton className="h-3 w-16 rounded" />
      </div>
    );
  }

  if (!data || !data.currentSabaq) {
    return (
      <div
        className="rounded-xl bg-gradient-to-br from-muted/40 to-muted/20 p-4 border border-border/30 cursor-default"
        dir={dir}
      >
        <div className="flex items-center gap-2 mb-2">
          <BookOpen className="h-4 w-4 text-muted-foreground/70" />
          <span className="text-sm font-semibold text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
            {t("progress.hifzProgress")}
          </span>
        </div>
        <p className="text-xs text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
          {t("progress.noSabaqYet")}
        </p>
      </div>
    );
  }

  const { currentSabaq, completedParas, overallPercent } = data;

  // Progress bar color based on percentage
  const getProgressColor = (pct: number) => {
    if (pct >= 75) return "bg-emerald-500";
    if (pct >= 50) return "bg-amber-500";
    if (pct >= 25) return "bg-orange-500";
    return "bg-red-500";
  };

  const getProgressTrack = (pct: number) => {
    if (pct >= 75) return "bg-emerald-100 dark:bg-emerald-900/30";
    if (pct >= 50) return "bg-amber-100 dark:bg-amber-900/30";
    return "bg-orange-100 dark:bg-orange-900/30";
  };

  return (
    <>
      <div
        className={`rounded-xl bg-gradient-to-br from-emerald-50/80 to-emerald-100/40 dark:from-emerald-900/20 dark:to-emerald-800/10 border border-emerald-200/40 dark:border-emerald-700/20 cursor-pointer hover:shadow-md hover:border-emerald-300/60 dark:hover:border-emerald-600/40 transition-all duration-200 ${compact ? "p-3" : "p-4"}`}
        dir={dir}
        onClick={() => setDetailOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") setDetailOpen(true); }}
        aria-label={t("progress.viewDetails")}
      >
        {/* Header: Para name */}
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-800/40">
              <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 block leading-tight" style={isUrdu ? urdu : undefined}>
                {currentSabaq.paraName}
              </span>
              <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                {currentSabaq.surahNameUrdu} {isUrdu ? "آیت" : "Ayat"} {currentSabaq.ayatFrom}-{currentSabaq.ayatTo}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge
              className="text-[9px] px-1.5 py-0 h-5 rounded-md bg-emerald-100 text-emerald-700 border-emerald-200/60 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700/30 font-bold"
              dir="ltr"
            >
              {completedParas}/30
            </Badge>
            <Maximize2 className="h-3.5 w-3.5 text-muted-foreground/80" />
          </div>
        </div>

        {/* Progress Bar: Within current para */}
        <div className="space-y-1.5">
          <div className={`h-2.5 rounded-full overflow-hidden ${getProgressTrack(currentSabaq.paraProgress)}`}>
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${getProgressColor(currentSabaq.paraProgress)}`}
              style={{ width: `${currentSabaq.paraProgress}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
              {t("progress.paraProgress")}
            </span>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
              {currentSabaq.paraProgress}%
            </span>
          </div>
        </div>
      </div>

      {/* ── Detail Dialog ── */}
      <HifzProgressDetail
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        studentId={studentId}
        data={data}
      />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
// HIFZ PROGRESS DETAIL — Full Quran 30-para progress view
// ═══════════════════════════════════════════════════════════════
export function HifzProgressDetail({
  open,
  onClose,
  studentId,
  data,
}: {
  open: boolean;
  onClose: () => void;
  studentId: string;
  data: ProgressData;
}) {
  const { t, dir, isUrdu } = useTranslation();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const { currentSabaq, paraProgress, completedParas, inProgressParas, overallPercent } = data;

  // Progress bar color helper
  const getParaBg = (status: ParaInfo["status"]) => {
    if (status === "completed") return "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30";
    if (status === "inProgress") return "bg-amber-500 text-amber-900 dark:bg-amber-600 dark:text-amber-100 shadow-sm shadow-amber-400/20 dark:shadow-amber-500/15";
    return "bg-muted/50 text-muted-foreground/70";
  };

  const getParaHover = (status: ParaInfo["status"]) => {
    if (status === "completed") return "hover:bg-emerald-600 hover:scale-110";
    if (status === "inProgress") return "hover:bg-amber-500 hover:scale-110";
    return "hover:bg-muted/70 hover:scale-110";
  };

  // Overall progress bar color
  const getOverallColor = (pct: number) => {
    if (pct >= 70) return "from-emerald-500 to-emerald-600";
    if (pct >= 40) return "from-amber-400 to-amber-500";
    return "from-orange-400 to-orange-500";
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl p-0" dir={dir}>
        <DialogHeader className="sr-only">
          <DialogTitle>{t("progress.hifzProgress")}</DialogTitle>
          <DialogDescription>{t("progress.detailDescription")}</DialogDescription>
        </DialogHeader>

        {/* Gradient Header */}
        <div className="bg-gradient-to-bl from-emerald-600 to-emerald-500 dark:from-emerald-700 dark:to-emerald-600 text-white px-5 pt-5 pb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold" style={isUrdu ? urdu : undefined}>
                {t("progress.hifzProgress")}
              </h2>
              <p className="text-xs text-emerald-100 dark:text-emerald-200" style={isUrdu ? urdu : undefined}>
                {data.studentName}
              </p>
            </div>
          </div>

          {/* Overall Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-emerald-100 dark:text-emerald-200" style={isUrdu ? urdu : undefined}>
                {t("progress.overallQuranProgress")}
              </span>
              <span className="text-sm font-bold" dir="ltr">
                {completedParas}/30 ({overallPercent}%)
              </span>
            </div>
            <div className="h-3 rounded-full bg-white/20 overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-l ${getOverallColor(overallPercent)} transition-all duration-700 ease-out`}
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 px-4 sm:px-5 py-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              <span className="text-[10px] text-muted-foreground/70 font-medium" style={isUrdu ? urdu : undefined}>
                {t("progress.completed")}
              </span>
            </div>
            <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
              {completedParas}
            </span>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
              <span className="text-[10px] text-muted-foreground/70 font-medium" style={isUrdu ? urdu : undefined}>
                {t("progress.inProgress")}
              </span>
            </div>
            <span className="text-xl font-bold text-amber-500 dark:text-amber-400" dir="ltr">
              {inProgressParas}
            </span>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <div className="h-2.5 w-2.5 rounded-sm bg-muted/60" />
              <span className="text-[10px] text-muted-foreground/70 font-medium" style={isUrdu ? urdu : undefined}>
                {t("progress.remaining")}
              </span>
            </div>
            <span className="text-xl font-bold text-muted-foreground/80" dir="ltr">
              {30 - completedParas - inProgressParas}
            </span>
          </div>
        </div>

        <Separator className="mx-5 bg-border/40" />

        {/* Current Sabaq Info */}
        {currentSabaq && (
          <>
            <div className="px-5 py-3">
              <div className="rounded-xl bg-emerald-50/60 dark:bg-emerald-900/10 border border-emerald-200/30 dark:border-emerald-700/20 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                    {t("progress.currentSabaq")}
                  </span>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold" style={isUrdu ? urdu : undefined}>
                    {currentSabaq.paraName} — {currentSabaq.surahNameUrdu}
                  </span>
                  <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200/60 dark:bg-emerald-900/30 dark:text-emerald-400" dir="ltr">
                    {currentSabaq.ayatFrom}-{currentSabaq.ayatTo}
                  </Badge>
                </div>
                {/* Para progress bar */}
                <div className="h-2 rounded-full bg-emerald-100 dark:bg-emerald-900/30 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${currentSabaq.paraProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                    {t("progress.paraProgress")}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                    {currentSabaq.paraProgress}%
                  </span>
                </div>
              </div>
            </div>

            <Separator className="mx-5 bg-border/40" />
          </>
        )}

        {/* 30 Para Grid */}
        <div className="px-4 sm:px-5 py-4">
          <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3" style={isUrdu ? urdu : undefined}>
            {t("progress.allParas")}
          </h3>
          <div className="grid grid-cols-6 sm:grid-cols-6 gap-1 sm:gap-1.5">
            {paraProgress.map((para) => (
              <div
                key={para.id}
                className={`aspect-square flex flex-col items-center justify-center rounded-lg text-[11px] font-bold transition-all duration-200 cursor-default ${getParaBg(para.status)} ${getParaHover(para.status)}`}
                title={`${para.name} — ${
                  para.status === "completed"
                    ? isUrdu ? "مکمل" : "Completed"
                    : para.status === "inProgress"
                    ? isUrdu ? "جاری" : "In Progress"
                    : isUrdu ? "شروع نہیں" : "Not Started"
                }`}
              >
                <span dir="ltr">{para.id}</span>
                {para.status !== "notStarted" && (
                  <span className="text-[7px] font-medium leading-none mt-0.5 opacity-70" style={isUrdu ? urdu : undefined}>
                    {para.status === "completed" ? (isUrdu ? "مکمل" : "Done") : isUrdu ? "جاری" : "WIP"}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-4 mt-4">
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded-sm bg-emerald-500" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {t("progress.completed")} ({completedParas})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded-sm bg-amber-400" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {t("progress.inProgress")} ({inProgressParas})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded-sm bg-muted/50" />
              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                {t("progress.remaining")} ({30 - completedParas - inProgressParas})
              </span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default HifzProgressCard;
