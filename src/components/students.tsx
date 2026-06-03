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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  GraduationCap,
  MessageCircle,
  MapPin,
  Calendar,
  User,
  Users,
  BookOpen,
  ArrowLeftRight,
  Loader2,
  Hash,
  Clock,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { isValidRollNumber } from "@/lib/roll-number";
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
  teachers?: { teacher: { id: string; name: string } }[];
}

interface StudentInfo {
  id: string;
  name: string;
  fatherName: string;
  rollNumber: string;
  dateOfBirth?: string | null;
  admissionDate: string;
  fatherWhatsapp?: string | null;
  homeAddress?: string | null;
  currentClassId: string;
  madrasaId: string;
  isActive: boolean;
  currentClass: ClassOption;
}

interface ClassHistoryEntry {
  id: string;
  classId: string;
  fromDate: string;
  toDate?: string | null;
  class: ClassOption;
}

interface StudentDetail extends StudentInfo {
  classHistory: ClassHistoryEntry[];
  currentClass: ClassOption & {
    teachers?: { teacher: { id: string; name: string } }[];
  };
}

// ─── Form data type ─────────────────────────────────────────
interface StudentFormData {
  name: string;
  fatherName: string;
  dateOfBirth: string;
  admissionDate: string;
  fatherWhatsapp: string;
  homeAddress: string;
  currentClassId: string;
  rollNumberMode: "auto" | "manual";
  manualRollNumber: string;
}

