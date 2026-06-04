"use client";

import { useState, useCallback, useRef } from "react";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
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
  Download,
  Upload,
  FileJson,
  AlertCircle,
  CheckCircle2,
  Shield,
  Loader2,
  Users,
  BookOpen,
  GraduationCap,
  ClipboardList,
  BookMarked,
  FileCheck,
  BarChart3,
  Megaphone,
  Palmtree,
  Wallet,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Data type config ────────────────────────────────────────
interface DataTypeConfig {
  key: string;
  icon: React.ReactNode;
  color: string;
}

const DATA_TYPES: DataTypeConfig[] = [
  { key: "students", icon: <Users className="h-4 w-4" />, color: "text-blue-600 dark:text-blue-400" },
  { key: "classes", icon: <BookOpen className="h-4 w-4" />, color: "text-emerald-600 dark:text-emerald-400" },
  { key: "teachers", icon: <GraduationCap className="h-4 w-4" />, color: "text-purple-600 dark:text-purple-400" },
  { key: "examiners", icon: <Shield className="h-4 w-4" />, color: "text-red-600 dark:text-red-400" },
  { key: "parents", icon: <Users className="h-4 w-4" />, color: "text-pink-600 dark:text-pink-400" },
  { key: "attendance", icon: <ClipboardList className="h-4 w-4" />, color: "text-teal-600 dark:text-teal-400" },
  { key: "diary", icon: <BookMarked className="h-4 w-4" />, color: "text-amber-600 dark:text-amber-400" },
  { key: "exams", icon: <FileCheck className="h-4 w-4" />, color: "text-rose-600 dark:text-rose-400" },
  { key: "results", icon: <BarChart3 className="h-4 w-4" />, color: "text-indigo-600 dark:text-indigo-400" },
  { key: "announcements", icon: <Megaphone className="h-4 w-4" />, color: "text-orange-600 dark:text-orange-400" },
  { key: "holidays", icon: <Palmtree className="h-4 w-4" />, color: "text-cyan-600 dark:text-cyan-400" },
  { key: "subscriptions", icon: <Wallet className="h-4 w-4" />, color: "text-pink-600 dark:text-pink-400" },
];

// ─── Backup preview data ─────────────────────────────────────
interface BackupPreview {
  version: string;
  exportedAt: string;
  madrasaName: string;
  counts: Record<string, number>;
}

