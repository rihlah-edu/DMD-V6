"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  CalendarDays,
  Plus,
  Trash2,
  Loader2,
  CalendarClock,
  CalendarCheck,
  CalendarOff,
  Sun,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cachedFetch, queuedFetch } from "@/lib/data-cache";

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
  madrasaIsPremium?: boolean;
}

// ─── Data types ──────────────────────────────────────────────
interface HolidayInfo {
  id: string;
  title: string;
  fromDate: string;
  toDate: string;
  madrasaId: string;
}

interface MadrasaSettings {
  id: string;
  name: string;
  weeklyHoliday: string;
  fontName: string;
  fontSize: string;
  autoBackup: string;
  isPremium: boolean;
}

// ─── Urdu date formatter ─────────────────────────────────────
function formatUrduDate(dateStr: string) {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("ur-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatUrduDateShort(dateStr: string) {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("ur-PK", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

// ─── Weekly holiday Urdu map ─────────────────────────────────
const weeklyHolidayMap: Record<string, string> = {
  FRIDAY: "جمعہ",
  SATURDAY: "ہفتہ",
  SUNDAY: "اتوار",
};

const weeklyHolidayValueMap: Record<string, string> = {
  جمعہ: "FRIDAY",
  ہفتہ: "SATURDAY",
  اتوار: "SUNDAY",
};

// ─── Calculate holiday days count ────────────────────────────
function getDaysCount(fromDate: string, toDate: string): number {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  const diff = Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(diff, 1);
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function HolidaysSkeleton({ dir }: { dir: "rtl" | "ltr" }) {
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// HOLIDAYS MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function HolidaysManagement() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const role = user?.role || "";

  // ── State ──
  const [holidays, setHolidays] = useState<HolidayInfo[]>([]);
  const [settings, setSettings] = useState<MadrasaSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [weeklyHoliday, setWeeklyHoliday] = useState("FRIDAY");
  const [savingWeekly, setSavingWeekly] = useState(false);

  // ── Calendar state (must be before early return) ──
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [calYear, setCalYear] = useState(todayDate.getFullYear());

  // ── New holiday dialog ──
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newFromDate, setNewFromDate] = useState("");
  const [newToDate, setNewToDate] = useState("");
  const [newLoading, setNewLoading] = useState(false);

  // ── Delete confirmation ──
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteHolidayId, setDeleteHolidayId] = useState("");
  const [deleteHolidayTitle, setDeleteHolidayTitle] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ── Fetch holidays & settings ──
  const fetchData = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const [{ data: holidaysData }, { data: settingsData }] = await Promise.all([
        cachedFetch<{ holidays: HolidayInfo[] }>(`/api/holidays?madrasaId=${madrasaId}`, { madrasaId }),
        cachedFetch<{ settings: MadrasaSettings }>(`/api/settings?madrasaId=${madrasaId}`, { madrasaId }),
      ]);

      if (holidaysData) {
        setHolidays(holidaysData.holidays || []);
      }

      if (settingsData) {
        const s = settingsData.settings;
        setSettings(s);
        setWeeklyHoliday(s.weeklyHoliday || "FRIDAY");
      }
    } catch {
      toast({
        title: t("holidays.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Save weekly holiday ──
  const handleWeeklyHolidayChange = async (value: string) => {
    const urduValue = weeklyHolidayMap[value] || value;
    setWeeklyHoliday(value);
    setSavingWeekly(true);
    try {
      const res = await queuedFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ madrasaId, weeklyHoliday: value }),
      }, { invalidatePatterns: ["/api/holidays"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("settings.weeklyHolidaySaved") });
    } catch (err: any) {
      toast({
        title: err.message || t("holidays.weeklyHolidaySaveError"),
        variant: "destructive",
      });
    } finally {
      setSavingWeekly(false);
    }
  };

  // ── Create new holiday ──
  const handleCreate = async () => {
    if (!newTitle.trim()) {
      toast({ title: t("holidays.enterTitle"), variant: "destructive" });
      return;
    }
    if (!newFromDate) {
      toast({ title: t("holidays.selectFromDate"), variant: "destructive" });
      return;
    }
    if (!newToDate) {
      toast({ title: t("holidays.selectToDate"), variant: "destructive" });
      return;
    }
    if (new Date(newToDate) < new Date(newFromDate)) {
      toast({
        title: t("holidays.invalidDateRange"),
        variant: "destructive",
      });
      return;
    }
    setNewLoading(true);
    try {
      const res = await queuedFetch("/api/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaId,
          title: newTitle.trim(),
          fromDate: newFromDate,
          toDate: newToDate,
        }),
      }, { invalidatePatterns: ["/api/holidays"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: data.error || t("holidays.holidayAddError"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("holidays.holidayAdded") });
      setShowNewDialog(false);
      setNewTitle("");
      setNewFromDate("");
      setNewToDate("");
      fetchData();
    } catch {
      toast({
        title: t("holidays.holidayAddError"),
        variant: "destructive",
      });
    } finally {
      setNewLoading(false);
    }
  };

  // ── Delete holiday ──
  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch(`/api/holidays`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ holidayId: deleteHolidayId, madrasaId }),
      }, { invalidatePatterns: ["/api/holidays"], madrasaId });
      // If DELETE not supported, try via a direct approach
      if (!res.ok && res.status === 405) {
        // Try alternative approach - no dedicated delete endpoint
        toast({
          title: t("holidays.deleteNotAvailable"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("holidays.holidayDeleted") });
      setShowDeleteDialog(false);
      fetchData();
    } catch (err: any) {
      toast({
        title: err.message || t("holidays.holidayDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (holiday: HolidayInfo) => {
    setDeleteHolidayId(holiday.id);
    setDeleteHolidayTitle(holiday.title);
    setShowDeleteDialog(true);
  };

  // ── Check if holiday is active (current date falls within range) ──
  const isHolidayActive = (holiday: HolidayInfo) => {
    const now = new Date();
    const from = new Date(holiday.fromDate);
    const to = new Date(holiday.toDate);
    return now >= from && now <= to;
  };

  // ── Check if holiday is upcoming ──
  const isHolidayUpcoming = (holiday: HolidayInfo) => {
    const now = new Date();
    const from = new Date(holiday.fromDate);
    return now < from;
  };

  // ── Loading ──
  if (loading) return <HolidaysSkeleton dir={dir} />;

  // ── Computed stats ──
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalHolidays = holidays.length;
  const activeHolidays = holidays.filter((h) => {
    const from = new Date(h.fromDate);
    const to = new Date(h.toDate);
    return today >= from && today <= to;
  }).length;

  const upcomingHoliday = holidays
    .filter((h) => new Date(h.fromDate) > today)
    .sort((a, b) => new Date(a.fromDate).getTime() - new Date(b.fromDate).getTime())[0];

  // Build a set of holiday dates for the current calendar month
  const holidayDateSet = new Set<string>();
  const activeDateSet = new Set<string>();
  holidays.forEach((h) => {
    const from = new Date(h.fromDate);
    const to = new Date(h.toDate);
    const current = new Date(from);
    while (current <= to) {
      const key = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}`;
      holidayDateSet.add(key);
      if (current >= today || (current.getTime() === today.getTime())) {
        activeDateSet.add(key);
      }
      current.setDate(current.getDate() + 1);
    }
  });

  // Calendar helpers
  const monthNames = isUrdu
    ? ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"]
    : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const dayLabels = isUrdu
    ? ["ش", "ات", "پ", "م", "ب", "ج", "ہ"]
    : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const calPrevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); }
    else setCalMonth(calMonth - 1);
  };
  const calNextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
    else setCalMonth(calMonth + 1);
  };

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
            <CalendarOff className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {t("holidays.title")}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {t("holidays.subtitle")}
            </p>
          </div>
        </div>
        {(role === "NAZIM" || role === "ADMIN") && (
          <Button
            className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30"
            onClick={() => {
              setNewTitle("");
              setNewFromDate("");
              setNewToDate("");
              setShowNewDialog(true);
            }}
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {t("holidays.newHoliday")}
          </Button>
        )}
      </div>

      {/* ── Quick Stats Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Holidays */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-50/30 dark:from-emerald-900/20 dark:to-emerald-900/5 border border-emerald-100/50 dark:border-emerald-800/20">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 shrink-0">
            <CalendarDays className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate" style={isUrdu ? urdu : undefined}>
              {t("holidays.totalHolidays")}
            </p>
            <p className="text-xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {totalHolidays}
            </p>
          </div>
        </div>

        {/* Active Holidays */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50/30 dark:from-teal-900/20 dark:to-teal-900/5 border border-teal-100/50 dark:border-teal-800/20">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 shrink-0">
            <CalendarCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate" style={isUrdu ? urdu : undefined}>
              {t("holidays.activeHolidays")}
            </p>
            <p className="text-xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
              {activeHolidays}
            </p>
          </div>
        </div>

        {/* Upcoming Holiday */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-50/30 dark:from-amber-900/20 dark:to-amber-900/5 border border-amber-100/50 dark:border-amber-800/20">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 shrink-0">
            <CalendarClock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate" style={isUrdu ? urdu : undefined}>
              {t("holidays.upcomingHoliday")}
            </p>
            {upcomingHoliday ? (
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate" style={isUrdu ? urdu : undefined}>
                  {upcomingHoliday.title}
                </p>
                <p className="text-[11px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                  {isUrdu ? formatUrduDateShort(upcomingHoliday.fromDate) : new Date(upcomingHoliday.fromDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                {t("holidays.noUpcoming")}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Weekly Holiday Setting ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <CalendarClock className="h-4 w-4 text-primary" />
            </div>
            {t("settings.weeklyHoliday")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("holidays.weeklyHolidayLabel")}
            </p>
            <Select
              value={weeklyHoliday}
              onValueChange={handleWeeklyHolidayChange}
              disabled={savingWeekly || (role !== "NAZIM" && role !== "ADMIN")}
            >
              <SelectTrigger className="w-40 rounded-xl" style={isUrdu ? urdu : undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="FRIDAY">{t("settings.friday")}</SelectItem>
                <SelectItem value="SATURDAY">{t("settings.saturday")}</SelectItem>
                <SelectItem value="SUNDAY">{t("settings.sunday")}</SelectItem>
              </SelectContent>
            </Select>
            {savingWeekly && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Calendar Mini-View ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <CalendarDays className="h-4 w-4 text-primary" />
            </div>
            {t("holidays.calendarView")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-w-[300px] mx-auto">
            {/* Month navigation */}
            <div className={`flex items-center justify-between mb-3 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}>
              <button
                onClick={calPrevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted/60 transition-colors"
                aria-label="Previous month"
              >
                {isUrdu ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
              <span
                className="text-sm font-semibold text-foreground"
                style={isUrdu ? urdu : undefined}
              >
                {monthNames[calMonth]} {calYear}
              </span>
              <button
                onClick={calNextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted/60 transition-colors"
                aria-label="Next month"
              >
                {isUrdu ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>

            {/* Day labels */}
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {dayLabels.map((label, i) => (
                <div
                  key={i}
                  className="flex items-center justify-center h-6 text-[10px] font-medium text-muted-foreground/80"
                  style={isUrdu ? urdu : undefined}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {/* Empty cells before first day */}
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`empty-${i}`} className="h-7" />
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateKey = `${calYear}-${calMonth}-${day}`;
                const isHoliday = holidayDateSet.has(dateKey);
                const isActive = activeDateSet.has(dateKey);
                const isToday =
                  calYear === today.getFullYear() &&
                  calMonth === today.getMonth() &&
                  day === today.getDate();

                return (
                  <div
                    key={day}
                    className={`flex items-center justify-center h-7 rounded-md text-[11px] relative transition-colors ${
                      isToday
                        ? "bg-emerald-500 text-white font-bold"
                        : isHoliday
                          ? isActive
                            ? "bg-emerald-100 text-emerald-700 font-medium dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-muted/40 text-muted-foreground/80 dark:bg-muted/20"
                          : "text-foreground/70 hover:bg-muted/40"
                    }`}
                  >
                    {day}
                    {isHoliday && !isToday && (
                      <span
                        className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full ${
                          isActive
                            ? "bg-emerald-500 dark:bg-emerald-400"
                            : "bg-muted-foreground/30"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className={`flex items-center gap-3 mt-3 pt-2 border-t border-border/30 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}>
              <div className={`flex items-center gap-1 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                  {t("holidays.active")}
                </span>
              </div>
              <div className={`flex items-center gap-1 ${isUrdu ? "flex-row-reverse" : "flex-row"}`}>
                <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                <span className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
                  {t("holidays.days")}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Custom Holidays List ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <CalendarDays className="h-4 w-4 text-primary" />
            </div>
            {t("holidays.customHolidays")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {holidays.length === 0 ? (
            <div className="py-12 text-center" style={isUrdu ? urdu : undefined}>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
                <Sun className="h-7 w-7 text-muted-foreground/70" />
              </div>
              <p className="text-muted-foreground font-medium">{t("holidays.noHolidays")}</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                {t("holidays.addHolidayHint")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {holidays.map((holiday) => {
                const active = isHolidayActive(holiday);
                const upcoming = isHolidayUpcoming(holiday);
                const days = getDaysCount(holiday.fromDate, holiday.toDate);

                return (
                  <div
                    key={holiday.id}
                    className={`flex items-center justify-between p-4 rounded-xl transition-all ${
                      active
                        ? "bg-emerald-50 border border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700"
                        : upcoming
                          ? "bg-amber-50 border border-amber-200 dark:bg-amber-900/20 dark:border-amber-700"
                          : "bg-muted/30 border border-transparent"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4
                          className="font-bold text-sm truncate"
                          style={isUrdu ? urdu : undefined}
                        >
                          {holiday.title}
                        </h4>
                        {active && (
                          <Badge
                            className="rounded-lg text-xs bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
                            style={isUrdu ? urdu : undefined}
                          >
                            {t("holidays.active")}
                          </Badge>
                        )}
                        {upcoming && (
                          <Badge
                            className="rounded-lg text-xs bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700"
                            style={isUrdu ? urdu : undefined}
                          >
                            {t("holidays.upcoming")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                        {formatUrduDate(holiday.fromDate)} {t("holidays.fromDate")}{" "}
                        {formatUrduDate(holiday.toDate)} {t("holidays.toDate")}
                        <span className="mx-1">•</span>
                        {days} {t("holidays.days")}
                      </p>
                    </div>
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-destructive hover:text-destructive hover:bg-red-50 dark:hover:bg-red-900/20 flex-shrink-0 rounded-xl"
                        onClick={() => openDeleteDialog(holiday)}
                        aria-label={t("common.delete")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══ New Holiday Dialog ═══ */}
      <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <Plus className="h-4 w-4 text-primary" />
              </div>
              {t("holidays.addHoliday")}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("holidays.holidayDetails")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label htmlFor="holiday-title" style={isUrdu ? urdu : undefined}>
                {t("holidays.holidayTitle")} *
              </Label>
              <Input
                id="holiday-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("holidays.titlePlaceholder")}
                className="rounded-xl h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-from" style={isUrdu ? urdu : undefined}>
                {t("holidays.fromDate")} *
              </Label>
              <Input
                id="holiday-from"
                type="date"
                value={newFromDate}
                onChange={(e) => setNewFromDate(e.target.value)}
                dir="ltr"
                className="text-right rounded-xl h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-to" style={isUrdu ? urdu : undefined}>
                {t("holidays.toDate")} *
              </Label>
              <Input
                id="holiday-to"
                type="date"
                value={newToDate}
                onChange={(e) => setNewToDate(e.target.value)}
                dir="ltr"
                className="text-right rounded-xl h-10"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowNewDialog(false)}
              style={isUrdu ? urdu : undefined}
              className="rounded-xl"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                newLoading ||
                !newTitle.trim() ||
                !newFromDate ||
                !newToDate
              }
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {newLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("holidays.addHoliday")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation Dialog ═══ */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("holidays.deleteConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {t("holidays.deleteHoliday")} &ldquo;{deleteHolidayTitle}&rdquo; {t("holidays.deleteConfirmDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteLoading} className="rounded-xl">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
            >
              {deleteLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