const emptyForm = (): StudentFormData => ({
  name: "",
  fatherName: "",
  dateOfBirth: "",
  admissionDate: new Date().toISOString().split("T")[0],
  fatherWhatsapp: "",
  homeAddress: "",
  currentClassId: "",
  rollNumberMode: "auto",
  manualRollNumber: "",
});

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function StudentsSkeleton() {
  const { dir } = useTranslation();
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-36" />
      </div>
      <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-0">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4 border-b last:border-0">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// STUDENT FORM DIALOG
// ═══════════════════════════════════════════════════════════════
function StudentFormDialog({
  open,
  onOpenChange,
  title,
  description,
  formData,
  setFormData,
  classes,
  onSubmit,
  loading,
  submitLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  formData: StudentFormData;
  setFormData: (data: StudentFormData) => void;
  classes: ClassOption[];
  onSubmit: () => void;
  loading: boolean;
  submitLabel: string;
}) {
  const { t, dir, isUrdu } = useTranslation();
  const update = (key: keyof StudentFormData, value: string) =>
    setFormData({ ...formData, [key]: value });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={dir} className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle style={isUrdu ? urdu : undefined}>{title}</DialogTitle>
          <DialogDescription style={isUrdu ? urdu : undefined}>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="student-name" style={isUrdu ? urdu : undefined}>
              {t("students.studentName")} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="student-name"
              value={formData.name}
              onChange={(e) => update("name", e.target.value)}
              style={isUrdu ? urdu : undefined}
              className="rounded-lg"
              placeholder={t("students.studentNamePlaceholder")}
            />
          </div>

          {/* Father Name */}
          <div className="space-y-2">
            <Label htmlFor="father-name" style={isUrdu ? urdu : undefined}>
              {t("students.fatherName")} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="father-name"
              value={formData.fatherName}
              onChange={(e) => update("fatherName", e.target.value)}
              style={isUrdu ? urdu : undefined}
              className="rounded-lg"
              placeholder={t("students.fatherNamePlaceholder")}
            />
          </div>

          {/* Date of Birth */}
          <div className="space-y-2">
            <Label htmlFor="dob" style={isUrdu ? urdu : undefined}>
              {t("students.dateOfBirth")}
            </Label>
            <Input
              id="dob"
              type="date"
              value={formData.dateOfBirth}
              onChange={(e) => update("dateOfBirth", e.target.value)}
              className="dir-ltr rounded-lg"
              dir="ltr"
            />
          </div>

          {/* Admission Date */}
          <div className="space-y-2">
            <Label htmlFor="admission-date" style={isUrdu ? urdu : undefined}>
              {t("students.admissionDate")}
            </Label>
            <Input
              id="admission-date"
              type="date"
              value={formData.admissionDate}
              onChange={(e) => update("admissionDate", e.target.value)}
              className="dir-ltr rounded-lg"
              dir="ltr"
            />
          </div>

          {/* Roll Number Mode */}
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>
              {t("students.rollNumber")} <span className="text-destructive">*</span>
            </Label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, rollNumberMode: "auto", manualRollNumber: "" })}
                className={`flex items-center justify-center h-8 px-3 rounded-lg text-xs font-bold transition-all duration-200 ${
                  formData.rollNumberMode === "auto"
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                    : "bg-muted/40 text-muted-foreground/60 hover:bg-muted/70 hover:text-muted-foreground"
                }`}
                style={isUrdu ? urdu : undefined}
              >
                {t("students.autoRoll")}
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, rollNumberMode: "manual" })}
                className={`flex items-center justify-center h-8 px-3 rounded-lg text-xs font-bold transition-all duration-200 ${
                  formData.rollNumberMode === "manual"
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                    : "bg-muted/40 text-muted-foreground/60 hover:bg-muted/70 hover:text-muted-foreground"
                }`}
                style={isUrdu ? urdu : undefined}
              >
                {t("students.manualRoll")}
              </button>
            </div>
            {formData.rollNumberMode === "auto" && (
              <p className="text-[11px] text-muted-foreground/60 leading-relaxed" style={isUrdu ? urdu : undefined}>
                {t("students.autoRollHint")}
              </p>
            )}
            {formData.rollNumberMode === "manual" && (
              <div className="space-y-1.5">
                <Input
                  value={formData.manualRollNumber}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    update("manualRollNumber", val);
                  }}
                  placeholder={t("students.manualRollPlaceholder")}
                  className="font-mono tracking-wider rounded-lg"
                  dir="ltr"
                  maxLength={7}
                />
                <p className="text-[11px] text-muted-foreground/60 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("students.manualRollHint")}
                </p>
              </div>
            )}
          </div>

          {/* Father WhatsApp */}
          <div className="space-y-2">
            <Label htmlFor="whatsapp" style={isUrdu ? urdu : undefined}>
              {t("students.fatherWhatsapp")}
            </Label>
            <Input
              id="whatsapp"
              type="tel"
              value={formData.fatherWhatsapp}
              onChange={(e) => update("fatherWhatsapp", e.target.value)}
              placeholder="03XX-XXXXXXX"
              dir="ltr"
              className="text-left rounded-lg"
            />
          </div>

          {/* Address */}
          <div className="space-y-2">
            <Label htmlFor="address" style={isUrdu ? urdu : undefined}>
              {t("students.address")}
            </Label>
            <Textarea
              id="address"
              value={formData.homeAddress}
              onChange={(e) => update("homeAddress", e.target.value)}
              style={isUrdu ? urdu : undefined}
              className="rounded-lg"
              placeholder={t("students.fullAddress")}
              rows={2}
            />
          </div>

          {/* Class */}
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>
              {t("students.className")} <span className="text-destructive">*</span>
            </Label>
            <Select
              value={formData.currentClassId}
              onValueChange={(val) => update("currentClassId", val)}
            >
              <SelectTrigger className="w-full rounded-lg" style={isUrdu ? urdu : undefined}>
                <SelectValue placeholder={t("students.selectClass")} />
              </SelectTrigger>
              <SelectContent>
                {classes.length === 0 ? (
                  <SelectItem value="__none" disabled>
                    {t("students.noClass")}
                  </SelectItem>
                ) : (
                  classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-lg"
            style={isUrdu ? urdu : undefined}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={onSubmit}
            disabled={
              loading ||
              !formData.name.trim() ||
              !formData.fatherName.trim() ||
              !formData.currentClassId ||
              formData.currentClassId === "__none" ||
              (formData.rollNumberMode === "manual" && !isValidRollNumber(formData.manualRollNumber))
            }
            className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
            style={isUrdu ? urdu : undefined}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════
// STUDENT MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function StudentManagement() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const role = user?.role || "";

  // ── State ──
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClassId, setFilterClassId] = useState<string>("all");

  // ── Selected student detail ──
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );
  const [studentDetail, setStudentDetail] = useState<StudentDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);

  // ── Dialog states ──
  const [showNewStudentDialog, setShowNewStudentDialog] = useState(false);
  const [newForm, setNewForm] = useState<StudentFormData>(emptyForm());
  const [newLoading, setNewLoading] = useState(false);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editForm, setEditForm] = useState<StudentFormData>(emptyForm());
  const [editLoading, setEditLoading] = useState(false);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteStudentId, setDeleteStudentId] = useState("");
  const [deleteStudentName, setDeleteStudentName] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [transferClassId, setTransferClassId] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);

  // ── Fetch students ──
  const fetchStudents = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ students: StudentInfo[] }>(
        `/api/students?madrasaId=${madrasaId}&isActive=true`,
        { madrasaId }
      );
      setStudents(data.students || []);
    } catch {
      toast({
        title: t("students.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, t]);

  // ── Fetch classes ──
  const fetchClasses = useCallback(async () => {
    if (!madrasaId) return;
    try {
      const { data } = await cachedFetch<{ classes: any[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId });
      setClasses(
        (data.classes || []).map((c: any) => ({
          id: c.id,
          name: c.name,
        }))
      );
    } catch {
      toast({
        title: t("students.classesLoadError"),
        variant: "destructive",
      });
    }
  }, [madrasaId, t]);

  useEffect(() => {
    fetchStudents();
    fetchClasses();
  }, [fetchStudents, fetchClasses]);

  const [detailError, setDetailError] = useState(false);

  // ── Fetch student detail ──
  const fetchStudentDetail = useCallback(async (studentId: string) => {
    setDetailLoading(true);
    setDetailError(false);
    setStudentDetail(null);
    try {
      const res = await fetch(`/api/students/${studentId}`);
      if (!res.ok) throw new Error("Failed to fetch student");
      const data = await res.json();
      setStudentDetail(data.student);
    } catch {
      setDetailError(true);
      toast({
        title: t("students.detailLoadError"),
        variant: "destructive",
      });
    } finally {
      setDetailLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (selectedStudentId) {
      fetchStudentDetail(selectedStudentId);
    } else {
      setStudentDetail(null);
      setDetailError(false);
    }
  }, [selectedStudentId, fetchStudentDetail]);

  // ── Create new student ──
  const handleCreateStudent = async () => {
    if (!newForm.name.trim() || !newForm.fatherName.trim() || !newForm.currentClassId) {
      toast({
        title: t("students.nameRequired"),
        variant: "destructive",
      });
      return;
    }
    if (newForm.rollNumberMode === "manual" && !isValidRollNumber(newForm.manualRollNumber)) {
      toast({ title: t("students.invalidRollFormat"), variant: "destructive" });
      return;
    }
    setNewLoading(true);
    try {
      const res = await queuedFetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newForm.name.trim(),
          fatherName: newForm.fatherName.trim(),
          dateOfBirth: newForm.dateOfBirth || null,
          admissionDate: newForm.admissionDate || null,
          fatherWhatsapp: newForm.fatherWhatsapp || null,
          homeAddress: newForm.homeAddress || null,
          currentClassId: newForm.currentClassId,
          madrasaId,
          rollNumberMode: newForm.rollNumberMode,
          manualRollNumber: newForm.rollNumberMode === "manual" ? newForm.manualRollNumber : undefined,
        }),
      }, {
        invalidatePatterns: ["/api/students", "/api/classes"],
        madrasaId,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("students.studentAddedSuccess") });
      setShowNewStudentDialog(false);
      setNewForm(emptyForm());
      fetchStudents();
    } catch (err: any) {
      toast({
        title: err.message || t("students.studentAddError"),
        variant: "destructive",
      });
    } finally {
      setNewLoading(false);
    }
  };

  // ── Edit student ──
  const handleEditStudent = async () => {
    if (!editForm.name.trim() || !editForm.fatherName.trim() || !editForm.currentClassId) {
      toast({
        title: t("students.nameRequired"),
        variant: "destructive",
      });
      return;
    }
    setEditLoading(true);
    try {
      const res = await queuedFetch(`/api/students/${selectedStudentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          fatherName: editForm.fatherName.trim(),
          dateOfBirth: editForm.dateOfBirth || null,
          admissionDate: editForm.admissionDate || null,
          fatherWhatsapp: editForm.fatherWhatsapp || null,
          homeAddress: editForm.homeAddress || null,
        }),
      }, {
        invalidatePatterns: ["/api/students", "/api/classes"],
        madrasaId,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("students.studentUpdatedSuccess") });
      setShowEditDialog(false);
      fetchStudents();
      if (selectedStudentId) fetchStudentDetail(selectedStudentId);
    } catch (err: any) {
      toast({
        title: err.message || t("students.studentUpdateError"),
        variant: "destructive",
      });
    } finally {
      setEditLoading(false);
    }
  };

  // ── Delete student (soft) ──
  const handleDeleteStudent = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch(`/api/students/${deleteStudentId}`, {
        method: "DELETE",
      }, {
        invalidatePatterns: ["/api/students", "/api/classes"],
        madrasaId,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("students.studentDeactivated") });
      setShowDeleteDialog(false);
      if (selectedStudentId === deleteStudentId) {
        setSelectedStudentId(null);
      }
      fetchStudents();
    } catch (err: any) {
      toast({
        title: err.message || t("students.studentDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Transfer class ──
  const handleTransferClass = async () => {
    if (!transferClassId) {
      toast({ title: t("students.selectClass"), variant: "destructive" });
      return;
    }
    if (transferClassId === studentDetail?.currentClassId) {
      toast({
        title: t("students.alreadyInClass"),
        variant: "destructive",
      });
      return;
    }
    setTransferLoading(true);
    try {
      const res = await queuedFetch(`/api/students/${selectedStudentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentClassId: transferClassId }),
      }, {
        invalidatePatterns: ["/api/students", "/api/classes"],
        madrasaId,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("students.transferSuccess") });
      setShowTransferDialog(false);
      setTransferClassId("");
      fetchStudents();
      if (selectedStudentId) fetchStudentDetail(selectedStudentId);
    } catch (err: any) {
      toast({
        title: err.message || t("students.transferError"),
        variant: "destructive",
      });
    } finally {
      setTransferLoading(false);
    }
  };

  // ── Open edit dialog ──
  const openEditDialog = (student: StudentInfo | StudentDetail) => {
    setEditForm({
      name: student.name,
      fatherName: student.fatherName,
      dateOfBirth: student.dateOfBirth
        ? new Date(student.dateOfBirth).toISOString().split("T")[0]
        : "",
      admissionDate: student.admissionDate
        ? new Date(student.admissionDate).toISOString().split("T")[0]
        : "",
      fatherWhatsapp: student.fatherWhatsapp || "",
      homeAddress: student.homeAddress || "",
      currentClassId: student.currentClassId,
    });
    setShowEditDialog(true);
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (student: StudentInfo) => {
    setDeleteStudentId(student.id);
    setDeleteStudentName(student.name);
    setShowDeleteDialog(true);
  };

  // ── Open transfer dialog ──
  const openTransferDialog = () => {
    if (studentDetail) {
      setTransferClassId(studentDetail.currentClassId);
    }
    setShowTransferDialog(true);
  };

  // ── Filtered students ──
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      !searchQuery ||
      s.name.includes(searchQuery) ||
      s.fatherName.includes(searchQuery);
    const matchesClass =
      filterClassId === "all" || s.currentClassId === filterClassId;
    return matchesSearch && matchesClass;
  });

  // ── Can manage students ──
  const canManage = role === "NAZIM" || role === "ADMIN";
  const canEdit = role === "NAZIM" || role === "ADMIN";

  // ── Loading ──
  if (loading) return <StudentsSkeleton />;

  // ═══════════════════════════════════════════════════════════
  // STUDENTS TABLE VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title & New Student Button ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20">
            <GraduationCap className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
            {t("students.management")}
          </h1>
        </div>
        {canEdit && (
          <Button
            className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
            onClick={() => {
              setNewForm(emptyForm());
              setShowNewStudentDialog(true);
            }}
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {t("students.newStudent")}
          </Button>
        )}
      </div>

      {/* ── Search & Filter ── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("students.searchPlaceholder")}
            className="pr-9 rounded-lg"
            style={isUrdu ? urdu : undefined}
          />
        </div>
        <Select value={filterClassId} onValueChange={setFilterClassId}>
          <SelectTrigger className="w-full sm:w-[200px] rounded-lg" style={isUrdu ? urdu : undefined}>
            <SelectValue placeholder={t("students.className")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("students.allClasses")}</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Students Table ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-0">
          {filteredStudents.length === 0 ? (
            <div className="py-16 text-center" style={isUrdu ? urdu : undefined}>
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
                <GraduationCap className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-lg font-medium text-muted-foreground">
                {t("students.noStudents")}
              </p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                {searchQuery || filterClassId !== "all"
                  ? t("students.searchPlaceholder")
                  : t("students.addStudentHint")}
              </p>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("students.rollNumber")}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("common.name")}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("students.fatherName")}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("students.className")}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("common.phone")}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {t("common.action")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((s, i) => (
                    <TableRow
                      key={s.id}
                      className={`cursor-pointer transition-colors ${
                        i % 2 === 1
                          ? "bg-muted/10 hover:bg-muted/20"
                          : "hover:bg-muted/20"
                      }`}
                      onClick={() => setSelectedStudentId(s.id)}
                    >
                      <TableCell dir="ltr" className="text-center text-sm font-mono font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                        {s.rollNumber || "—"}
                      </TableCell>
                      <TableCell style={isUrdu ? urdu : undefined} className="font-medium">
                        {s.name}
                      </TableCell>
                      <TableCell style={isUrdu ? urdu : undefined}>{s.fatherName}</TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                          style={isUrdu ? urdu : undefined}
                        >
                          {s.currentClass?.name || "—"}
                        </Badge>
                      </TableCell>
                      <TableCell
                        style={isUrdu ? urdu : undefined}
                        dir="ltr"
                        className="text-right text-sm"
                      >
                        {s.fatherWhatsapp || "—"}
                      </TableCell>
                      <TableCell>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-muted"
                              onClick={() => openEditDialog(s)}
                              aria-label={t("common.edit")}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => openDeleteDialog(s)}
                              aria-label={t("common.delete")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Count ── */}
      <div className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
        {t("common.total")} {filteredStudents.length} {t("common.student")}
        {filterClassId !== "all" || searchQuery
          ? ` (${students.length})`
          : ""}
      </div>

      {/* ═══ New Student Dialog ═══ */}
      <StudentFormDialog
        open={showNewStudentDialog}
        onOpenChange={setShowNewStudentDialog}
        title={t("students.addStudentTitle")}
        description={t("students.addStudentDesc")}
        formData={newForm}
        setFormData={setNewForm}
        classes={classes}
        onSubmit={handleCreateStudent}
        loading={newLoading}
        submitLabel={t("common.add")}
      />

      {/* ═══ Edit Student Dialog ═══ */}
      <StudentFormDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        title={t("students.editStudentTitle")}
        description={t("students.editStudentDesc")}
        formData={editForm}
        setFormData={setEditForm}
        classes={classes}
        onSubmit={handleEditStudent}
        loading={editLoading}
        submitLabel={t("common.save")}
      />

      {/* ═══ Delete Confirmation Dialog ═══ */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("students.deleteConfirm")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {t("students.deleteMessage", { name: deleteStudentName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteLoading} className="rounded-lg">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteStudent}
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

      {/* ═══ Student Profile Dialog ═══ */}
      <Dialog open={!!selectedStudentId} onOpenChange={(open) => { if (!open) setSelectedStudentId(null); }}>
        <DialogContent dir={dir} className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-0">
          {studentDetail ? (
            <>
              {/* ── Profile Header ── */}
              <div className="bg-gradient-to-bl from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/10 px-6 pt-6 pb-4 border-b border-emerald-100 dark:border-emerald-800/30">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/80 dark:bg-card/80 shadow-sm border border-emerald-200 dark:border-emerald-700">
                    <GraduationCap className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg font-bold text-primary truncate" style={isUrdu ? urdu : undefined}>
                      {studentDetail.name}
                    </h2>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="secondary" className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800">
                        {studentDetail.currentClass?.name || "—"}
                      </Badge>
                      <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold tracking-wider" dir="ltr">
                        {studentDetail.rollNumber || ""}
                      </span>
                    </div>
                  </div>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 rounded-lg border-primary/20 text-primary hover:bg-primary/5 h-8"
                      onClick={() => openEditDialog(studentDetail)}
                      style={isUrdu ? urdu : undefined}
                    >
                      <Pencil className="h-3 w-3" />
                      {t("common.edit")}
                    </Button>
                  )}
                </div>
              </div>

              <div className="p-6 space-y-5">
                  {/* ── Personal Info ── */}
                  <div>
                    <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                      <User className="h-3.5 w-3.5" />
                      {t("students.personalInfo")}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {/* 1. Student Name */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <User className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("common.name")}</p>
                          <p className="text-sm font-medium truncate" style={isUrdu ? urdu : undefined}>{studentDetail.name}</p>
                        </div>
                      </div>
                      {/* 2. Class Name */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex-shrink-0">
                          <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.className")}</p>
                          <p className="text-sm font-medium truncate" style={isUrdu ? urdu : undefined}>{studentDetail.currentClass?.name || "—"}</p>
                        </div>
                      </div>
                      {/* 3. Teacher Name */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <Users className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.teacherName")}</p>
                          <p className="text-sm font-medium truncate" style={isUrdu ? urdu : undefined}>
                            {studentDetail.currentClass?.teachers?.length
                              ? studentDetail.currentClass.teachers.map(ct => ct.teacher.name).join("، ")
                              : "—"}
                          </p>
                        </div>
                      </div>
                      {/* 4. Age */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <Clock className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.age")}</p>
                          <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>
                            {studentDetail.dateOfBirth
                              ? `${Math.floor((Date.now() - new Date(studentDetail.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} ${t("students.years")}`
                              : "—"}
                          </p>
                        </div>
                      </div>
                      {/* 5. Admission Date */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.admissionDate")}</p>
                          <p className="text-sm font-medium" dir="ltr">{studentDetail.admissionDate ? new Date(studentDetail.admissionDate).toLocaleDateString("ur-PK") : "—"}</p>
                        </div>
                      </div>
                      {/* 6. Father's Name */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <Users className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.fatherName")}</p>
                          <p className="text-sm font-medium truncate" style={isUrdu ? urdu : undefined}>{studentDetail.fatherName}</p>
                        </div>
                      </div>
                      {/* 7. Father's Phone */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30 flex-shrink-0">
                          <MessageCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.whatsappNumber")}</p>
                          {studentDetail.fatherWhatsapp ? (
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-medium" dir="ltr">{studentDetail.fatherWhatsapp}</p>
                              <a
                                href={`https://wa.me/${studentDetail.fatherWhatsapp.replace(/[^0-9]/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex h-5 w-5 items-center justify-center rounded-md bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400 dark:hover:bg-green-900/50 transition-colors"
                                onClick={(e) => e.stopPropagation()}
                                aria-label="WhatsApp"
                              >
                                <MessageCircle className="h-3 w-3" />
                              </a>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground/50">—</p>
                          )}
                        </div>
                      </div>
                      {/* 8. Roll Number */}
                      <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex-shrink-0">
                          <Hash className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.rollNumber")}</p>
                          <p className="text-sm font-bold font-mono tracking-wider" dir="ltr">{studentDetail.rollNumber || "—"}</p>
                        </div>
                      </div>
                    </div>
                    {/* 8. Home Address - full width below grid */}
                    {studentDetail.homeAddress && (
                      <div className="flex items-start gap-2.5 rounded-xl bg-muted/30 p-2.5 mt-3">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0 mt-0.5">
                          <MapPin className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.address")}</p>
                          <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>{studentDetail.homeAddress}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ── Class History ── */}
                  <div>
                    <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                      <BookOpen className="h-3.5 w-3.5" />
                      {t("students.classHistory")}
                    </h3>
                    {studentDetail.classHistory.length === 0 ? (
                      <p className="py-4 text-center text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
                        {t("students.noRecord")}
                      </p>
                    ) : (
                      <div className="relative space-y-0">
                        <div className={`absolute ${isUrdu ? "right-[7px]" : "left-[7px]"} top-3 bottom-3 w-0.5 bg-border`} />
                        {studentDetail.classHistory.map((ch) => (
                          <div key={ch.id} className={`flex items-start gap-3 py-2 relative ${isUrdu ? "" : "flex-row"}`}>
                            <div className={`h-4 w-4 rounded-full border-2 flex-shrink-0 mt-0.5 z-10 ${
                              !ch.toDate
                                ? "bg-emerald-500 border-emerald-300 dark:border-emerald-700"
                                : "bg-muted border-muted-foreground/20"
                            }`} />
                            <div className="flex-1 flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                              <span className="font-medium text-sm" style={isUrdu ? urdu : undefined}>{ch.class.name}</span>
                              <div className="text-xs text-muted-foreground flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
                                <span dir="ltr">{new Date(ch.fromDate).toLocaleDateString("ur-PK")}</span>
                                {ch.toDate && (
                                  <>
                                    <span>—</span>
                                    <span dir="ltr">{new Date(ch.toDate).toLocaleDateString("ur-PK")}</span>
                                  </>
                                )}
                                {!ch.toDate && (
                                  <Badge variant="outline" className="text-[10px] rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-700" style={isUrdu ? urdu : undefined}>
                                    {t("common.current")}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ── Actions ── */}
                  {canEdit && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border/50">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-xl border-primary/20 text-primary hover:bg-primary/5 h-8"
                        onClick={openTransferDialog}
                        style={isUrdu ? urdu : undefined}
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        {t("students.changeClass")}
                      </Button>
                      {canManage && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl text-destructive hover:text-destructive border-destructive/20 hover:border-destructive/50 hover:bg-red-50 dark:hover:bg-red-900/20 h-8"
                          onClick={() => openDeleteDialog(studentDetail)}
                          style={isUrdu ? urdu : undefined}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t("common.delete")}
                        </Button>
                      )}
                    </div>
                  )}
              </div>
            </>
          ) : detailError ? (
            <div className="p-8 flex flex-col items-center justify-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 dark:bg-red-900/20">
                <GraduationCap className="h-6 w-6 text-red-400" />
              </div>
              <p className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {t("students.detailLoadError")}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => { if (selectedStudentId) fetchStudentDetail(selectedStudentId); }}
                style={isUrdu ? urdu : undefined}
              >
                {t("common.retry")}
              </Button>
            </div>
          ) : (
            <>
              {/* ── Loading Skeleton Header ── */}
              <div className="bg-gradient-to-bl from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/10 px-6 pt-6 pb-4 border-b border-emerald-100 dark:border-emerald-800/30">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-36 rounded-lg" />
                    <Skeleton className="h-4 w-24 rounded-lg" />
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-5">
                {/* ── Skeleton Personal Info ── */}
                <div>
                  <Skeleton className="h-3 w-24 rounded mb-3" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                  </div>
                  <Skeleton className="h-14 rounded-xl mt-3" />
                </div>
                {/* ── Skeleton Class History ── */}
                <div>
                  <Skeleton className="h-3 w-24 rounded mb-3" />
                  <div className="space-y-2">
                    <Skeleton className="h-10 rounded-lg" />
                    <Skeleton className="h-10 rounded-lg" />
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Transfer Class Dialog ── */}
      <Dialog open={showTransferDialog} onOpenChange={setShowTransferDialog}>
        <DialogContent dir={dir} className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("students.transferClass")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {studentDetail?.name} {t("students.transferStudentClass")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{t("students.selectNewClass")}</Label>
              <Select value={transferClassId} onValueChange={setTransferClassId}>
                <SelectTrigger className="w-full rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue placeholder={t("students.selectClass")} />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowTransferDialog(false)} className="rounded-lg" style={isUrdu ? urdu : undefined}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleTransferClass}
              disabled={transferLoading || !transferClassId || transferClassId === studentDetail?.currentClassId}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {transferLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("common.change")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
