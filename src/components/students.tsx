"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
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
  Download,
  ChevronLeft,
  ChevronRight,
  Archive,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
  FileText,
  BarChart3,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { isValidRollNumber } from "@/lib/roll-number";
import { cachedFetch, queuedFetch } from "@/lib/data-cache";
import StudentProgress from "@/components/student-progress";
import { HifzProgressCard } from "@/components/hifz-progress-card";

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
  feeDiscount?: number;
  currentClassId: string;
  madrasaId: string;
  isActive: boolean;
  exitDate?: string | null;
  lastAcademicRecord?: string | null;
  annualResult?: string | null;
  currentClass: ClassOption;
}

interface StudentSummaryData {
  id: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  admissionDate: string;
  exitDate: string;
  lastClass: string;
  lastAcademicRecord?: string | null;
  annualResult?: string | null;
  totalAttendancePercent: number;
  totalSabaqEntries: number;
  totalSabqiEntries: number;
  totalManzilEntries: number;
  importantNotes?: string | null;
  studentActiveDuration?: string | null;
  archiveDate: string;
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
  feeDiscount?: number;
  exitDate?: string | null;
  lastAcademicRecord?: string | null;
  annualResult?: string | null;
  summary?: StudentSummaryData | null;
}

// ─── Form data type ─────────────────────────────────────────
interface StudentFormData {
  name: string;
  fatherName: string;
  dateOfBirth: string;
  admissionDate: string;
  fatherWhatsapp: string;
  homeAddress: string;
  feeDiscount: string;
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
  feeDiscount: "",
  currentClassId: "",
  rollNumberMode: "auto",
  manualRollNumber: "",
});

