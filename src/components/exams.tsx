"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  ArrowRight,
  Calendar,
  FileCheck,
  Users,
  Trash2,
  Loader2,
  UserPlus,
  Copy,
  CheckCircle,
  AlertTriangle,
  MessageCircle,
  GraduationCap,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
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
interface ClassOption {
  id: string;
  name: string;
}

interface ExamCategoryInfo {
  id: string;
  name: string;
  totalMarks: number;
}

interface ExamClassInfo {
  id: string;
  classId: string;
  class: { id: string; name: string };
}

interface ExaminerClassInfo {
  id: string;
  classId: string;
  class: { id: string; name: string };
}

interface ExaminerInfo {
  id: string;
  examId: string;
  userId: string;
  username: string;
  isActive: boolean;
  expiresAt: string;
  classNote?: string;
  user: { id: string; name: string; phone?: string; plainPassword?: string };
  classes: ExaminerClassInfo[];
}

interface ExamResult {
  id: string;
  studentId: string;
  totalObtained: number;
  student: { id: string; name: string; fatherName: string };
}

interface ExamInfo {
  id: string;
  title: string;
  date: string;
  totalMarks: number;
  isActive: boolean;
  classes: ExamClassInfo[];
  categories: ExamCategoryInfo[];
  examiners: ExaminerInfo[];
  results?: ExamResult[];
}

interface ExamDetail extends ExamInfo {
  results: ExamResult[];
  madrasa: { id: string; name: string };
}

