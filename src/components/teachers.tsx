"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { cachedFetch, queuedFetch } from "@/lib/data-cache";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  UserCheck,
  Plus,
  Pencil,
  X,
  Loader2,
  Phone,
  MessageCircle,
  BookOpen,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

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
interface TeacherClassInfo {
  id: string;
  classId: string;
  class: { id: string; name: string };
}

interface TeacherInfo {
  id: string;
  name: string;
  username: string;
  phone?: string;
  teacherClasses: TeacherClassInfo[];
}

interface ClassInfo {
  id: string;
  name: string;
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function TeachersSkeleton() {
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
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TEACHERS MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function TeachersManagement() {
  const { data: session } = useSession();
  const { showPremiumPopup } = useAppStore();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const isPremium = user?.isPremium || false;
  const role = user?.role || "";

  // ── State ──
  const [teachers, setTeachers] = useState<TeacherInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassInfo[]>([]);

  // ── New teacher dialog ──
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newLoading, setNewLoading] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  // ── Edit teacher dialog ──
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editId, setEditId] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // ── Assign class dialog ──
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignClassId, setAssignClassId] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);

  // ── Delete teacher dialog ──
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteTeacherId, setDeleteTeacherId] = useState("");
  const [deleteTeacherName, setDeleteTeacherName] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ── Fetch teachers ──
  const fetchTeachers = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ teachers: TeacherInfo[] }>(`/api/teachers?madrasaId=${madrasaId}`, { madrasaId });
      setTeachers(data?.teachers || []);
    } catch {
      toast({
        title: t("teachers.loadError"),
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
      const { data } = await cachedFetch<{ classes: ClassInfo[] }>(`/api/classes?madrasaId=${madrasaId}`, { madrasaId });
      setClasses(data?.classes || []);
    } catch {
      toast({
        title: t("teachers.classesLoadError"),
        variant: "destructive",
      });
    }
  }, [madrasaId, t]);

  useEffect(() => {
    fetchTeachers();
    fetchClasses();
  }, [fetchTeachers, fetchClasses]);

  // ── Create new teacher ──
  const handleCreate = async () => {
    if (!newName.trim()) {
      toast({ title: t("teachers.enterTeacherName"), variant: "destructive" });
      return;
    }
    setNewLoading(true);
    try {
      const res = await queuedFetch("/api/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          phone: newPhone.trim() || undefined,
          madrasaId,
        }),
      }, { invalidatePatterns: ["/api/teachers", "/api/classes"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: data.error || t("teachers.teacherAddProblem"),
          variant: "destructive",
        });
        return;
      }
      setCreatedPassword(data.teacher?.plainPassword || null);
      toast({ title: t("teachers.teacherAddedSuccess") });
      fetchTeachers();
    } catch {
      toast({
        title: t("teachers.teacherAddError"),
        variant: "destructive",
      });
    } finally {
      setNewLoading(false);
    }
  };

  // ── Edit teacher (we update via a generic user update or re-use settings) ──
  const handleEdit = async () => {
    if (!editName.trim()) {
      toast({ title: t("teachers.enterTeacherName"), variant: "destructive" });
      return;
    }
    setEditLoading(true);
    try {
      const res = await queuedFetch(`/api/teachers/${editId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim() || undefined,
        }),
      }, { invalidatePatterns: ["/api/teachers", "/api/classes"], madrasaId });
      if (!res.ok) {
        toast({ title: t("teachers.editSaveError"), variant: "destructive" });
        return;
      }
      toast({ title: t("teachers.teacherUpdatedSuccess") });
      setShowEditDialog(false);
      fetchTeachers();
    } catch {
      toast({
        title: t("teachers.teacherUpdateError"),
        variant: "destructive",
      });
    } finally {
      setEditLoading(false);
    }
  };

  // ── Open edit dialog ──
  const openEditDialog = (teacher: TeacherInfo) => {
    setEditId(teacher.id);
    setEditName(teacher.name);
    setEditPhone(teacher.phone || "");
    setShowEditDialog(true);
  };

  // ── Assign class ──
  const handleAssign = async () => {
    if (!assignClassId) {
      toast({ title: t("teachers.selectClass"), variant: "destructive" });
      return;
    }
    setAssignLoading(true);
    try {
      const res = await queuedFetch("/api/teachers/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId: assignTeacherId,
          classIds: [assignClassId],
        }),
      }, { invalidatePatterns: ["/api/teachers", "/api/classes"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("teachers.assignSuccess") });
      setShowAssignDialog(false);
      setAssignClassId("");
      fetchTeachers();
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
  const handleRemoveClass = async (teacherId: string, classId: string) => {
    try {
      const res = await queuedFetch("/api/teachers/assign", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherId, classId }),
      }, { invalidatePatterns: ["/api/teachers", "/api/classes"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("teachers.removeClassSuccess") });
      fetchTeachers();
    } catch (err: any) {
      toast({
        title: err.message || t("teachers.removeClassError"),
        variant: "destructive",
      });
    }
  };

  // ── Open assign dialog ──
  const openAssignDialog = (teacherId: string) => {
    setAssignTeacherId(teacherId);
    setAssignClassId("");
    setShowAssignDialog(true);
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (teacher: TeacherInfo) => {
    setDeleteTeacherId(teacher.id);
    setDeleteTeacherName(teacher.name);
    setShowDeleteDialog(true);
  };

  // ── Delete teacher ──
  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch(`/api/teachers/${deleteTeacherId}`, {
        method: "DELETE",
      }, { invalidatePatterns: ["/api/teachers", "/api/classes"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        toast({ title: data.error || t("teachers.deleteError"), variant: "destructive" });
        return;
      }
      toast({ title: t("teachers.deleteSuccess") });
      setShowDeleteDialog(false);
      fetchTeachers();
    } catch {
      toast({ title: t("teachers.deleteError"), variant: "destructive" });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Get unassigned classes for a teacher ──
  const getUnassignedClasses = (teacher: TeacherInfo) => {
    const assignedIds = teacher.teacherClasses.map((tc) => tc.classId);
    return classes.filter((c) => !assignedIds.includes(c.id));
  };

  // ── Loading ──
  if (loading) return <TeachersSkeleton />;

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title & New Teacher Button ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20">
            <UserCheck className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
            {t("teachers.management")}
          </h1>
        </div>
        {(role === "NAZIM" || role === "ADMIN") && (
          <Button
            className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20"
            onClick={() => {
              setNewName("");
              setNewPhone("");
              setCreatedPassword(null);
              setShowNewDialog(true);
            }}
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {t("teachers.newTeacher")}
          </Button>
        )}
      </div>

      {/* ── Teacher Statistics Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
        <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>{t("teachers.totalTeachers")}</p>
                <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-1" style={isUrdu ? urdu : undefined}>
                  {teachers.length}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/30 shadow-sm">
                <UserCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>{t("teachers.classesCovered")}</p>
                <p className="text-3xl font-bold text-amber-700 dark:text-amber-400 mt-1" style={isUrdu ? urdu : undefined}>
                  {new Set(teachers.flatMap(t => t.teacherClasses.map(tc => tc.classId))).size}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100/80 dark:bg-amber-900/30 shadow-sm">
                <BookOpen className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Teachers Grid ── */}
      {teachers.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-16 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <UserCheck className="h-8 w-8 text-muted-foreground/70" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              {t("teachers.noTeachers")}
            </p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              {t("teachers.addTeacherHint")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {teachers.map((teacher) => (
            <Card key={teacher.id} className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
              <CardContent className="p-5 space-y-4">
                {/* ── Teacher Header ── */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 dark:from-emerald-600 dark:to-emerald-800 flex items-center justify-center flex-shrink-0 shadow-md shadow-emerald-500/20">
                      <span className="text-lg font-bold text-white">{teacher.name.charAt(0)}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3
                          className="font-bold text-base truncate"
                          style={isUrdu ? urdu : undefined}
                        >
                          {teacher.name}
                        </h3>
                        {/* Active Status Dot */}
                        <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" title="Active" />
                      </div>
                      {/* Phone & WhatsApp Icon Buttons */}
                      {teacher.phone && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <a
                            href={`tel:${teacher.phone.replace(/[^0-9+]/g, "")}`}
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t("teachers.call") || "Call"}
                          >
                            <Phone className="h-3 w-3" />
                          </a>
                          <a
                            href={`https://wa.me/${teacher.phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-green-50 text-green-600 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t("teachers.whatsapp") || "WhatsApp"}
                          >
                            <MessageCircle className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 flex-shrink-0 rounded-lg hover:bg-muted"
                        onClick={() => openEditDialog(teacher)}
                        aria-label={t("teachers.edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 flex-shrink-0 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                        onClick={() => openDeleteDialog(teacher)}
                        aria-label={t("teachers.delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* ── Phone Info ── */}
                {teacher.phone && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-muted/50 flex-shrink-0">
                      <Phone className="h-3 w-3" />
                    </div>
                    <span dir="ltr" className="text-right">{teacher.phone}</span>
                  </div>
                )}

                <Separator className="bg-muted/50" />

                {/* ── Assigned Classes ── */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p
                      className="text-xs font-medium text-muted-foreground"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("teachers.assignedClasses")}
                    </p>
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1 rounded-lg text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                        onClick={() => openAssignDialog(teacher.id)}
                        style={isUrdu ? urdu : undefined}
                      >
                        <Plus className="h-3 w-3" />
                        {t("teachers.add")}
                      </Button>
                    )}
                  </div>
                  {teacher.teacherClasses.length === 0 ? (
                    <p
                      className="text-xs text-muted-foreground/80"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("teachers.noClassAssigned")}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {teacher.teacherClasses.map((tc) => (
                        <Badge
                          key={tc.id}
                          variant="secondary"
                          className="gap-1 text-xs rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                          style={isUrdu ? urdu : undefined}
                        >
                          <BookOpen className="h-3 w-3" />
                          {tc.class.name}
                          {(role === "NAZIM" || role === "ADMIN") && (
                            <button
                              onClick={() =>
                                handleRemoveClass(teacher.id, tc.classId)
                              }
                              className="mr-0.5 rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 p-0.5 transition-colors"
                              aria-label={`${tc.class.name} ${t("teachers.removeClassSuccess")}`}
                            >
                              <X className="h-2.5 w-2.5 text-muted-foreground hover:text-destructive" />
                            </button>
                          )}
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

      {/* ═══ New Teacher Dialog ═══ */}
      <Dialog open={showNewDialog} onOpenChange={(open) => {
        setShowNewDialog(open);
        if (!open) setCreatedPassword(null);
      }}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("teachers.addNewTeacher")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {createdPassword
                ? t("teachers.teacherAdded")
                : t("teachers.enterNameAndPhone")}
            </DialogDescription>
          </DialogHeader>
          {createdPassword ? (
            <div className="space-y-4 py-2">
              <div className="p-5 rounded-xl bg-gradient-to-bl from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/10 border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center gap-2 justify-center">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-200 dark:bg-emerald-800/50">
                    <UserCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                  </div>
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                    {newName} {t("teachers.passwordCreated")}
                  </p>
                </div>
                <div className="flex items-center gap-2 justify-center">
                  <span dir="ltr" className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/40 px-5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-700">
                    {createdPassword}
                  </span>
                </div>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 text-center" style={isUrdu ? urdu : undefined}>
                  {t("teachers.passwordVisibleInAccounts")}
                </p>
              </div>
              <Button
                className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl"
                onClick={() => {
                  setShowNewDialog(false);
                  setCreatedPassword(null);
                  setNewName("");
                  setNewPhone("");
                }}
                style={isUrdu ? urdu : undefined}
              >
                {t("common.ok")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="teacher-name" style={isUrdu ? urdu : undefined}>
                  {t("common.name")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="teacher-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  style={isUrdu ? urdu : undefined}
                  className="rounded-lg"
                  placeholder={t("teachers.teacherName")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teacher-phone" style={isUrdu ? urdu : undefined}>
                  {t("common.phone")}
                </Label>
                <Input
                  id="teacher-phone"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  dir="ltr"
                  className="text-right rounded-lg"
                  placeholder="03XX-XXXXXXX"
                  type="tel"
                />
              </div>
              <div className="p-3.5 rounded-xl bg-muted/40 border border-dashed border-muted-foreground/20">
                <p className="text-xs text-muted-foreground text-center" style={isUrdu ? urdu : undefined}>
                  {t("teachers.passwordVisibleInAccounts")}
                </p>
              </div>
            </div>
          )}
          {!createdPassword && (
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setShowNewDialog(false)}
                className="rounded-lg"
                style={isUrdu ? urdu : undefined}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleCreate}
                disabled={newLoading || !newName.trim()}
                className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
                style={isUrdu ? urdu : undefined}
              >
                {newLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("common.add")}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Teacher Dialog ═══ */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("teachers.editTeacher")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("teachers.updateTeacherInfo")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-teacher-name" style={isUrdu ? urdu : undefined}>
                {t("common.name")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit-teacher-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={isUrdu ? urdu : undefined}
                className="rounded-lg"
                placeholder={t("teachers.teacherName")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-teacher-phone" style={isUrdu ? urdu : undefined}>
                {t("common.phone")}
              </Label>
              <Input
                id="edit-teacher-phone"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                dir="ltr"
                className="text-right rounded-lg"
                placeholder="03XX-XXXXXXX"
                type="tel"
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
              onClick={handleEdit}
              disabled={editLoading || !editName.trim()}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {editLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Assign Class Dialog ═══ */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("teachers.assignClass")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("teachers.assignClassToTeacher")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{t("teachers.selectClass")}</Label>
              <Select
                value={assignClassId}
                onValueChange={setAssignClassId}
              >
                <SelectTrigger className="w-full rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue placeholder={t("teachers.selectClass")} />
                </SelectTrigger>
                <SelectContent>
                  {(() => {
                    const teacher = teachers.find(
                      (t) => t.id === assignTeacherId
                    );
                    const unassigned = teacher
                      ? getUnassignedClasses(teacher)
                      : classes;
                    if (unassigned.length === 0) {
                      return (
                        <SelectItem value="__none" disabled>
                          {t("teachers.allClassesAssigned")}
                        </SelectItem>
                      );
                    }
                    return unassigned.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ));
                  })()}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowAssignDialog(false)}
              className="rounded-lg"
              style={isUrdu ? urdu : undefined}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleAssign}
              disabled={assignLoading || !assignClassId || assignClassId === "__none"}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {assignLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("teachers.assignClass")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Teacher Confirmation Dialog ═══ */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>{t("teachers.deleteTeacher")}</DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("teachers.deleteConfirm")} <strong>{deleteTeacherName}</strong>? {t("teachers.deleteWarning")}
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/40 flex-shrink-0">
                  <Trash2 className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="text-sm font-bold text-red-700 dark:text-red-400" style={isUrdu ? urdu : undefined}>
                    {deleteTeacherName}
                  </p>
                  <p className="text-xs text-red-600/70 dark:text-red-400/70" style={isUrdu ? urdu : undefined}>
                    {t("teachers.deleteWarning")}
                  </p>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              className="rounded-lg"
              style={isUrdu ? urdu : undefined}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleDelete}
              disabled={deleteLoading}
              className="bg-gradient-to-l from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white rounded-xl shadow-sm shadow-red-500/20 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {deleteLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <Trash2 className="h-4 w-4" />
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