// ─── Pagination page number generator ────────────────────────
function generatePageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "ellipsis")[] = [1];
  if (current > 3) pages.push("ellipsis");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push("ellipsis");
  if (pages[pages.length - 1] !== total) pages.push(total);
  return pages;
}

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
      <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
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
                    : "bg-muted/40 text-muted-foreground/80 hover:bg-muted/70 hover:text-muted-foreground"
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
                    : "bg-muted/40 text-muted-foreground/80 hover:bg-muted/70 hover:text-muted-foreground"
                }`}
                style={isUrdu ? urdu : undefined}
              >
                {t("students.manualRoll")}
              </button>
            </div>
            {formData.rollNumberMode === "auto" && (
              <p className="text-[11px] text-muted-foreground/80 leading-relaxed" style={isUrdu ? urdu : undefined}>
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
                <p className="text-[11px] text-muted-foreground/80 leading-relaxed" style={isUrdu ? urdu : undefined}>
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

          {/* Fee Discount */}
          <div className="space-y-2">
            <Label htmlFor="fee-discount" style={isUrdu ? urdu : undefined}>
              {isUrdu ? "فیس ڈسکاؤنٹ (%)" : "Fee Discount (%)"}
            </Label>
            <Input
              id="fee-discount"
              type="number"
              min={0}
              max={100}
              value={formData.feeDiscount}
              onChange={(e) => update("feeDiscount", e.target.value)}
              placeholder="0"
              className="rounded-lg"
              dir="ltr"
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
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(15);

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
  const [editStudentId, setEditStudentId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<StudentFormData>(emptyForm());
  const [editLoading, setEditLoading] = useState(false);

  const [deleteStudentId, setDeleteStudentId] = useState("");
  const [deleteStudentName, setDeleteStudentName] = useState("");

  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [transferClassId, setTransferClassId] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);

  // ── Lifecycle states ──
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [showPermanentDeleteDialog, setShowPermanentDeleteDialog] = useState(false);
  const [showReactivateDialog, setShowReactivateDialog] = useState(false);
  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [showInactiveStudents, setShowInactiveStudents] = useState(false);

  // ── Fetch students ──
  const fetchStudents = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ students: StudentInfo[] }>(
        `/api/students?madrasaId=${madrasaId}${!showInactiveStudents ? '&isActive=true' : ''}`,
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
  }, [madrasaId, t, showInactiveStudents]);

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
  // Use a ref for the toast function to avoid re-creating fetchStudentDetail
  // on every render (which caused an infinite re-fetch loop with HMR / language change)
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const tRef = useRef(t);
  tRef.current = t;

  const fetchStudentDetail = useCallback(async (studentId: string) => {
    setDetailLoading(true);
    setDetailError(false);
    setStudentDetail(null);
    try {
      const res = await fetch(`/api/students/${studentId}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        console.error("Student detail API error:", res.status, errorData);
        throw new Error("Failed to fetch student");
      }
      const data = await res.json();
      if (!data.student) {
        console.error("Student detail API: no student in response", data);
        throw new Error("No student data in response");
      }
      setStudentDetail(data.student);
    } catch (err) {
      console.error("Student detail fetch error:", err);
      setDetailError(true);
      toastRef.current({
        title: tRef.current("students.detailLoadError"),
        variant: "destructive",
      });
    } finally {
      setDetailLoading(false);
    }
  }, []); // stable – no deps that change on every render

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
          feeDiscount: newForm.feeDiscount ? Number(newForm.feeDiscount) : 0,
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
      const res = await queuedFetch(`/api/students/${editStudentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          fatherName: editForm.fatherName.trim(),
          dateOfBirth: editForm.dateOfBirth || null,
          admissionDate: editForm.admissionDate || null,
          fatherWhatsapp: editForm.fatherWhatsapp || null,
          homeAddress: editForm.homeAddress || null,
          feeDiscount: editForm.feeDiscount ? Number(editForm.feeDiscount) : 0,
          currentClassId: editForm.currentClassId,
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
      setEditStudentId(null);
      fetchStudents();
      if (editStudentId) fetchStudentDetail(editStudentId);
    } catch (err: any) {
      toast({
        title: err.message || t("students.studentUpdateError"),
        variant: "destructive",
      });
    } finally {
      setEditLoading(false);
    }
  };

  // ── Archive/Deactivate handler ──
  const handleArchiveStudent = async () => {
    setLifecycleLoading(true);
    try {
      const res = await fetch(`/api/students/${deleteStudentId}/archive`, { method: 'POST' });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error); }
      toast({ title: t("lifecycle.studentArchived") });
      setShowDeactivateDialog(false);
      if (selectedStudentId === deleteStudentId) setSelectedStudentId(null);
      fetchStudents();
    } catch (err: any) {
      toast({ title: err.message || t("lifecycle.archiveError"), variant: "destructive" });
    } finally { setLifecycleLoading(false); }
  };

  // ── Permanent Delete handler ──
  const handlePermanentDelete = async () => {
    setLifecycleLoading(true);
    try {
      const res = await fetch(`/api/students/${deleteStudentId}/permanent-delete`, { method: 'DELETE' });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error); }
      toast({ title: t("lifecycle.studentPermanentlyDeleted") });
      setShowPermanentDeleteDialog(false);
      if (selectedStudentId === deleteStudentId) setSelectedStudentId(null);
      fetchStudents();
    } catch (err: any) {
      toast({ title: err.message || t("lifecycle.permanentDeleteError"), variant: "destructive" });
    } finally { setLifecycleLoading(false); }
  };

  // ── Reactivate handler ──
  const handleReactivate = async () => {
    setLifecycleLoading(true);
    try {
      const res = await fetch(`/api/students/${deleteStudentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: true }),
      });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error); }
      toast({ title: t("lifecycle.studentReactivated") });
      setShowReactivateDialog(false);
      fetchStudents();
      if (selectedStudentId) fetchStudentDetail(selectedStudentId);
    } catch (err: any) {
      toast({ title: err.message || t("lifecycle.reactivateError"), variant: "destructive" });
    } finally { setLifecycleLoading(false); }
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
  // We use a pending state to avoid Radix Dialog overlay conflicts
  // when transitioning from profile dialog to edit dialog
  const [pendingEditStudent, setPendingEditStudent] = useState<StudentInfo | StudentDetail | null>(null);

  // When profile dialog closes and there's a pending edit, open the edit dialog
  useEffect(() => {
    if (!selectedStudentId && pendingEditStudent) {
      setEditStudentId(pendingEditStudent.id);
      setEditForm({
        name: pendingEditStudent.name,
        fatherName: pendingEditStudent.fatherName,
        dateOfBirth: pendingEditStudent.dateOfBirth
          ? new Date(pendingEditStudent.dateOfBirth).toISOString().split("T")[0]
          : "",
        admissionDate: pendingEditStudent.admissionDate
          ? new Date(pendingEditStudent.admissionDate).toISOString().split("T")[0]
          : "",
        fatherWhatsapp: pendingEditStudent.fatherWhatsapp || "",
        homeAddress: pendingEditStudent.homeAddress || "",
        feeDiscount: String(pendingEditStudent.feeDiscount || 0),
        currentClassId: pendingEditStudent.currentClassId,
        rollNumberMode: "auto",
        manualRollNumber: "",
      });
      setShowEditDialog(true);
      setPendingEditStudent(null);
    }
  }, [selectedStudentId, pendingEditStudent]);

  const openEditDialog = (student: StudentInfo | StudentDetail) => {
    setEditStudentId(student.id);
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
      feeDiscount: String(student.feeDiscount || 0),
      currentClassId: student.currentClassId,
      rollNumberMode: "auto",
      manualRollNumber: "",
    });
    // If profile dialog is open, close it first and defer opening edit dialog
    if (selectedStudentId) {
      setPendingEditStudent(student);
      setSelectedStudentId(null);
    } else {
      // No profile dialog open, just open edit dialog directly
      setShowEditDialog(true);
    }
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

  // ── Pagination ──
  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredStudents.length);
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

  // Reset page when search/filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterClassId]);

  // Clamp page when data shrinks
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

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
        <div className="flex items-center gap-2">
          <button
            className="export-btn"
            onClick={() => window.open(`/api/export?madrasaId=${madrasaId}&type=students`, '_blank')}
          >
            <Download className="h-3 w-3" />
            {isUrdu ? "ایکسپورٹ" : "Export"}
          </button>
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
        {/* ── Status Filter Toggle ── */}
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "gap-1.5 rounded-xl h-10 text-xs font-medium border transition-all",
            showInactiveStudents
              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/30"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/30"
          )}
          onClick={() => setShowInactiveStudents(!showInactiveStudents)}
          style={isUrdu ? urdu : undefined}
        >
          {showInactiveStudents ? (
            <>
              <Users className="h-3.5 w-3.5" />
              {isUrdu ? "تمام طلباء" : "All Students"}
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              {isUrdu ? "صرف فعال" : "Active Only"}
            </>
          )}
        </Button>
      </div>

      {filteredStudents.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary" className="rounded-lg bg-emerald-50 text-emerald-700 border-0 dark:bg-emerald-900/20 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
            {filteredStudents.length} {isUrdu ? "طالب علم" : "students"}
          </Badge>
          {(searchQuery || filterClassId !== "all") && (
            <button
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
              onClick={() => { setSearchQuery(""); setFilterClassId("all"); }}
              style={isUrdu ? urdu : undefined}
            >
              {isUrdu ? "فلٹر ہٹائیں" : "Clear filters"}
            </button>
          )}
        </div>
      )}

      {/* ── Students Table ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-0">
          {filteredStudents.length === 0 ? (
            <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
              <CardContent className="p-0">
                <div className="py-16 text-center" style={isUrdu ? urdu : undefined}>
                  <div className="empty-state-icon mb-4">
                    <GraduationCap className="h-8 w-8 text-muted-foreground/70" />
                  </div>
                  <p className="text-lg font-semibold text-foreground/70">
                    {t("students.noStudents")}
                  </p>
                  <p className="text-sm text-muted-foreground/80 mt-1.5 max-w-xs mx-auto">
                    {searchQuery || filterClassId !== "all"
                      ? t("students.searchPlaceholder")
                      : t("students.addStudentHint")}
                  </p>
                  {canEdit && !searchQuery && filterClassId === "all" && (
                    <Button
                      className="mt-4 gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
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
              </CardContent>
            </Card>
          ) : (
            <>
            <div className="max-h-[70vh] overflow-y-auto overflow-x-auto">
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
                  {paginatedStudents.map((s, i) => (
                    <TableRow
                      key={s.id}
                      className={`cursor-pointer transition-all duration-200 ${
                        !s.isActive
                          ? "opacity-60 bg-amber-50/30 dark:bg-amber-900/5 hover:bg-amber-50/50 dark:hover:bg-amber-900/10"
                          : i % 2 === 1
                            ? "bg-muted/5 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10"
                            : "hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10"
                      }`}
                      onClick={() => setSelectedStudentId(s.id)}
                    >
                      <TableCell dir="ltr" className="text-center text-sm font-mono font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                        {s.rollNumber || "—"}
                      </TableCell>
                      <TableCell style={isUrdu ? urdu : undefined} className="font-medium">
                        <div className="flex items-center gap-1.5">
                          {s.name}
                          {!s.isActive && (
                            <Badge className="bg-amber-50 text-amber-700 border-0 text-[10px] px-1.5 py-0 dark:bg-amber-900/20 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                              {t("lifecycle.inactive")}
                            </Badge>
                          )}
                        </div>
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
                          {canEdit && s.isActive && (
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
                          {canManage && s.isActive && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                              onClick={() => {
                                setDeleteStudentId(s.id);
                                setDeleteStudentName(s.name);
                                setShowDeactivateDialog(true);
                              }}
                              aria-label={t("lifecycle.deactivateStudent")}
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canManage && !s.isActive && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                              onClick={() => {
                                setDeleteStudentId(s.id);
                                setDeleteStudentName(s.name);
                                setShowReactivateDialog(true);
                              }}
                              aria-label={t("lifecycle.reactivateStudent")}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canManage && !s.isActive && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => {
                                setDeleteStudentId(s.id);
                                setDeleteStudentName(s.name);
                                setShowPermanentDeleteDialog(true);
                              }}
                              aria-label={t("lifecycle.permanentDelete")}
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
            {/* ── Pagination ── */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/50">
              {/* Showing info */}
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? (
                  <>{filteredStudents.length} طلباء {t("students.of")} {startIndex + 1}–{endIndex}</>
                ) : (
                  <>{t("students.showing")} {startIndex + 1}–{endIndex} {t("students.of")} {filteredStudents.length} students</>
                )}
              </p>
              <div className="flex items-center gap-3">
                {/* Per page selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground whitespace-nowrap" style={isUrdu ? urdu : undefined}>
                    {t("students.perPage")}:
                  </span>
                  <Select value={String(perPage)} onValueChange={(val) => { setPerPage(Number(val)); setCurrentPage(1); }}>
                    <SelectTrigger className="h-7 w-[68px] text-xs rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 15, 25, 50].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {/* Page navigation */}
                {totalPages > 1 && (
                  <Pagination className="mx-0 w-auto">
                    <PaginationContent className="gap-0.5">
                      <PaginationItem>
                        <PaginationLink
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          className={cn(
                            "cursor-pointer h-8 w-8 rounded-lg text-xs",
                            safePage === 1 && "pointer-events-none opacity-40"
                          )}
                          aria-label={t("students.prev")}
                        >
                          {isUrdu ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                        </PaginationLink>
                      </PaginationItem>
                      {generatePageNumbers(safePage, totalPages).map((page, idx) => (
                        page === "ellipsis" ? (
                          <PaginationItem key={`ellipsis-${idx}`}>
                            <PaginationEllipsis className="h-8 w-8" />
                          </PaginationItem>
                        ) : (
                          <PaginationItem key={page}>
                            <PaginationLink
                              onClick={() => setCurrentPage(page)}
                              isActive={safePage === page}
                              className={cn(
                                "cursor-pointer h-8 w-8 rounded-lg text-xs",
                                safePage === page && "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                              )}
                            >
                              {page}
                            </PaginationLink>
                          </PaginationItem>
                        )
                      ))}
                      <PaginationItem>
                        <PaginationLink
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          className={cn(
                            "cursor-pointer h-8 w-8 rounded-lg text-xs",
                            safePage === totalPages && "pointer-events-none opacity-40"
                          )}
                          aria-label={t("students.next")}
                        >
                          {isUrdu ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </PaginationLink>
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                )}
              </div>
            </div>
            </>
          )}
        </CardContent>
      </Card>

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

      {/* ═══ Deactivation Confirmation Dialog (ADMIN) ═══ */}
      <AlertDialog open={showDeactivateDialog} onOpenChange={setShowDeactivateDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2" style={isUrdu ? urdu : undefined}>
              <Archive className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              {t("lifecycle.deactivateStudent")}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-1" style={isUrdu ? urdu : undefined}>
                <p className="text-sm">{t("lifecycle.deactivateMessage")}</p>
                <div className="rounded-xl bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200/60 dark:border-amber-800/40 p-3">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-2">{t("lifecycle.deactivateActionsTitle")}</p>
                  <ul className="space-y-1 text-xs text-amber-700/80 dark:text-amber-400/80">
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.deactivateAction1")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.deactivateAction2")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.deactivateAction3")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.deactivateAction4")}</li>
                    <li className="flex items-start gap-1.5 text-red-600 dark:text-red-400"><span className="mt-1">•</span>{t("lifecycle.deactivateAction5")}</li>
                    <li className="flex items-start gap-1.5 text-red-600 dark:text-red-400"><span className="mt-1">•</span>{t("lifecycle.deactivateAction6")}</li>
                    <li className="flex items-start gap-1.5 text-red-600 dark:text-red-400"><span className="mt-1">•</span>{t("lifecycle.deactivateAction7")}</li>
                  </ul>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-900/10 p-2.5 border border-red-200/60 dark:border-red-800/40">
                  <AlertTriangle className="h-4 w-4 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-red-700 dark:text-red-400">{t("lifecycle.deactivateWarning")}</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={lifecycleLoading} className="rounded-lg">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchiveStudent}
              disabled={lifecycleLoading}
              className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
            >
              {lifecycleLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <Archive className="h-3.5 w-3.5" />
              {t("lifecycle.confirmArchive")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ═══ Permanent Delete Confirmation Dialog (ADMIN) ═══ */}
      <AlertDialog open={showPermanentDeleteDialog} onOpenChange={setShowPermanentDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive" style={isUrdu ? urdu : undefined}>
              <AlertTriangle className="h-5 w-5" />
              {t("lifecycle.permanentDelete")}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-1" style={isUrdu ? urdu : undefined}>
                <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-900/10 p-2.5 border border-red-200/60 dark:border-red-800/40">
                  <AlertTriangle className="h-4 w-4 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-red-700 dark:text-red-400">{t("lifecycle.permanentDeleteWarning")}</p>
                </div>
                <div className="rounded-xl bg-muted/30 p-3 border border-border/50">
                  <p className="text-xs font-semibold text-foreground/80 mb-2">{t("lifecycle.permanentDeleteDataTitle")}</p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData1")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData2")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData3")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData4")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData5")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData6")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData7")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData8")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData9")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData10")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData11")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData12")}</li>
                    <li className="flex items-start gap-1.5"><span className="mt-1">•</span>{t("lifecycle.permanentDeleteData13")}</li>
                  </ul>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={lifecycleLoading} className="rounded-lg">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePermanentDelete}
              disabled={lifecycleLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
            >
              {lifecycleLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <Trash2 className="h-3.5 w-3.5" />
              {t("lifecycle.confirmPermanentDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ═══ Reactivate Confirmation Dialog (ADMIN) ═══ */}
      <AlertDialog open={showReactivateDialog} onOpenChange={setShowReactivateDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
              <RotateCcw className="h-5 w-5" />
              {t("lifecycle.reactivateStudent")}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-1" style={isUrdu ? urdu : undefined}>
                <p className="text-sm">{t("lifecycle.reactivateConfirm")}</p>
                <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/10 p-2.5 border border-amber-200/60 dark:border-amber-800/40">
                  <AlertTriangle className="h-4 w-4 text-amber-500 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{t("lifecycle.reactivateNote")}</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={lifecycleLoading} className="rounded-lg">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReactivate}
              disabled={lifecycleLoading}
              className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
            >
              {lifecycleLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <RotateCcw className="h-3.5 w-3.5" />
              {t("lifecycle.reactivateStudent")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ═══ Student Profile Dialog ═══ */}
      <Dialog open={!!selectedStudentId} onOpenChange={(open) => { if (!open) setSelectedStudentId(null); }}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-0 gap-0">
          {/* Accessible title - visually hidden but required for a11y */}
          <DialogTitle className="sr-only" style={isUrdu ? urdu : undefined}>
            {studentDetail ? studentDetail.name : t("students.studentName")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("students.personalInfo")}
          </DialogDescription>

          {studentDetail ? (
            <div>
              {/* ── Profile Header ── */}
              <div className={`px-6 pt-6 pb-4 border-b ${
                studentDetail.isActive
                  ? "bg-gradient-to-bl from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/10 border-emerald-200/60 dark:border-emerald-800/30"
                  : "bg-gradient-to-bl from-amber-50 to-amber-100/50 dark:from-amber-900/20 dark:to-amber-800/10 border-amber-200/60 dark:border-amber-800/30"
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-xl shadow-sm border ${
                    studentDetail.isActive
                      ? "bg-white/80 dark:bg-card/80 border-emerald-200 dark:border-emerald-700"
                      : "bg-white/80 dark:bg-card/80 border-amber-200 dark:border-amber-700"
                  }`}>
                    <GraduationCap className={`h-7 w-7 ${studentDetail.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg font-bold text-primary truncate" style={isUrdu ? urdu : undefined}>
                      {studentDetail.name}
                    </h2>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className={`text-xs rounded-lg ${
                        studentDetail.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800"
                      }`}>
                        {studentDetail.currentClass?.name || "—"}
                      </Badge>
                      <span className={`text-xs font-mono font-bold tracking-wider ${studentDetail.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`} dir="ltr">
                        #{studentDetail.rollNumber || ""}
                      </span>
                      {/* Status Badge */}
                      {studentDetail.isActive ? (
                        <Badge className="bg-emerald-50 text-emerald-700 border-0 text-[10px] px-1.5 py-0 dark:bg-emerald-900/20 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                          {t("lifecycle.active")}
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-50 text-amber-700 border-0 text-[10px] px-1.5 py-0 dark:bg-amber-900/20 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                          {t("lifecycle.inactive")}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Content Body ── */}
              <div className="px-6 py-5 space-y-5">
                {/* ── Personal Info ── */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                    <User className="h-3.5 w-3.5" />
                    {t("students.personalInfo")}
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {/* Father Name */}
                    <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <Users className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.fatherName")}</p>
                        <p className="text-sm font-medium truncate" style={isUrdu ? urdu : undefined}>{studentDetail.fatherName}</p>
                      </div>
                    </div>
                    {/* Date of Birth / Age */}
                    <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.dateOfBirth")}</p>
                        <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>
                          {studentDetail.dateOfBirth
                            ? `${new Date(studentDetail.dateOfBirth).toLocaleDateString("ur-PK")} (${Math.floor((Date.now() - new Date(studentDetail.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} ${t("students.years")})`
                            : "—"}
                        </p>
                      </div>
                    </div>
                    {/* Admission Date */}
                    <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.admissionDate")}</p>
                        <p className="text-sm font-medium" dir="ltr">{studentDetail.admissionDate ? new Date(studentDetail.admissionDate).toLocaleDateString("ur-PK") : "—"}</p>
                      </div>
                    </div>
                    {/* WhatsApp */}
                    <div className="flex items-center gap-2.5 rounded-xl bg-muted/30 p-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30 flex-shrink-0">
                        <MessageCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.whatsappNumber")}</p>
                        {studentDetail.fatherWhatsapp ? (
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`https://wa.me/${studentDetail.fatherWhatsapp.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-green-600 dark:text-green-400 hover:underline"
                              onClick={(e) => e.stopPropagation()}
                              dir="ltr"
                            >
                              {studentDetail.fatherWhatsapp}
                            </a>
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
                          <p className="text-sm text-muted-foreground/80">—</p>
                        )}
                      </div>
                    </div>
                  </div>
                  {/* Address - full width below grid */}
                  {studentDetail.homeAddress && (
                    <div className="flex items-start gap-2.5 rounded-xl bg-muted/30 p-2.5 mt-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0 mt-0.5">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("students.address")}</p>
                        <p className="text-sm font-medium leading-relaxed" style={isUrdu ? urdu : undefined}>{studentDetail.homeAddress}</p>
                      </div>
                    </div>
                  )}
                </section>

                <Separator className="bg-border/50" />

                {/* ── Archive Summary Section (inactive students only) ── */}
                {!studentDetail.isActive && studentDetail.summary && (
                  <>
                    <section>
                      <h3 className="text-xs font-bold text-amber-600/80 dark:text-amber-400/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                        <FileText className="h-3.5 w-3.5" />
                        {t("lifecycle.archiveSummary")}
                      </h3>
                      <div className="rounded-xl bg-amber-50/40 dark:bg-amber-900/10 border border-amber-200/60 dark:border-amber-800/40 p-4 space-y-3">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {/* Exit Date */}
                          <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                              <Calendar className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.exitDate")}</p>
                              <p className="text-sm font-medium" dir="ltr">{new Date(studentDetail.summary.exitDate).toLocaleDateString("ur-PK")}</p>
                            </div>
                          </div>
                          {/* Last Class */}
                          <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                              <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.lastClass")}</p>
                              <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>{studentDetail.summary.lastClass}</p>
                            </div>
                          </div>
                          {/* Last Academic Record */}
                          {studentDetail.summary.lastAcademicRecord && (
                            <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                                <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.lastAcademicRecord")}</p>
                                <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>{studentDetail.summary.lastAcademicRecord}</p>
                              </div>
                            </div>
                          )}
                          {/* Annual Result */}
                          {studentDetail.summary.annualResult && (
                            <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                                <GraduationCap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.annualResultLabel")}</p>
                                <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>{studentDetail.summary.annualResult}</p>
                              </div>
                            </div>
                          )}
                          {/* Attendance % */}
                          <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                              <BarChart3 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.totalAttendancePercent")}</p>
                              <p className="text-sm font-bold" dir="ltr">{studentDetail.summary.totalAttendancePercent}%</p>
                            </div>
                          </div>
                          {/* Active Duration */}
                          {studentDetail.summary.studentActiveDuration && (
                            <div className="flex items-center gap-2.5 rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 flex-shrink-0">
                                <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>{t("lifecycle.activeDuration")}</p>
                                <p className="text-sm font-medium" style={isUrdu ? urdu : undefined}>{studentDetail.summary.studentActiveDuration}</p>
                              </div>
                            </div>
                          )}
                        </div>
                        {/* Entry counts */}
                        <div className="flex flex-wrap gap-2">
                          <Badge className="bg-amber-100/60 text-amber-700 border-0 text-[10px] dark:bg-amber-900/20 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                            {t("lifecycle.totalSabaqEntries")}: {studentDetail.summary.totalSabaqEntries}
                          </Badge>
                          <Badge className="bg-amber-100/60 text-amber-700 border-0 text-[10px] dark:bg-amber-900/20 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                            {t("lifecycle.totalSabqiEntries")}: {studentDetail.summary.totalSabqiEntries}
                          </Badge>
                          <Badge className="bg-amber-100/60 text-amber-700 border-0 text-[10px] dark:bg-amber-900/20 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                            {t("lifecycle.totalManzilEntries")}: {studentDetail.summary.totalManzilEntries}
                          </Badge>
                        </div>
                        {/* Important Notes */}
                        {studentDetail.summary.importantNotes && (
                          <div className="rounded-lg bg-white/60 dark:bg-card/40 p-2.5">
                            <p className="text-[10px] text-muted-foreground/70 mb-1" style={isUrdu ? urdu : undefined}>{t("lifecycle.importantNotesLabel")}</p>
                            <p className="text-xs text-foreground/70 leading-relaxed" style={isUrdu ? urdu : undefined}>{studentDetail.summary.importantNotes}</p>
                          </div>
                        )}
                        {/* Archive Date */}
                        <p className="text-[10px] text-muted-foreground/80" style={isUrdu ? urdu : undefined} dir="ltr">
                          {t("lifecycle.archiveDate")}: {new Date(studentDetail.summary.archiveDate).toLocaleDateString("ur-PK")}
                        </p>
                      </div>
                    </section>
                    <Separator className="bg-border/50" />
                  </>
                )}

                {/* ── Teachers Section ── */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                    <BookOpen className="h-3.5 w-3.5" />
                    {t("students.teacherName")}
                  </h3>
                  {studentDetail.currentClass?.teachers?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {studentDetail.currentClass.teachers.map((ct) => (
                        <div
                          key={ct.teacher.id}
                          className="flex items-center gap-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/20 px-3 py-2 border border-emerald-100 dark:border-emerald-800/40"
                        >
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-800/40 flex-shrink-0">
                            <User className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <span className="text-sm font-medium text-emerald-800 dark:text-emerald-300" style={isUrdu ? urdu : undefined}>
                            {ct.teacher.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground/80 py-2" style={isUrdu ? urdu : undefined}>
                      {t("students.noRecord")}
                    </p>
                  )}
                </section>

                <Separator className="bg-border/50" />

                {/* ── Hifz Progress Card (Current Para + Click for Detail) ── */}
                <HifzProgressCard studentId={studentDetail.id} compact />

                <Separator className="bg-border/50" />

                {/* ── Progress Tracker ── */}
                <StudentProgress
                  studentId={studentDetail.id}
                  madrasaId={studentDetail.madrasaId}
                  classId={studentDetail.currentClassId}
                />

                <Separator className="bg-border/50" />

                {/* ── Class History Timeline ── */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                    <ArrowLeftRight className="h-3.5 w-3.5" />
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
                              ? "bg-emerald-500 dark:bg-emerald-600 border-emerald-300 dark:border-emerald-700"
                              : "bg-muted border-muted-foreground/20"
                          }`} />
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-lg bg-muted/30 px-3 py-2">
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
                </section>

                {/* ── Quick Actions ── */}
                {(canEdit || canManage) && (
                  <>
                    <Separator className="bg-border/50" />
                    <div className="flex flex-wrap gap-2">
                      {/* Edit - for NAZIM and ADMIN, only when active */}
                      {canEdit && studentDetail.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl border-primary/20 text-primary hover:bg-primary/5 h-9"
                          onClick={() => openEditDialog(studentDetail)}
                          style={isUrdu ? urdu : undefined}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {t("common.edit")}
                        </Button>
                      )}
                      {/* Transfer - for NAZIM and ADMIN, only when active */}
                      {canEdit && studentDetail.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl border-primary/20 text-primary hover:bg-primary/5 h-9"
                          onClick={openTransferDialog}
                          style={isUrdu ? urdu : undefined}
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          {t("students.changeClass")}
                        </Button>
                      )}
                      {/* Deactivate/Archive - only ADMIN, only when active */}
                      {canManage && studentDetail.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl text-amber-700 hover:text-amber-800 border-amber-200 hover:border-amber-300 hover:bg-amber-50 dark:text-amber-400 dark:border-amber-800 dark:hover:bg-amber-900/20 h-9"
                          onClick={() => {
                            setDeleteStudentId(studentDetail.id);
                            setDeleteStudentName(studentDetail.name);
                            setShowDeactivateDialog(true);
                          }}
                          style={isUrdu ? urdu : undefined}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          {t("lifecycle.deactivateStudent")}
                        </Button>
                      )}
                      {/* Reactivate - only ADMIN, only when inactive */}
                      {canManage && !studentDetail.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl text-emerald-700 hover:text-emerald-800 border-emerald-200 hover:border-emerald-300 hover:bg-emerald-50 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-900/20 h-9"
                          onClick={() => {
                            setDeleteStudentId(studentDetail.id);
                            setDeleteStudentName(studentDetail.name);
                            setShowReactivateDialog(true);
                          }}
                          style={isUrdu ? urdu : undefined}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t("lifecycle.reactivateStudent")}
                        </Button>
                      )}
                      {/* Permanent Delete - only ADMIN */}
                      {canManage && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-xl text-destructive hover:text-destructive border-destructive/20 hover:border-destructive/50 hover:bg-red-50 dark:hover:bg-red-900/20 h-9"
                          onClick={() => {
                            setDeleteStudentId(studentDetail.id);
                            setDeleteStudentName(studentDetail.name);
                            setShowPermanentDeleteDialog(true);
                          }}
                          style={isUrdu ? urdu : undefined}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t("lifecycle.permanentDelete")}
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : detailError ? (
            <div className="p-8 flex flex-col items-center justify-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 dark:bg-red-900/20">
                <GraduationCap className="h-6 w-6 text-red-400 dark:text-red-500" />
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
          ) : detailLoading ? (
            <div>
              {/* ── Loading Skeleton Header ── */}
              <div className="bg-gradient-to-bl from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/10 px-6 pt-6 pb-4 border-b border-emerald-200/60 dark:border-emerald-800/30">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-14 w-14 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-36 rounded-lg" />
                    <Skeleton className="h-4 w-24 rounded-lg" />
                  </div>
                </div>
              </div>
              <div className="px-6 py-5 space-y-5">
                {/* ── Skeleton Personal Info ── */}
                <div>
                  <Skeleton className="h-3 w-28 rounded mb-3" />
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                    <Skeleton className="h-14 rounded-xl" />
                  </div>
                  <Skeleton className="h-14 rounded-xl mt-2.5" />
                </div>
                {/* ── Skeleton Teachers ── */}
                <div>
                  <Skeleton className="h-3 w-20 rounded mb-3" />
                  <div className="flex gap-2">
                    <Skeleton className="h-10 w-28 rounded-xl" />
                    <Skeleton className="h-10 w-28 rounded-xl" />
                  </div>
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
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ── Transfer Class Dialog ── */}
      <Dialog open={showTransferDialog} onOpenChange={setShowTransferDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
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