// ─── Category row for form ───────────────────────────────────
interface CategoryRow {
  name: string;
  totalMarks: number;
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function ExamsSkeleton() {
  const { dir } = useTranslation();
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-40 rounded-xl" />
        <Skeleton className="h-10 w-36 rounded-2xl" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-6 w-36 rounded-lg" />
              <Skeleton className="h-4 w-24 rounded-lg" />
              <Skeleton className="h-4 w-32 rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// EXAM MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function ExamManagement() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const role = user?.role || "";
  const { t, dir, isUrdu } = useTranslation();

  // ── State ──
  const [exams, setExams] = useState<ExamInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [examDetail, setExamDetail] = useState<ExamDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // ── New Exam Dialog ──
  const [showNewExamDialog, setShowNewExamDialog] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState("");
  const [newExamDate, setNewExamDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [newExamTotalMarks, setNewExamTotalMarks] = useState(100);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([
    { name: "", totalMarks: 0 },
  ]);
  const [newExamLoading, setNewExamLoading] = useState(false);

  // ── Classes for selection ──
  const [classes, setClasses] = useState<ClassOption[]>([]);

  // ── Assign Examiner Dialog ──
  const [showExaminerDialog, setShowExaminerDialog] = useState(false);
  const [examinerName, setExaminerName] = useState("");
  const [examinerPhone, setExaminerPhone] = useState("");
  const [examinerClassIds, setExaminerClassIds] = useState<string[]>([]);
  const [examinerLoading, setExaminerLoading] = useState(false);
  const [newCredentials, setNewCredentials] = useState<{
    username: string;
    password: string;
    expiresAt: string;
    name: string;
    phone: string;
  } | null>(null);

  // ── Delete Dialog ──
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteExamId, setDeleteExamId] = useState("");
  const [deleteExamTitle, setDeleteExamTitle] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ── Delete Examiner Dialog ──
  const [showDeleteExaminerDialog, setShowDeleteExaminerDialog] = useState(false);
  const [deleteExaminerId, setDeleteExaminerId] = useState("");
  const [deleteExaminerName, setDeleteExaminerName] = useState("");
  const [deleteExaminerLoading, setDeleteExaminerLoading] = useState(false);

  // ── Copied state ──
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // ── Fetch exams ──
  const fetchExams = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ exams: ExamInfo[] }>(
        `/api/exams?madrasaId=${madrasaId}&isActive=true`,
        { madrasaId }
      );
      setExams(data?.exams || []);
    } catch {
      toast({
        title: t("exams.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  // ── Fetch classes ──
  const fetchClasses = useCallback(async () => {
    if (!madrasaId) return;
    try {
      const { data } = await cachedFetch<{ classes: ClassOption[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId });
      setClasses(
        (data?.classes || []).map((c: any) => ({ id: c.id, name: c.name }))
      );
    } catch {
      toast({
        title: t("exams.loadError"),
        variant: "destructive",
      });
    }
  }, [madrasaId]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // ── Fetch exam detail ──
  const fetchExamDetail = useCallback(async (examId: string) => {
    setDetailLoading(true);
    try {
      const { data } = await cachedFetch<{ exam: ExamDetail }>(`/api/exams/${examId}`, { madrasaId });
      setExamDetail(data?.exam || null);
    } catch {
      toast({
        title: t("exams.loadError"),
        variant: "destructive",
      });
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      fetchExamDetail(selectedExamId);
    } else {
      setExamDetail(null);
    }
  }, [selectedExamId, fetchExamDetail]);

  // ── Category helpers ──
  const categoryTotal = categories.reduce(
    (sum, cat) => sum + (cat.totalMarks || 0),
    0
  );
  const categoryMatch = categoryTotal === newExamTotalMarks;

  const addCategory = () => {
    setCategories([...categories, { name: "", totalMarks: 0 }]);
  };

  const removeCategory = (index: number) => {
    if (categories.length <= 1) return;
    setCategories(categories.filter((_, i) => i !== index));
  };

  const updateCategory = (
    index: number,
    field: keyof CategoryRow,
    value: string | number
  ) => {
    const updated = [...categories];
    if (field === "totalMarks") {
      updated[index] = { ...updated[index], totalMarks: Number(value) || 0 };
    } else {
      updated[index] = { ...updated[index], [field]: value as string };
    }
    setCategories(updated);
  };

  // ── Toggle class in new exam ──
  const toggleClassSelection = (classId: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId)
        ? prev.filter((id) => id !== classId)
        : [...prev, classId]
    );
  };

  // ── Create new exam ──
  const handleCreateExam = async () => {
    if (!newExamTitle.trim()) {
      toast({ title: t("exams.enterExamTitle"), variant: "destructive" });
      return;
    }
    if (!newExamDate) {
      toast({ title: t("exams.examDate"), variant: "destructive" });
      return;
    }
    if (newExamTotalMarks <= 0) {
      toast({ title: t("exams.totalMarks"), variant: "destructive" });
      return;
    }
    if (selectedClassIds.length === 0) {
      toast({ title: t("exams.selectClasses"), variant: "destructive" });
      return;
    }
    const validCategories = categories.filter((c) => c.name.trim() && c.totalMarks > 0);
    if (validCategories.length === 0) {
      toast({ title: t("exams.addCategory"), variant: "destructive" });
      return;
    }
    if (!categoryMatch) {
      toast({
        title: t("exams.examCreateError"),
        description: `${t("exams.categories")}: ${categoryTotal}, ${t("exams.totalMarks")}: ${newExamTotalMarks}`,
        variant: "destructive",
      });
      return;
    }

    setNewExamLoading(true);
    try {
      const res = await queuedFetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaId,
          title: newExamTitle.trim(),
          date: newExamDate,
          totalMarks: newExamTotalMarks,
          classIds: selectedClassIds,
          categories: validCategories,
        }),
      }, { invalidatePatterns: ["/api/exams", "/api/results"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("exams.examCreated") });
      setShowNewExamDialog(false);
      resetNewExamForm();
      fetchExams();
    } catch (err: any) {
      toast({
        title: err.message || t("exams.examCreateError"),
        variant: "destructive",
      });
    } finally {
      setNewExamLoading(false);
    }
  };

  // ── Reset new exam form ──
  const resetNewExamForm = () => {
    setNewExamTitle("");
    setNewExamDate(new Date().toISOString().split("T")[0]);
    setNewExamTotalMarks(100);
    setSelectedClassIds([]);
    setCategories([{ name: "", totalMarks: 0 }]);
  };

  // ── Assign examiner ──
  const handleAssignExaminer = async () => {
    if (!examinerName.trim()) {
      toast({ title: t("exams.examinerName"), variant: "destructive" });
      return;
    }
    if (!examinerPhone.trim()) {
      toast({ title: t("exams.examinerPhoneRequired"), variant: "destructive" });
      return;
    }
    if (examinerClassIds.length === 0) {
      toast({ title: t("exams.selectClasses"), variant: "destructive" });
      return;
    }
    setExaminerLoading(true);
    try {
      const res = await queuedFetch("/api/exams/examiner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: selectedExamId,
          classIds: examinerClassIds,
          name: examinerName.trim(),
          phone: examinerPhone.trim(),
        }),
      }, { invalidatePatterns: ["/api/exams", "/api/results"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      setNewCredentials(data.credentials);
      toast({ title: t("exams.examUpdated") });
      if (selectedExamId) {
        fetchExamDetail(selectedExamId);
      }
    } catch (err: any) {
      toast({
        title: err.message || t("exams.examUpdateError"),
        variant: "destructive",
      });
    } finally {
      setExaminerLoading(false);
    }
  };

  // ── Revoke examiner access ──
  const handleRevokeExaminer = async (examinerId: string) => {
    try {
      const res = await queuedFetch(`/api/exams/${selectedExamId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examinerId, revoke: true }),
      }, { invalidatePatterns: ["/api/exams", "/api/results"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("exams.examUpdated") });
      if (selectedExamId) {
        fetchExamDetail(selectedExamId);
      }
    } catch (err: any) {
      toast({
        title: err.message || t("exams.examUpdateError"),
        variant: "destructive",
      });
    }
  };

  // ── Delete exam ──
  const handleDeleteExam = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch(`/api/exams/${deleteExamId}`, {
        method: "DELETE",
      }, { invalidatePatterns: ["/api/exams", "/api/results"], madrasaId });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast({ title: t("exams.examDeleted") });
      setShowDeleteDialog(false);
      if (selectedExamId === deleteExamId) {
        setSelectedExamId(null);
      }
      fetchExams();
    } catch (err: any) {
      toast({
        title: err.message || t("exams.examDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Copy to clipboard ──
  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
    toast({ title: t("common.save") });
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (exam: ExamInfo) => {
    setDeleteExamId(exam.id);
    setDeleteExamTitle(exam.title);
    setShowDeleteDialog(true);
  };

  // ── WhatsApp helper ──
  const openWhatsApp = (phone: string, username: string, password?: string) => {
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    // Convert local format (03XX) to international (92XX)
    const intlPhone = cleanPhone.startsWith("0") ? "92" + cleanPhone.slice(1) : cleanPhone;
    const message = `السلام علیکم!\nآپ کو ممتحن کے طور پر مقرر کیا گیا ہے۔\nلاگ ان کرنے کا طریقہ:\n1: ایپ کھولیں\n2: "ممتحن لاگ ان" پر کلک کریں\n3: یوزر نیم: ${username}${password ? `\n4: پاسورڈ: ${password}` : ""}\n${password ? "5: لاگ ان پر کلک کریں" : "4: پاسورڈ درج کریں\n5: لاگ ان پر کلک کریں"}\n\nڈیجیٹل مکتب ڈائری`;
    const url = `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  // ── Delete examiner ──
  const handleDeleteExaminer = async () => {
    setDeleteExaminerLoading(true);
    try {
      const res = await queuedFetch(`/api/exams/examiner?examinerId=${deleteExaminerId}`, {
        method: "DELETE",
      }, { invalidatePatterns: ["/api/exams", "/api/results"], madrasaId });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast({ title: t("exams.examinerDeleted") });
      setShowDeleteExaminerDialog(false);
      if (selectedExamId) {
        fetchExamDetail(selectedExamId);
      }
    } catch (err: any) {
      toast({
        title: err.message || t("exams.examinerDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteExaminerLoading(false);
    }
  };

  // ── Loading ──
  if (loading) return <ExamsSkeleton />;

  // ═══════════════════════════════════════════════════════════
  // EXAM DETAIL VIEW
  // ═══════════════════════════════════════════════════════════
  if (selectedExamId && examDetail) {
    const examClassIds = examDetail.classes.map((ec) => ec.classId);

    return (
      <div className="space-y-8" dir={dir}>
        {/* ── Back button & Title ── */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedExamId(null)}
            aria-label={t("common.cancel")}
            className="rounded-xl hover:bg-muted"
          >
            <ArrowRight className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {examDetail.title}
            </h1>
            <p className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("exams.totalMarks")}: {examDetail.totalMarks} |{" "}
              {new Date(examDetail.date).toLocaleDateString("ur-PK")}
            </p>
          </div>
          {role === "NAZIM" || role === "ADMIN" ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 rounded-xl"
              onClick={() => openDeleteDialog(examDetail)}
              style={isUrdu ? urdu : undefined}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("common.delete")}
            </Button>
          ) : null}
        </div>

        {detailLoading && (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-60 w-full rounded-2xl" />
          </div>
        )}

        {!detailLoading && (
          <>
            {/* ── Exam Info Card ── */}
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                    <FileCheck className="h-4 w-4 text-primary" />
                  </div>
                  {t("exams.examTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 text-sm">
                  <div className="p-3 rounded-xl bg-muted/30">
                    <span className="text-muted-foreground text-xs" style={isUrdu ? urdu : undefined}>
                      {t("exams.examTitle")}
                    </span>
                    <p style={isUrdu ? urdu : undefined} className="font-medium mt-0.5">
                      {examDetail.title}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/30">
                    <span className="text-muted-foreground text-xs" style={isUrdu ? urdu : undefined}>
                      {t("exams.examDate")}
                    </span>
                    <p dir="ltr" className="font-medium mt-0.5">
                      {new Date(examDetail.date).toLocaleDateString("ur-PK")}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/30">
                    <span className="text-muted-foreground text-xs" style={isUrdu ? urdu : undefined}>
                      {t("exams.totalMarks")}
                    </span>
                    <p className="font-medium mt-0.5">{examDetail.totalMarks}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/30">
                    <span className="text-muted-foreground text-xs" style={isUrdu ? urdu : undefined}>
                      {t("results.title")}
                    </span>
                    <p className="font-medium mt-0.5" style={isUrdu ? urdu : undefined}>
                      {examDetail.results?.length || 0}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* ── Categories ── */}
                <div>
                  <p
                    className="text-xs font-medium text-muted-foreground mb-2"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("exams.categories")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {examDetail.categories.map((cat) => (
                      <Badge
                        key={cat.id}
                        variant="secondary"
                        className="rounded-lg gap-1.5 px-3 py-1.5"
                        style={isUrdu ? urdu : undefined}
                      >
                        {cat.name}: {cat.totalMarks}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* ── Assigned Classes ── */}
                <div>
                  <p
                    className="text-xs font-medium text-muted-foreground mb-2"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("exams.selectClasses")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {examDetail.classes.map((ec) => (
                      <Badge
                        key={ec.id}
                        variant="outline"
                        className="rounded-lg px-3 py-1.5"
                        style={isUrdu ? urdu : undefined}
                      >
                        {ec.class.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ── Examiners Section ── */}
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <UserPlus className="h-4 w-4 text-primary" />
                    </div>
                    {t("exams.examiner")}
                  </CardTitle>
                  {(role === "NAZIM" || role === "ADMIN") && (
                    <Button
                      size="sm"
                      className="gap-1.5 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm"
                      onClick={() => {
                        setExaminerName("");
                        setExaminerPhone("");
                        setExaminerClassIds([]);
                        setNewCredentials(null);
                        setShowExaminerDialog(true);
                      }}
                      style={isUrdu ? urdu : undefined}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {t("exams.assignExaminer")}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {examDetail.examiners.length === 0 ? (
                  <div
                    className="py-8 text-center text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-3">
                      <UserPlus className="h-6 w-6 text-muted-foreground/70" />
                    </div>
                    {t("exams.noExams")}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {examDetail.examiners.map((ex) => {
                      const isExpired = new Date(ex.expiresAt) < new Date();
                      const isRevoked = !ex.isActive;
                      const isInactive = isExpired || isRevoked;
                      return (
                        <div
                          key={ex.id}
                          className={`rounded-xl p-4 space-y-3 border ${
                            isInactive
                              ? "border-red-200 bg-red-50/50 dark:border-red-900/30 dark:bg-red-900/10"
                              : "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/30 dark:bg-emerald-900/10"
                          }`}
                        >
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium" style={isUrdu ? urdu : undefined}>
                                {ex.user.name}
                              </span>
                              <Badge
                                variant={isInactive ? "destructive" : "outline"}
                                className={`rounded-lg ${
                                  isInactive
                                    ? ""
                                    : "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
                                }`}
                                style={isUrdu ? urdu : undefined}
                              >
                                {isRevoked ? t("common.cancel") : isExpired ? t("exams.examinerExpiry") : t("exams.examiner")}
                              </Badge>
                              {ex.user.phone && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1 text-green-600 border-green-300 hover:bg-green-50 dark:text-green-400 dark:border-green-700 dark:hover:bg-green-900/20 h-7 text-xs rounded-lg px-2"
                                  onClick={() => openWhatsApp(ex.user.phone!, ex.username)}
                                  style={isUrdu ? urdu : undefined}
                                >
                                  <MessageCircle className="h-3 w-3" />
                                  {t("exams.sendWhatsApp")}
                                </Button>
                              )}
                            </div>
                            {(role === "NAZIM" || role === "ADMIN") && (
                              <div className="flex items-center gap-1.5">
                                {!isInactive && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="gap-1.5 text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700 dark:hover:bg-red-900/20 h-8 text-xs rounded-xl"
                                    onClick={() => handleRevokeExaminer(ex.id)}
                                    style={isUrdu ? urdu : undefined}
                                  >
                                    {t("common.cancel")}
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 h-8 text-xs rounded-xl"
                                  onClick={() => {
                                    setDeleteExaminerId(ex.id);
                                    setDeleteExaminerName(ex.user.name);
                                    setShowDeleteExaminerDialog(true);
                                  }}
                                  style={isUrdu ? urdu : undefined}
                                >
                                  <Trash2 className="h-3 w-3" />
                                  {t("exams.deleteExaminer")}
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* ── Credentials ── */}
                          <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-700 space-y-2">
                            <p
                              className="text-xs font-medium text-amber-800 dark:text-amber-300"
                              style={isUrdu ? urdu : undefined}
                            >
                              {t("exams.examinerUsername")}
                            </p>
                            <div className="flex items-center gap-3 flex-wrap">
                              <div className="flex items-center gap-2 bg-card dark:bg-amber-900/30 rounded-lg px-3 py-1.5 border border-amber-200 dark:border-amber-700">
                                <span
                                  className="text-xs text-muted-foreground"
                                  style={isUrdu ? urdu : undefined}
                                >
                                  {t("exams.examinerNameLabel")}
                                </span>
                                <code
                                  className="text-sm font-mono font-bold"
                                  dir="ltr"
                                >
                                  {ex.username}
                                </code>
                                <button
                                  onClick={() =>
                                    copyToClipboard(ex.username, "u-" + ex.id)
                                  }
                                  className="p-0.5 hover:text-primary transition-colors"
                                  aria-label={t("common.edit")}
                                >
                                  {copiedField === "u-" + ex.id ? (
                                    <CheckCircle className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                              <div className="flex items-center gap-2 bg-card dark:bg-amber-900/30 rounded-lg px-3 py-1.5 border border-amber-200 dark:border-amber-700">
                                <span
                                  className="text-xs text-muted-foreground"
                                  style={isUrdu ? urdu : undefined}
                                >
                                  {t("exams.examinerPasswordLabel")}
                                </span>
                                <code
                                  className="text-sm font-mono font-bold"
                                  dir="ltr"
                                >
                                  {ex.user?.plainPassword || "********"}
                                </code>
                                <button
                                  onClick={() =>
                                    copyToClipboard(ex.user?.plainPassword || "", "pw-" + ex.id)
                                  }
                                  className="p-0.5 hover:text-primary transition-colors"
                                  aria-label={t("common.edit")}
                                >
                                  {copiedField === "pw-" + ex.id ? (
                                    <CheckCircle className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>
                            <p
                              className="text-xs text-amber-600 dark:text-amber-400"
                              style={isUrdu ? urdu : undefined}
                            >
                              <AlertTriangle className="h-3 w-3 inline ml-1" />
                              {t("exams.examinerExpiry")}
                            </p>
                          </div>

                          {/* ── Assigned classes for this examiner ── */}
                          <div className="flex flex-wrap gap-1.5">
                            {ex.classes.map((ec) => (
                              <Badge
                                key={ec.id}
                                variant="secondary"
                                className="rounded-lg text-xs"
                                style={isUrdu ? urdu : undefined}
                              >
                                {ec.class.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Results Summary ── */}
            {examDetail.results && examDetail.results.length > 0 && (
              <Card className="rounded-2xl border-0 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <FileCheck className="h-4 w-4 text-primary" />
                    </div>
                    {t("results.title")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="max-h-96">
                    <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="text-right" style={isUrdu ? urdu : undefined}>
                            {t("results.studentName")}
                          </TableHead>
                          <TableHead className="text-right" style={isUrdu ? urdu : undefined}>
                            {t("results.marksObtained")}
                          </TableHead>
                          <TableHead className="text-right" style={isUrdu ? urdu : undefined}>
                            {t("exams.totalMarks")}
                          </TableHead>
                          <TableHead className="text-right" style={isUrdu ? urdu : undefined}>
                            {t("results.percentage")}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {examDetail.results
                          .sort(
                            (a, b) => b.totalObtained - a.totalObtained
                          )
                          .map((r, idx) => {
                            const pct =
                              examDetail.totalMarks > 0
                                ? Math.round(
                                    (r.totalObtained / examDetail.totalMarks) *
                                      100
                                  )
                                : 0;
                            const pctColor =
                              pct >= 80
                                ? "text-emerald-600 dark:text-emerald-400"
                                : pct >= 60
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-red-600 dark:text-red-400";
                            return (
                              <TableRow key={r.id} className={idx % 2 === 1 ? "bg-muted/10" : ""}>
                                <TableCell style={isUrdu ? urdu : undefined} className="font-medium">
                                  {idx + 1}. {r.student.name}
                                </TableCell>
                                <TableCell>{r.totalObtained}</TableCell>
                                <TableCell>{examDetail.totalMarks}</TableCell>
                                <TableCell className={pctColor}>
                                  {pct}%
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* ═══ Assign Examiner Dialog ═══ */}
        <Dialog
          open={showExaminerDialog}
          onOpenChange={(open) => {
            setShowExaminerDialog(open);
            if (!open) setNewCredentials(null);
          }}
        >
          <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle style={isUrdu ? urdu : undefined}>{t("exams.assignExaminer")}</DialogTitle>
              <DialogDescription style={isUrdu ? urdu : undefined}>
                {t("exams.assignExaminer")} &ldquo;{examDetail?.title}&rdquo;
              </DialogDescription>
            </DialogHeader>

            {!newCredentials ? (
              <>
                <div className="space-y-4 py-2">
                  {/* ── Examiner Name ── */}
                  <div className="space-y-2">
                    <Label style={isUrdu ? urdu : undefined}>{t("exams.examinerName")}</Label>
                    <Input
                      value={examinerName}
                      onChange={(e) => setExaminerName(e.target.value)}
                      placeholder={t("exams.examinerName")}
                      style={isUrdu ? urdu : undefined}
                      className="bg-background rounded-xl"
                    />
                  </div>

                  {/* ── Examiner Phone ── */}
                  <div className="space-y-2">
                    <Label style={isUrdu ? urdu : undefined}>{t("exams.examinerPhone")}</Label>
                    <Input
                      value={examinerPhone}
                      onChange={(e) => setExaminerPhone(e.target.value)}
                      placeholder="03XXXXXXXXX"
                      dir="ltr"
                      className="bg-background rounded-xl text-left"
                      type="tel"
                    />
                  </div>

                  {/* ── Class Selection ── */}
                  <div className="space-y-2">
                    <Label style={isUrdu ? urdu : undefined}>{t("exams.selectClasses")}</Label>
                    <div className="space-y-2 max-h-48 overflow-y-auto rounded-xl border p-3">
                      {examClassIds.length === 0 ? (
                        <p
                          className="text-sm text-muted-foreground"
                          style={isUrdu ? urdu : undefined}
                        >
                          {t("exams.noExams")}
                        </p>
                      ) : (
                        examDetail?.classes.map((ec) => (
                          <label
                            key={ec.classId}
                            className="flex items-center gap-3 cursor-pointer"
                          >
                            <Checkbox
                              checked={examinerClassIds.includes(ec.classId)}
                              onCheckedChange={() => {
                                setExaminerClassIds((prev) =>
                                  prev.includes(ec.classId)
                                    ? prev.filter((id) => id !== ec.classId)
                                    : [...prev, ec.classId]
                                );
                              }}
                            />
                            <span style={isUrdu ? urdu : undefined} className="text-sm">
                              {ec.class.name}
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>

                  {/* ── Info Note ── */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-900/10 dark:border-amber-700 p-3">
                    <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
                      <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                      {t("exams.examinerExpiry")}
                    </p>
                  </div>
                </div>
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button
                    variant="outline"
                    onClick={() => setShowExaminerDialog(false)}
                    style={isUrdu ? urdu : undefined}
                    className="rounded-xl"
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    onClick={handleAssignExaminer}
                    disabled={examinerLoading || !examinerName.trim() || !examinerPhone.trim() || examinerClassIds.length === 0}
                    className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm gap-1.5"
                    style={isUrdu ? urdu : undefined}
                  >
                    {examinerLoading && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {t("exams.assignExaminer")}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              /* ── Credentials display ── */
              <div className="space-y-4 py-2">
                <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-4 border-2 border-emerald-300 dark:border-emerald-700 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-bold" style={isUrdu ? urdu : undefined}>
                      {t("exams.examinerAssigned")}!
                    </span>
                  </div>
                  <p
                    className="text-sm text-emerald-600 dark:text-emerald-400"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("exams.examinerCredentialsNote")}
                  </p>

                  <div className="space-y-2">
                    {/* Examiner Name */}
                    <div className="flex items-center gap-2 bg-card dark:bg-emerald-900/30 rounded-xl px-4 py-3 border border-emerald-200 dark:border-emerald-700">
                      <span
                        className="text-sm text-muted-foreground min-w-[60px]"
                        style={isUrdu ? urdu : undefined}
                      >
                        {t("exams.examinerNameLabel")}
                      </span>
                      <span
                        className="text-base font-bold flex-1"
                        style={isUrdu ? urdu : undefined}
                      >
                        {newCredentials.name}
                      </span>
                    </div>
                    {/* Username */}
                    <div className="flex items-center gap-2 bg-card dark:bg-emerald-900/30 rounded-xl px-4 py-3 border border-emerald-200 dark:border-emerald-700">
                      <span
                        className="text-sm text-muted-foreground min-w-[60px]"
                        style={isUrdu ? urdu : undefined}
                      >
                        {t("exams.examinerUsernameLabel")}
                      </span>
                      <code
                        className="text-base font-mono font-bold flex-1"
                        dir="ltr"
                      >
                        {newCredentials.username}
                      </code>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            newCredentials.username,
                            "cred-username"
                          )
                        }
                        className="p-1 hover:text-primary transition-colors"
                        aria-label={t("common.edit")}
                      >
                        {copiedField === "cred-username" ? (
                          <CheckCircle className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {/* Password */}
                    <div className="flex items-center gap-2 bg-card dark:bg-emerald-900/30 rounded-xl px-4 py-3 border border-emerald-200 dark:border-emerald-700">
                      <span
                        className="text-sm text-muted-foreground min-w-[60px]"
                        style={isUrdu ? urdu : undefined}
                      >
                        {t("exams.examinerPasswordLabel")}
                      </span>
                      <code
                        className="text-base font-mono font-bold flex-1"
                        dir="ltr"
                      >
                        {newCredentials.password}
                      </code>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            newCredentials.password,
                            "cred-password"
                          )
                        }
                        className="p-1 hover:text-primary transition-colors"
                        aria-label={t("common.edit")}
                      >
                        {copiedField === "cred-password" ? (
                          <CheckCircle className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <p
                    className="text-xs text-amber-600 dark:text-amber-400"
                    style={isUrdu ? urdu : undefined}
                  >
                    <AlertTriangle className="h-3 w-3 inline ml-1" />
                    {t("exams.examinerExpiry")}
                  </p>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button
                    onClick={() => {
                      setShowExaminerDialog(false);
                      setNewCredentials(null);
                    }}
                    className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm gap-1.5"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("common.save")}
                  </Button>
                  {newCredentials.phone && (
                    <Button
                      variant="outline"
                      onClick={() => openWhatsApp(newCredentials.phone, newCredentials.username, newCredentials.password)}
                      className="gap-1.5 text-green-600 border-green-300 hover:bg-green-50 dark:text-green-400 dark:border-green-700 dark:hover:bg-green-900/20 rounded-xl"
                      style={isUrdu ? urdu : undefined}
                    >
                      <MessageCircle className="h-4 w-4" />
                      {t("exams.sendWhatsApp")}
                    </Button>
                  )}
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ═══ Delete Confirmation Dialog ═══ */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle style={isUrdu ? urdu : undefined}>
                {t("exams.examDeleteError")}
              </AlertDialogTitle>
              <AlertDialogDescription style={isUrdu ? urdu : undefined}>
                {t("exams.examDeleteError")} &ldquo;{deleteExamTitle}&rdquo;
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0">
              <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteLoading} className="rounded-xl">
                {t("common.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteExam}
                disabled={deleteLoading}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 rounded-xl"
                style={isUrdu ? urdu : undefined}
              >
                {deleteLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {t("common.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ═══ Delete Examiner Confirmation Dialog ═══ */}
        <AlertDialog open={showDeleteExaminerDialog} onOpenChange={setShowDeleteExaminerDialog}>
          <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle style={isUrdu ? urdu : undefined}>
                {t("exams.deleteExaminer")}
              </AlertDialogTitle>
              <AlertDialogDescription style={isUrdu ? urdu : undefined}>
                {t("exams.deleteExaminerConfirm")}
                {deleteExaminerName && (
                  <span className="font-bold block mt-1">&ldquo;{deleteExaminerName}&rdquo;</span>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0">
              <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteExaminerLoading} className="rounded-xl">
                {t("common.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteExaminer}
                disabled={deleteExaminerLoading}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 rounded-xl"
                style={isUrdu ? urdu : undefined}
              >
                {deleteExaminerLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {t("common.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // EXAMS GRID VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title & New Exam Button ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <FileCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {t("exams.title")}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {t("exams.subtitle")}
            </p>
          </div>
        </div>
        {(role === "NAZIM" || role === "ADMIN") && (
          <Button
            className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30"
            onClick={() => {
              resetNewExamForm();
              setShowNewExamDialog(true);
            }}
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {t("exams.newExam")}
          </Button>
        )}
      </div>

      {/* ── Quick Stats ── */}
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/30 dark:to-emerald-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15">
              <FileCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-emerald-700/70 dark:text-emerald-400/70" style={isUrdu ? urdu : undefined}>{t("exams.totalExams")}</p>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{exams.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-teal-50 to-teal-100/50 dark:from-teal-950/30 dark:to-teal-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15">
              <GraduationCap className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-700/70 dark:text-teal-400/70" style={isUrdu ? urdu : undefined}>{t("exams.activeExams")}</p>
              <p className="text-xl font-bold text-teal-700 dark:text-teal-300">{exams.filter((e) => e.isActive).length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-amber-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
              <Calendar className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-700/70 dark:text-amber-400/70" style={isUrdu ? urdu : undefined}>{t("exams.latestExam")}</p>
              <p className="text-sm font-bold text-amber-700 dark:text-amber-300" dir="ltr">
                {exams.length > 0
                  ? new Date(exams.reduce((latest, e) => new Date(e.date) > new Date(latest.date) ? e : latest).date).toLocaleDateString(isUrdu ? "ur-PK" : "en-US", { month: "short", day: "numeric" })
                  : "—"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Exams Grid ── */}
      {exams.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <FileCheck className="h-7 w-7 text-muted-foreground/70" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              {t("exams.noExams")}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {t("exams.noExams")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => {
            const hasResults = (exam.results?.length || 0) > 0;
            const examDate = new Date(exam.date);
            const isPast = examDate < new Date();
            const statusLabel = hasResults
              ? t("exams.examUpdated")
              : isPast
                ? t("exams.examTitle")
                : t("exams.newExam");
            const statusColor = hasResults
              ? "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
              : isPast
                ? "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700"
                : "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-700";

            return (
              <Card
                key={exam.id}
                className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                onClick={() => setSelectedExamId(exam.id)}
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3
                        className="font-bold text-base truncate group-hover:text-primary transition-colors"
                        style={isUrdu ? urdu : undefined}
                      >
                        {exam.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span
                          className="text-sm text-muted-foreground"
                          dir="ltr"
                        >
                          {examDate.toLocaleDateString("ur-PK")}
                        </span>
                      </div>
                    </div>
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive rounded-lg"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDeleteDialog(exam);
                        }}
                        aria-label={t("common.delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <Badge variant="outline" className={`rounded-lg ${statusColor}`} style={isUrdu ? urdu : undefined}>
                      {statusLabel}
                    </Badge>
                    <span style={isUrdu ? urdu : undefined} className="text-muted-foreground">
                      {exam.totalMarks} {t("exams.totalMarks")}
                    </span>
                  </div>

                  <Separator />

                  {/* ── Assigned Classes ── */}
                  <div>
                    <p
                      className="text-xs font-medium text-muted-foreground mb-1.5"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("exams.selectClasses")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {exam.classes.map((ec) => (
                        <Badge
                          key={ec.id}
                          variant="secondary"
                          className="rounded-lg text-xs"
                          style={isUrdu ? urdu : undefined}
                        >
                          {ec.class.name}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* ── Examiners count ── */}
                  {exam.examiners.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                        {exam.examiners.length} {t("exams.examiner")}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ═══ New Exam Dialog ═══ */}
      <Dialog open={showNewExamDialog} onOpenChange={setShowNewExamDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("exams.newExam")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("exams.examCreateError")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* ── Exam Title ── */}
            <div className="space-y-2">
              <Label htmlFor="exam-title" style={isUrdu ? urdu : undefined}>
                {t("exams.examTitle")} <span className="text-red-500 dark:text-red-400">*</span>
              </Label>
              <Input
                id="exam-title"
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("exams.examTitle")}
                className="rounded-xl h-10"
              />
            </div>

            {/* ── Date & Total Marks ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
              <div className="space-y-2">
                <Label htmlFor="exam-date" style={isUrdu ? urdu : undefined}>
                  {t("exams.examDate")}
                </Label>
                <Input
                  id="exam-date"
                  type="date"
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                  dir="ltr"
                  className="text-right rounded-xl h-10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exam-total-marks" style={isUrdu ? urdu : undefined}>
                  {t("exams.totalMarks")}
                </Label>
                <Input
                  id="exam-total-marks"
                  type="number"
                  min={1}
                  value={newExamTotalMarks}
                  onChange={(e) =>
                    setNewExamTotalMarks(Number(e.target.value) || 0)
                  }
                  dir="ltr"
                  className="text-right rounded-xl h-10"
                />
              </div>
            </div>

            {/* ── Classes ── */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>
                {t("exams.selectClasses")} <span className="text-red-500 dark:text-red-400">*</span>
              </Label>
              <div className="space-y-2 max-h-40 overflow-y-auto rounded-xl border p-3">
                {classes.length === 0 ? (
                  <p className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
                    {t("exams.noExams")}
                  </p>
                ) : (
                  classes.map((cls) => (
                    <label
                      key={cls.id}
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedClassIds.includes(cls.id)}
                        onCheckedChange={() => toggleClassSelection(cls.id)}
                      />
                      <span style={isUrdu ? urdu : undefined} className="text-sm">
                        {cls.name}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* ── Marking Schema ── */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label style={isUrdu ? urdu : undefined}>{t("exams.categories")}</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 h-8 text-xs rounded-xl"
                  onClick={addCategory}
                  style={isUrdu ? urdu : undefined}
                >
                  <Plus className="h-3 w-3" />
                  {t("exams.addCategory")}
                </Button>
              </div>

              {categories.map((cat, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={cat.name}
                    onChange={(e) =>
                      updateCategory(idx, "name", e.target.value)
                    }
                    style={isUrdu ? urdu : undefined}
                    placeholder={t("exams.categoryName")}
                    className="flex-1 rounded-xl h-10"
                  />
                  <Input
                    type="number"
                    min={0}
                    value={cat.totalMarks || ""}
                    onChange={(e) =>
                      updateCategory(
                        idx,
                        "totalMarks",
                        Number(e.target.value) || 0
                      )
                    }
                    placeholder={t("exams.totalMarks")}
                    dir="ltr"
                    className="w-24 text-right rounded-xl h-10"
                  />
                  {categories.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0 rounded-xl"
                      onClick={() => removeCategory(idx)}
                      aria-label={t("common.delete")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}

              {/* ── Validation message ── */}
              <div
                className={`flex items-center justify-between text-sm rounded-xl px-4 py-2.5 ${
                  categoryMatch
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400"
                    : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                }`}
                style={isUrdu ? urdu : undefined}
              >
                <span>
                  {t("exams.categories")}: {categoryTotal} / {t("exams.totalMarks")}:{" "}
                  {newExamTotalMarks}
                </span>
                <span>
                  {categoryMatch ? "✓" : "✗"}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowNewExamDialog(false)}
              style={isUrdu ? urdu : undefined}
              className="rounded-xl"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreateExam}
              disabled={newExamLoading}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {newExamLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("exams.createExam")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation Dialog ═══ */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("exams.examDeleteError")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {t("exams.examDeleteError")} &ldquo;{deleteExamTitle}&rdquo;
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteLoading} className="rounded-xl">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteExam}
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