// ═══════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function BackupRestoreUI({
  madrasaId,
  madrasaName,
  role,
}: {
  madrasaId: string;
  madrasaName: string;
  role: string;
}) {
  const { t, dir, isUrdu } = useTranslation();

  // ── Permission ──
  const canBackup = role === "NAZIM" || role === "ADMIN";

  // ── Export state ──
  const [exportLoading, setExportLoading] = useState(false);
  const [includedTypes, setIncludedTypes] = useState<Set<string>>(
    new Set(DATA_TYPES.map((d) => d.key))
  );

  // ── Import state ──
  const [importTab, setImportTab] = useState("export");
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<Record<string, number> | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Last backup from localStorage ──
  const getLastBackup = (): string | null => {
    try {
      return localStorage.getItem(`dmd-last-backup-${madrasaId}`);
    } catch {
      return null;
    }
  };

  const [lastBackup, setLastBackup] = useState<string | null>(getLastBackup);

  const saveLastBackup = () => {
    const now = new Date().toISOString();
    try {
      localStorage.setItem(`dmd-last-backup-${madrasaId}`, now);
    } catch {
      // ignore
    }
    setLastBackup(now);
  };

  // ── Toggle included type ──
  const toggleType = (key: string) => {
    setIncludedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // ── Export handler ──
  const handleExport = useCallback(async () => {
    if (!madrasaId || !canBackup) return;
    setExportLoading(true);
    try {
      const res = await fetch(`/api/backup?madrasaId=${madrasaId}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }

      const backupData = await res.json();
      const jsonStr = JSON.stringify(backupData, null, 2);
      const safeName = (madrasaName || "maktab").replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, "_");
      const fileName = `backup_${safeName}_${new Date().toISOString().split("T")[0]}.json`;

      // Method 1: File System Access API (desktop)
      if ("showSaveFilePicker" in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [
              {
                description: "JSON Backup",
                accept: { "application/json": [".json"] },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(jsonStr);
          await writable.close();
          saveLastBackup();
          toast({ title: t("settings.backupCreated") });
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
        }
      }

      // Method 2: Web Share API (mobile)
      const file = new File([jsonStr], fileName, { type: "application/json" });
      if (navigator.share && navigator.canShare) {
        try {
          const shareData = { files: [file] };
          if (navigator.canShare(shareData)) {
            await navigator.share(shareData);
            saveLastBackup();
            toast({ title: t("settings.backupCreated") });
            return;
          }
        } catch (err: any) {
          if (err.name === "AbortError") return;
        }
      }

      // Method 3: Legacy download
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 300);

      saveLastBackup();
      toast({ title: t("settings.backupCreated") });
    } catch (err: any) {
      toast({
        title: err.message || t("backup.restoreError"),
        variant: "destructive",
      });
    } finally {
      setExportLoading(false);
    }
  }, [madrasaId, madrasaName, canBackup, t]);

  // ── File selection handler ──
  const handleFileSelect = useCallback(
    async (file: File) => {
      setImportError(null);
      setImportSuccess(null);
      setPreview(null);

      if (!file.name.endsWith(".json")) {
        setImportError("Only .json files are accepted");
        return;
      }

      try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data.madrasa || !data.exportedAt) {
          setImportError(t("settings.invalidBackupFile"));
          return;
        }

        if (!data.version) {
          setImportError(t("settings.invalidBackupFile"));
          return;
        }

        const counts: Record<string, number> = {};
        if (data.students?.length) counts.students = data.students.length;
        if (data.classes?.length) counts.classes = data.classes.length;
        if (data.teachers?.length) counts.teachers = data.teachers.length;
        if (data.examiners?.length) counts.examiners = data.examiners.length;
        if (data.parents?.length) counts.parents = data.parents.length;
        if (data.attendanceRecords?.length) counts.attendance = data.attendanceRecords.length;
        if (data.diaryEntries?.length) counts.diary = data.diaryEntries.length;
        if (data.exams?.length) counts.exams = data.exams.length;
        if (data.announcements?.length) counts.announcements = data.announcements.length;
        if (data.holidays?.length) counts.holidays = data.holidays.length;
        if (data.subscriptions?.length) counts.subscriptions = data.subscriptions.length;
        // Results are nested in exams
        if (data.exams?.length) {
          const totalResults = data.exams.reduce(
            (sum: number, e: any) => sum + (e.results?.length || 0),
            0
          );
          if (totalResults > 0) counts.results = totalResults;
        }

        setPreview({
          version: data.version,
          exportedAt: data.exportedAt,
          madrasaName: data.madrasa.name || "",
          counts,
        });

        // Store the raw data for restore
        setPendingBackupData(data);
      } catch (err: any) {
        setImportError(t("settings.invalidBackupFile"));
      }
    },
    [t]
  );

  // ── Store pending backup data ──
  const [pendingBackupData, setPendingBackupData] = useState<any>(null);

  // ── File input change ──
  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── Drag & drop ──
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = () => {
    setDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelect(file);
  };

  // ── Restore handler ──
  const handleRestore = useCallback(async () => {
    if (!pendingBackupData || !madrasaId) return;
    setImportLoading(true);
    setImportError(null);
    setShowConfirm(false);

    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupData: pendingBackupData }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }

      setImportSuccess(data.counts || {});
      setPreview(null);
      setPendingBackupData(null);
      toast({ title: t("backup.restoreSuccess") });

      // Reload after brief delay so toast is visible
      setTimeout(() => window.location.reload(), 1500);
    } catch (err: any) {
      setImportError(err.message || t("backup.restoreError"));
      toast({
        title: err.message || t("backup.restoreError"),
        variant: "destructive",
      });
    } finally {
      setImportLoading(false);
    }
  }, [pendingBackupData, madrasaId, t]);

  // ── Format date ──
  const formatDate = (isoStr: string) => {
    try {
      const locale = isUrdu ? "ur-PK" : "en-US";
      return new Date(isoStr).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoStr;
    }
  };

  // ── Format last backup ──
  const formatLastBackup = () => {
    if (!lastBackup) return t("backup.never");
    try {
      const locale = isUrdu ? "ur-PK" : "en-US";
      return new Date(lastBackup).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return t("backup.never");
    }
  };

  // ── If no permission ──
  if (!canBackup) {
    return (
      <Alert className="rounded-xl" dir={dir}>
        <Shield className="h-4 w-4" />
        <AlertDescription style={isUrdu ? urdu : undefined}>
          {isUrdu
            ? "صرف ناظم یا ایڈمن بیک اپ بنا سکتے ہیں"
            : "Only administrators can create and restore backups"}
        </AlertDescription>
      </Alert>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════
  return (
    <div dir={dir}>
      <Tabs
        value={importTab}
        onValueChange={setImportTab}
        className="w-full"
      >
        <TabsList className="w-full grid grid-cols-2">
          <TabsTrigger
            value="export"
            className="gap-1.5"
            style={isUrdu ? urdu : undefined}
          >
            <Download className="h-4 w-4" />
            {t("backup.export")}
          </TabsTrigger>
          <TabsTrigger
            value="import"
            className="gap-1.5"
            style={isUrdu ? urdu : undefined}
          >
            <Upload className="h-4 w-4" />
            {t("backup.import")}
          </TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════
            EXPORT TAB
        ═══════════════════════════════════════════════════════ */}
        <TabsContent value="export" className="space-y-4 pt-3">
          {/* Last backup info */}
          <div
            className="flex items-center gap-2 text-sm text-muted-foreground"
            style={isUrdu ? urdu : undefined}
          >
            <FileJson className="h-4 w-4" />
            <span>
              {t("backup.lastBackup")}: {formatLastBackup()}
            </span>
          </div>

          {/* Included data types */}
          <div className="space-y-2">
            <Label className="text-sm font-medium" style={isUrdu ? urdu : undefined}>
              {t("backup.includedData")}
            </Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {DATA_TYPES.map((dt) => (
                <label
                  key={dt.key}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-all ${
                    includedTypes.has(dt.key)
                      ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-700 dark:bg-emerald-900/20"
                      : "border-border bg-background opacity-60"
                  }`}
                  style={isUrdu ? urdu : undefined}
                >
                  <Checkbox
                    checked={includedTypes.has(dt.key)}
                    onCheckedChange={() => toggleType(dt.key)}
                    className="data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                  />
                  <span className={includedTypes.has(dt.key) ? dt.color : "text-muted-foreground"}>
                    {dt.icon}
                  </span>
                  <span className={includedTypes.has(dt.key) ? "text-foreground" : "text-muted-foreground"}>
                    {t(`backup.${dt.key}`)}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Create Backup button */}
          <Button
            onClick={handleExport}
            disabled={exportLoading || includedTypes.size === 0}
            className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-2 rounded-xl shadow-sm shadow-emerald-500/20"
            style={isUrdu ? urdu : undefined}
          >
            {exportLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {t("backup.createBackup")}
          </Button>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════
            IMPORT TAB
        ═══════════════════════════════════════════════════════ */}
        <TabsContent value="import" className="space-y-4 pt-3">
          {/* Drag & drop area */}
          {!preview && !importSuccess && (
            <div
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                dragOver
                  ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-900/20"
                  : "border-muted-foreground/25 hover:border-emerald-400/50 hover:bg-muted/30"
              }`}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={onFileInputChange}
              />
              <div className="flex flex-col items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                    dragOver
                      ? "bg-emerald-100 dark:bg-emerald-900/30"
                      : "bg-muted/50"
                  }`}
                >
                  <Upload
                    className={`h-6 w-6 ${
                      dragOver
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                  />
                </div>
                <div style={isUrdu ? urdu : undefined}>
                  <p className="text-sm font-medium text-foreground">
                    {t("backup.dragDrop")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("backup.or")}{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2">
                      {t("backup.selectFile")}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Import error */}
          {importError && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription style={isUrdu ? urdu : undefined}>
                {importError}
              </AlertDescription>
            </Alert>
          )}

          {/* Backup preview */}
          {preview && (
            <Card className="rounded-xl border-0 shadow-sm overflow-hidden">
              <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-teal-400 to-emerald-500 dark:from-emerald-700 dark:via-teal-600 dark:to-emerald-700" />
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FileJson className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-medium text-sm" style={isUrdu ? urdu : undefined}>
                    {t("backup.preview")}
                  </span>
                </div>

                {/* Meta info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <div
                    className="flex items-center gap-2 text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <span className="font-medium text-foreground">
                      {t("backup.backupDate")}:
                    </span>{" "}
                    {formatDate(preview.exportedAt)}
                  </div>
                  <div
                    className="flex items-center gap-2 text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <span className="font-medium text-foreground">
                      {t("backup.recordCount")}:
                    </span>{" "}
                    {Object.values(preview.counts).reduce((a, b) => a + b, 0)}
                  </div>
                </div>

                {preview.madrasaName && (
                  <div
                    className="text-sm text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <Badge
                      variant="outline"
                      className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-700"
                      style={isUrdu ? urdu : undefined}
                    >
                      {preview.madrasaName}
                    </Badge>
                  </div>
                )}

                {/* Data counts */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {DATA_TYPES.map((dt) => {
                    const count = preview.counts[dt.key];
                    if (count === undefined) return null;
                    return (
                      <div
                        key={dt.key}
                        className="flex items-center gap-1.5 text-xs rounded-lg bg-muted/40 px-2 py-1.5"
                        style={isUrdu ? urdu : undefined}
                      >
                        <span className={dt.color}>{dt.icon}</span>
                        <span className="text-muted-foreground">
                          {t(`backup.${dt.key}`)}
                        </span>
                        <Badge
                          variant="secondary"
                          className="ml-auto text-[10px] px-1.5 py-0 h-4 rounded"
                        >
                          {count}
                        </Badge>
                      </div>
                    );
                  })}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    onClick={() => setShowConfirm(true)}
                    disabled={importLoading}
                    className="flex-1 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-2 rounded-xl shadow-sm shadow-emerald-500/20"
                    style={isUrdu ? urdu : undefined}
                  >
                    {importLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {t("backup.restoreBackup")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setPreview(null);
                      setPendingBackupData(null);
                      setImportError(null);
                    }}
                    className="rounded-xl"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("common.cancel")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Import success */}
          {importSuccess && (
            <Alert className="rounded-xl border-emerald-300 bg-emerald-50/60 dark:border-emerald-700 dark:bg-emerald-900/20">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <AlertDescription style={isUrdu ? urdu : undefined}>
                <div className="space-y-1">
                  <p className="font-medium text-emerald-700 dark:text-emerald-400">
                    {t("backup.restoreSuccess")}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {Object.entries(importSuccess).map(([key, count]) => {
                      if (key === "skipped" || count === 0) return null;
                      return (
                        <Badge
                          key={key}
                          variant="outline"
                          className="text-xs rounded-lg bg-background"
                          style={isUrdu ? urdu : undefined}
                        >
                          {t(`backup.${key}`) || key}: {count as number}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </TabsContent>
      </Tabs>

      {/* ═══════════════════════════════════════════════════════
          RESTORE CONFIRMATION DIALOG
      ═══════════════════════════════════════════════════════ */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent dir={dir} className="max-w-[95vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("backup.restoreBackup")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {isUrdu ? "ری اسٹور کرنے سے پہلے، تمام موجودہ ڈیٹا حذف ہو جائے گا اور بیک اپ کا ڈیٹا اس کی جگہ آئے گا۔ کیا آپ یقینی طور پر ری اسٹور کرنا چاہتے ہیں؟" : "Before restoring, all existing data will be deleted and replaced with the backup data. Are you sure you want to restore?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel style={isUrdu ? urdu : undefined}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRestore}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              style={isUrdu ? urdu : undefined}
            >
              {t("backup.restoreBackup")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}


