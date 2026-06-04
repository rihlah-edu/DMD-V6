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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Users,
  BookOpen,
  UserCheck,
  GraduationCap,
  X,
  Loader2,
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
interface TeacherInfo {
  id: string;
  name: string;
  phone?: string;
}

interface ClassTeacherEntry {
  id: string;
  classId: string;
  teacherId: string;
  teacher: TeacherInfo;
}

interface ClassInfo {
  id: string;
  name: string;
  madrasaId: string;
  createdAt: string;
  teachers: ClassTeacherEntry[];
  _count?: { students: number };
}

interface ClassDetail extends ClassInfo {
  students: {
    id: string;
    name: string;
    fatherName: string;
    admissionDate: string;
  }[];
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function ClassesSkeleton() {
  const { dir } = useTranslation();
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CLASS MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function ClassManagement() {
  const { data: session } = useSession();
  const { setActiveView } = useAppStore();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const isPremium = user?.isPremium || false;

  // ── State ──
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // ── Dialog states ──
  const [showNewClassDialog, setShowNewClassDialog] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newClassLoading, setNewClassLoading] = useState(false);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editClassName, setEditClassName] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteClassId, setDeleteClassId] = useState("");
  const [deleteClassName, setDeleteClassName] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [showAddTeacherDialog, setShowAddTeacherDialog] = useState(false);
  const [availableTeachers, setAvailableTeachers] = useState<TeacherInfo[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);

  // ── Fetch classes ──
  const fetchClasses = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ classes: ClassInfo[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId });
      setClasses(data.classes || []);
    } catch {
      toast({
        title: t("classes.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, t]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // ── Fetch class detail ──
  const fetchClassDetail = useCallback(
    async (classId: string) => {
      setDetailLoading(true);
      try {
        const { data } = await cachedFetch<{ class: ClassDetail }>(`/api/classes/${classId}`, { madrasaId });
        setClassDetail(data.class);
      } catch {
        toast({
          title: t("classes.loadError"),
          variant: "destructive",
        });
      } finally {
        setDetailLoading(false);
      }
    },
    [madrasaId, t]
  );

  useEffect(() => {
    if (selectedClassId) {
      fetchClassDetail(selectedClassId);
    } else {
      setClassDetail(null);
    }
  }, [selectedClassId, fetchClassDetail]);

  // ── Create new class ──
  const handleCreateClass = async () => {
    if (!newClassName.trim()) {
      toast({ title: t("classes.enterClassName"), variant: "destructive" });
      return;
    }
    setNewClassLoading(true);
    try {
      const res = await queuedFetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newClassName.trim(), madrasaId }),
      }, { invalidatePatterns: ["/api/classes", "/api/students"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: data.error || t("classes.classAddError"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("classes.classAddedSuccess") });
      setShowNewClassDialog(false);
      setNewClassName("");
      fetchClasses();
    } catch {
      toast({
        title: t("classes.classAddError"),
        variant: "destructive",
      });
    } finally {
      setNewClassLoading(false);
    }
  };

  // ── Edit class ──
  const handleEditClass = async () => {
    if (!editClassName.trim()) {
      toast({ title: t("classes.enterClassName"), variant: "destructive" });
      return;
    }
    setEditLoading(true);
    try {
      const res = await queuedFetch(`/api/classes/${editClassId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editClassName.trim() }),
      }, { invalidatePatterns: ["/api/classes", "/api/students"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("classes.classUpdatedSuccess") });
      setShowEditDialog(false);
      fetchClasses();
      if (selectedClassId === editClassId) {
        fetchClassDetail(editClassId);
      }
    } catch (err: any) {
      toast({
        title: err.message || t("classes.classUpdateError"),
        variant: "destructive",
      });
    } finally {
      setEditLoading(false);
    }
  };

  // ── Delete class ──
  const handleDeleteClass = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch(`/api/classes/${deleteClassId}`, {
        method: "DELETE",
      }, { invalidatePatterns: ["/api/classes", "/api/students"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("classes.classDeletedSuccess") });
      setShowDeleteDialog(false);
      if (selectedClassId === deleteClassId) {
        setSelectedClassId(null);
      }
      fetchClasses();
    } catch (err: any) {
      toast({
        title: err.message || t("classes.classDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Fetch available teachers ──
  const fetchTeachers = useCallback(async () => {
    if (!madrasaId) return;
    try {
      const { data } = await cachedFetch<{ teachers: TeacherInfo[] }>(`/api/teachers?madrasaId=${madrasaId}`, { madrasaId });
      setAvailableTeachers(data.teachers || []);
    } catch {
      toast({
        title: t("teachers.loadError"),
        variant: "destructive",
      });
    }
  }, [madrasaId, t]);

  // ── Assign teacher to class ──
  const handleAssignTeacher = async () => {
    if (!selectedTeacherId) {
      toast({ title: t("common.teacher"), variant: "destructive" });
      return;
    }
    setAssignLoading(true);
    try {
      const res = await queuedFetch("/api/teachers/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId: selectedTeacherId,
          classIds: [selectedClassId],
        }),
      }, { invalidatePatterns: ["/api/classes", "/api/students"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("teachers.assignSuccess") });
      setShowAddTeacherDialog(false);
      setSelectedTeacherId("");
      if (selectedClassId) {
        fetchClassDetail(selectedClassId);
      }
      fetchClasses();
    } catch (err: any) {
      toast({
        title: err.message || t("teachers.assignError"),
        variant: "destructive",
      });
    } finally {
      setAssignLoading(false);
    }
  };

  // ── Remove teacher from class ──
  const handleRemoveTeacher = async (teacherId: string) => {
    if (!selectedClassId) return;
    try {
      const res = await queuedFetch("/api/teachers/assign", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherId, classId: selectedClassId }),
      }, { invalidatePatterns: ["/api/classes", "/api/students"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("teachers.removeClassSuccess") });
      fetchClassDetail(selectedClassId);
      fetchClasses();
    } catch (err: any) {
      toast({
        title: err.message || t("teachers.removeClassError"),
        variant: "destructive",
      });
    }
  };

  // ── Open edit dialog ──
  const openEditDialog = (cls: ClassInfo) => {
    setEditClassId(cls.id);
    setEditClassName(cls.name);
    setShowEditDialog(true);
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (cls: ClassInfo) => {
    setDeleteClassId(cls.id);
    setDeleteClassName(cls.name);
    setShowDeleteDialog(true);
  };

  // ── Open add teacher dialog ──
  const openAddTeacherDialog = () => {
    fetchTeachers();
    setSelectedTeacherId("");
    setShowAddTeacherDialog(true);
  };

  // ── Loading ──
  if (loading) return <ClassesSkeleton />;

  // ═══════════════════════════════════════════════════════════
  // CLASS DETAIL VIEW
  // ═══════════════════════════════════════════════════════════
  if (selectedClassId && classDetail) {
    const assignedTeacherIds = classDetail.teachers.map((t) => t.teacherId);
    const unassignedTeachers = availableTeachers.filter(
      (t) => !assignedTeacherIds.includes(t.id)
    );

    return (
      <div className="space-y-8" dir={dir}>
        {/* ── Back button & Title ── */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedClassId(null)}
            className="rounded-xl hover:bg-muted"
            aria-label={t("common.back")}
          >
            <ArrowRight className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {classDetail.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {classDetail._count?.students || 0} {t("classes.studentCount")}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-lg border-primary/20 text-primary hover:bg-primary/5"
            onClick={() => openEditDialog(classDetail)}
            style={isUrdu ? urdu : undefined}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t("common.edit")}
          </Button>
        </div>

        {detailLoading && (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-60 w-full rounded-2xl" />
          </div>
        )}

        {!detailLoading && (
          <>
            {/* ── Teachers Section ── */}
            <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
              <CardHeader className="pb-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <UserCheck className="h-4 w-4 text-primary" />
                    </div>
                    {t("classes.teacherCount")}
                  </CardTitle>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
                    onClick={openAddTeacherDialog}
                    style={isUrdu ? urdu : undefined}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("common.teacher")} {t("common.add")}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {classDetail.teachers.length === 0 ? (
                  <div
                    className="py-8 text-center text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <UserCheck className="h-10 w-10 mx-auto text-muted-foreground/80 mb-3" />
                    <p className="text-sm">{t("teachers.noClassAssigned")}</p>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {classDetail.teachers.map((ct) => (
                      <Badge
                        key={ct.id}
                        variant="secondary"
                        className="gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                        style={isUrdu ? urdu : undefined}
                      >
                        <UserCheck className="h-3 w-3" />
                        {ct.teacher.name}
                        <button
                          onClick={() => handleRemoveTeacher(ct.teacherId)}
                          className="mr-1 rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 p-0.5 transition-colors"
                          aria-label={`${ct.teacher.name}`}
                        >
                          <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Students Section ── */}
            <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
              <CardHeader className="pb-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <Users className="h-4 w-4 text-primary" />
                    </div>
                    {t("classes.studentCount")}
                  </CardTitle>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
                    onClick={() => {
                      setActiveView("students");
                    }}
                    style={isUrdu ? urdu : undefined}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("common.student")} {t("common.add")}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {classDetail.students.length === 0 ? (
                  <div
                    className="py-10 text-center text-muted-foreground"
                    style={isUrdu ? urdu : undefined}
                  >
                    <Users className="h-10 w-10 mx-auto text-muted-foreground/80 mb-3" />
                    <p className="text-sm">{t("students.noStudents")}</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-96">
                    <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                            {t("common.name")}
                          </TableHead>
                          <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                            {t("students.fatherName")}
                          </TableHead>
                          <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                            {t("students.admissionDate")}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {classDetail.students.map((s, i) => (
                          <TableRow
                            key={s.id}
                            className={i % 2 === 1 ? "bg-muted/10 hover:bg-muted/20" : "hover:bg-muted/20"}
                          >
                            <TableCell style={isUrdu ? urdu : undefined} className="font-medium">
                              {s.name}
                            </TableCell>
                            <TableCell style={isUrdu ? urdu : undefined}>{s.fatherName}</TableCell>
                            <TableCell style={isUrdu ? urdu : undefined} dir="ltr" className="text-right">
                              {s.admissionDate
                                ? new Date(s.admissionDate).toLocaleDateString(
                                    "ur-PK"
                                  )
                                : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* ── Add Teacher Dialog ── */}
        <Dialog
          open={showAddTeacherDialog}
          onOpenChange={setShowAddTeacherDialog}
        >
          <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle style={isUrdu ? urdu : undefined}>{t("common.teacher")} {t("common.add")}</DialogTitle>
              <DialogDescription style={isUrdu ? urdu : undefined}>
                {t("teachers.assignClassToTeacher")} &ldquo;{classDetail.name}&rdquo;
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label style={isUrdu ? urdu : undefined}>{t("common.teacher")} {t("common.select")}</Label>
                <Select
                  value={selectedTeacherId}
                  onValueChange={setSelectedTeacherId}
                >
                  <SelectTrigger className="w-full rounded-lg" style={isUrdu ? urdu : undefined}>
                    <SelectValue placeholder={`${t("common.teacher")} ${t("common.select")}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {unassignedTeachers.length === 0 ? (
                      <SelectItem value="__none" disabled>
                        {t("teachers.allClassesAssigned")}
                      </SelectItem>
                    ) : (
                      unassignedTeachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                          {t.phone ? ` (${t.phone})` : ""}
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
                onClick={() => setShowAddTeacherDialog(false)}
                className="rounded-lg"
                style={isUrdu ? urdu : undefined}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleAssignTeacher}
                disabled={assignLoading || !selectedTeacherId || selectedTeacherId === "__none"}
                className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
                style={isUrdu ? urdu : undefined}
              >
                {assignLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {t("teachers.assignClass")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Edit Class Dialog ── */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle style={isUrdu ? urdu : undefined}>{t("classes.editClass")}</DialogTitle>
              <DialogDescription style={isUrdu ? urdu : undefined}>
                {t("classes.editClassDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="edit-class-name" style={isUrdu ? urdu : undefined}>
                  {t("classes.className")}
                </Label>
                <Input
                  id="edit-class-name"
                  value={editClassName}
                  onChange={(e) => setEditClassName(e.target.value)}
                  style={isUrdu ? urdu : undefined}
                  className="rounded-lg"
                  placeholder={t("classes.className")}
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setShowEditDialog(false)}
                className="rounded-lg"
                style={isUrdu ? urdu : undefined}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleEditClass}
                disabled={editLoading}
                className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
                style={isUrdu ? urdu : undefined}
              >
                {editLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("common.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // CLASSES GRID VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title & New Class Button ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20">
            <BookOpen className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
            {t("classes.management")}
          </h1>
        </div>
        <Button
          className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
          onClick={() => {
            setNewClassName("");
            setShowNewClassDialog(true);
          }}
          style={isUrdu ? urdu : undefined}
        >
          <Plus className="h-4 w-4" />
          {t("classes.newClass")}
        </Button>
      </div>

      {/* ── Class Limit Info ── */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-muted/50">
          <BookOpen className="h-3.5 w-3.5" />
        </div>
        <span>
          {classes.length} / {isPremium ? "∞" : "3"} {t("common.class")}
        </span>
        {!isPremium && classes.length >= 2 && (
          <Badge
            variant="outline"
            className="text-xs rounded-lg bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-700"
            style={isUrdu ? urdu : undefined}
          >
            {t("common.premium")}
          </Badge>
        )}
      </div>

      {/* ── Quick Stats ── */}
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/30 dark:to-emerald-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15">
              <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-emerald-700/70 dark:text-emerald-400/70" style={isUrdu ? urdu : undefined}>{t("classes.totalClasses")}</p>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{classes.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-teal-50 to-teal-100/50 dark:from-teal-950/30 dark:to-teal-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15">
              <GraduationCap className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-700/70 dark:text-teal-400/70" style={isUrdu ? urdu : undefined}>{t("classes.totalStudentsAll")}</p>
              <p className="text-xl font-bold text-teal-700 dark:text-teal-300">{classes.reduce((sum, cls) => sum + (cls._count?.students || 0), 0)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-amber-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
              <Users className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-700/70 dark:text-amber-400/70" style={isUrdu ? urdu : undefined}>{t("classes.avgPerClass")}</p>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300">{classes.length > 0 ? (classes.reduce((sum, cls) => sum + (cls._count?.students || 0), 0) / classes.length).toFixed(1) : "0"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Classes Grid ── */}
      {classes.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-16 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <BookOpen className="h-8 w-8 text-muted-foreground/70" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              {t("classes.noClasses")}
            </p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              {t("classes.addClassHint")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <Card
              key={cls.id}
              className="cursor-pointer rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-200 group"
              onClick={() => setSelectedClassId(cls.id)}
            >
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3
                      className="font-bold text-base truncate group-hover:text-primary transition-colors"
                      style={isUrdu ? urdu : undefined}
                    >
                      {cls.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      <span
                        className="text-sm text-muted-foreground"
                        style={isUrdu ? urdu : undefined}
                      >
                        {cls._count?.students || 0} {t("classes.studentCount")}
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg hover:bg-muted"
                      onClick={() => openEditDialog(cls)}
                      aria-label={t("common.edit")}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-red-50 dark:hover:bg-red-900/20"
                      onClick={() => openDeleteDialog(cls)}
                      aria-label={t("common.delete")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* ── Teachers ── */}
                <Separator className="bg-muted/50" />
                <div>
                  <p
                    className="text-xs font-medium text-muted-foreground mb-2"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("classes.teacherCount")}
                  </p>
                  {cls.teachers.length === 0 ? (
                    <p
                      className="text-xs text-muted-foreground/80"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("teachers.noClassAssigned")}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {cls.teachers.map((ct) => (
                        <Badge
                          key={ct.id}
                          variant="secondary"
                          className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                          style={isUrdu ? urdu : undefined}
                        >
                          {ct.teacher.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ═══ New Class Dialog ═══ */}
      <Dialog open={showNewClassDialog} onOpenChange={setShowNewClassDialog}>
        <DialogContent dir={dir} className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("classes.addClassTitle")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("classes.addClassDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="new-class-name" style={isUrdu ? urdu : undefined}>
                {t("classes.className")}
              </Label>
              <Input
                id="new-class-name"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                style={isUrdu ? urdu : undefined}
                className="rounded-lg"
                placeholder={t("classes.classNamePlaceholder")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateClass();
                }}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowNewClassDialog(false)}
              className="rounded-lg"
              style={isUrdu ? urdu : undefined}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreateClass}
              disabled={newClassLoading || !newClassName.trim()}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {newClassLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Class Dialog ═══ */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent dir={dir} className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("classes.editClass")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("classes.editClassDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-class-name-grid" style={isUrdu ? urdu : undefined}>
                {t("classes.className")}
              </Label>
              <Input
                id="edit-class-name-grid"
                value={editClassName}
                onChange={(e) => setEditClassName(e.target.value)}
                style={isUrdu ? urdu : undefined}
                className="rounded-lg"
                placeholder={t("classes.className")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleEditClass();
                }}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              className="rounded-lg"
              style={isUrdu ? urdu : undefined}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleEditClass}
              disabled={editLoading || !editClassName.trim()}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {editLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation Dialog ═══ */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("classes.deleteConfirm")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {t("classes.deleteWarning", { name: deleteClassName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} disabled={deleteLoading} className="rounded-lg">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteClass}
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
