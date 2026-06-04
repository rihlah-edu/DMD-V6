"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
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
  Megaphone,
  Plus,
  Trash2,
  Loader2,
  Clock,
  Users,
  User,
  EyeOff,
  Bell,
  BellOff,
  Search,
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
  username?: string;
  phone?: string;
  role?: string;
  status?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
  madrasaIsPremium?: boolean;
}

// ─── Data types ──────────────────────────────────────────────
interface AnnouncementInfo {
  id: string;
  title: string;
  content: string;
  expiryDate: string | null;
  targetRole: string;
  targetType: string;
  targetUserId: string | null;
  isActive: boolean;
  createdAt: string;
  creator?: { id: string; name: string };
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

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function AnnouncementsSkeleton({ dir }: { dir: "rtl" | "ltr" }) {
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ANNOUNCEMENTS MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Announcements() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const role = user?.role || "";

  // ── State ──
  const [announcements, setAnnouncements] = useState<AnnouncementInfo[]>([]);
  const [loading, setLoading] = useState(true);

  // ── New announcement dialog ──
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newExpiryDate, setNewExpiryDate] = useState("");
  const [newTargetRole, setNewTargetRole] = useState("USTAD");
  const [newTargetType, setNewTargetType] = useState("GROUP");
  const [newTargetUserId, setNewTargetUserId] = useState("");
  const [newLoading, setNewLoading] = useState(false);

  // ── Delete confirmation ──
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteAnnId, setDeleteAnnId] = useState("");
  const [deleteAnnTitle, setDeleteAnnTitle] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ── Teachers list for individual targeting ──
  const [teachers, setTeachers] = useState<any[]>([]);
  const [parents, setParents] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // ── Filter ──
  const [filterRole, setFilterRole] = useState<string>("ALL");

  // ── Search ──
  const [searchQuery, setSearchQuery] = useState("");

  // ── Fetch announcements ──
  const fetchData = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ announcements: AnnouncementInfo[] }>(`/api/announcements?madrasaId=${madrasaId}&showAll=true`, { madrasaId });
      if (data) {
        setAnnouncements(data.announcements || []);
      }
    } catch {
      toast({
        title: t("announcements.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, t]);

  // ── Fetch teachers & parents for individual targeting ──
  const fetchUsers = useCallback(async () => {
    if (!madrasaId) return;
    setUsersLoading(true);
    try {
      const [{ data: teachersData }, { data: parentsData }] = await Promise.all([
        cachedFetch<{ teachers: any[] }>(`/api/teachers?madrasaId=${madrasaId}`, { madrasaId }),
        cachedFetch<{ parents: any[] }>(`/api/parents?madrasaId=${madrasaId}`, { madrasaId }),
      ]);
      if (teachersData) {
        setTeachers(teachersData.teachers || []);
      } else {
        console.error("Teachers fetch failed");
      }
      if (parentsData) {
        setParents(parentsData.parents || []);
      } else {
        console.error("Parents fetch failed");
      }
    } catch (err) {
      console.error("Fetch users error:", err);
    } finally {
      setUsersLoading(false);
    }
  }, [madrasaId]);

  useEffect(() => {
    fetchData();
    fetchUsers();
  }, [fetchData, fetchUsers]);

  // ── Create new announcement ──
  const handleCreate = async () => {
    if (!newTitle.trim()) {
      toast({ title: t("announcements.enterTitle"), variant: "destructive" });
      return;
    }
    if (!newContent.trim()) {
      toast({ title: t("announcements.enterContent"), variant: "destructive" });
      return;
    }
    if (newTargetType === "INDIVIDUAL" && !newTargetUserId) {
      toast({ title: t("announcements.selectTargetUser"), variant: "destructive" });
      return;
    }
    setNewLoading(true);
    try {
      const res = await queuedFetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaId,
          title: newTitle.trim(),
          content: newContent.trim(),
          expiryDate: newExpiryDate || null,
          targetRole: newTargetRole,
          targetType: newTargetType,
          targetUserId: newTargetType === "INDIVIDUAL" ? newTargetUserId : null,
        }),
      }, { invalidatePatterns: ["/api/announcements"], madrasaId });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: data.error || t("announcements.announcementCreateError"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("announcements.announcementCreated") });
      setShowNewDialog(false);
      setNewTitle("");
      setNewContent("");
      setNewExpiryDate("");
      setNewTargetRole("USTAD");
      setNewTargetType("GROUP");
      setNewTargetUserId("");
      fetchData();
    } catch {
      toast({
        title: t("announcements.announcementCreateError"),
        variant: "destructive",
      });
    } finally {
      setNewLoading(false);
    }
  };

  // ── Delete announcement ──
  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      const res = await queuedFetch("/api/announcements", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteAnnId }),
      }, { invalidatePatterns: ["/api/announcements"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        toast({
          title: data.error || t("announcements.announcementDeleteError"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("announcements.announcementDeleted") });
      setShowDeleteDialog(false);
      fetchData();
    } catch (err: any) {
      toast({
        title: err.message || t("announcements.announcementDeleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Deactivate announcement ──
  const handleDeactivate = async (id: string) => {
    try {
      const res = await queuedFetch("/api/announcements", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isActive: false }),
      }, { invalidatePatterns: ["/api/announcements"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        toast({
          title: data.error || t("announcements.announcementDeactivateError"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t("announcements.announcementDeactivated") });
      fetchData();
    } catch {
      toast({
        title: t("announcements.announcementDeactivateError"),
        variant: "destructive",
      });
    }
  };

  // ── Open delete dialog ──
  const openDeleteDialog = (ann: AnnouncementInfo) => {
    setDeleteAnnId(ann.id);
    setDeleteAnnTitle(ann.title);
    setShowDeleteDialog(true);
  };

  // ── Stats ──
  const today = new Date();
  const totalAnnouncements = announcements.length;
  const activeAnnouncements = announcements.filter(
    (a) => a.isActive && (!a.expiryDate || new Date(a.expiryDate) > today)
  ).length;
  const expiredAnnouncements = announcements.filter(
    (a) => a.expiryDate && new Date(a.expiryDate) <= today
  ).length;

  // ── Filtered announcements ──
  const filteredAnnouncements = announcements
    .filter((a) => filterRole === "ALL" || a.targetRole === filterRole)
    .filter(
      (a) =>
        !searchQuery.trim() ||
        a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.content.toLowerCase().includes(searchQuery.toLowerCase())
    );

  // ── Target users for individual select ──
  const targetUsers = newTargetRole === "USTAD" ? teachers : parents;

  // ── Loading ──
  if (loading) return <AnnouncementsSkeleton dir={dir} />;

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Title ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-900/30 dark:to-amber-800/10">
            <Megaphone className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={isUrdu ? urdu : undefined}>
              {t("announcements.title")}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {t("announcements.subtitle")}
            </p>
          </div>
        </div>
        {(role === "NAZIM" || role === "ADMIN") && (
          <Button
            className="gap-2 bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white rounded-2xl shadow-md shadow-amber-200 dark:shadow-amber-900/30"
            onClick={() => {
              setNewTitle("");
              setNewContent("");
              setNewExpiryDate("");
              setNewTargetRole("USTAD");
              setNewTargetType("GROUP");
              setNewTargetUserId("");
              fetchUsers(); // Re-fetch users when dialog opens
              setShowNewDialog(true);
            }}
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {t("announcements.newAnnouncement")}
          </Button>
        )}
      </div>

      {/* ── Quick Stats Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="rounded-2xl border-0 shadow-sm stat-card-decorated stat-card-emerald">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <Megaphone className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{totalAnnouncements}</p>
              <p className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("announcements.totalAnnouncements")}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm stat-card-decorated bg-teal-50/50 dark:bg-teal-900/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-900/30">
              <Bell className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-teal-700 dark:text-teal-400">{activeAnnouncements}</p>
              <p className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("announcements.activeAnnouncements")}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm stat-card-decorated bg-gray-50/50 dark:bg-gray-800/30">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800/50">
              <BellOff className="h-5 w-5 text-gray-500 dark:text-gray-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-600 dark:text-gray-400">{expiredAnnouncements}</p>
              <p className="text-[11px] text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("announcements.expiredAnnouncements")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Search / Filter Bar ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        {/* Search input */}
        <div className="relative flex-1 w-full">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("announcements.searchPlaceholder")}
            className="search-input w-full text-sm"
            style={isUrdu ? urdu : undefined}
            dir={dir}
          />
        </div>
        {/* Role filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground font-medium" style={isUrdu ? urdu : undefined}>
            {t("announcements.filter")}:
          </span>
          {["ALL", "USTAD", "PARENT"].map((val) => {
            const labelMap: Record<string, string> = {
              ALL: t("announcements.all"),
              USTAD: t("announcements.teachers"),
              PARENT: t("announcements.parents"),
            };
            return (
              <Button
                key={val}
                variant={filterRole === val ? "default" : "outline"}
                size="sm"
                className={`rounded-xl text-xs h-8 ${
                  filterRole === val
                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                    : "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20"
                }`}
                onClick={() => setFilterRole(val)}
                style={isUrdu ? urdu : undefined}
              >
                {labelMap[val]}
              </Button>
            );
          })}
        </div>
      </div>

      {/* ── Announcements List ── */}
      {filteredAnnouncements.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-16 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-900/20 mx-auto mb-4">
              <Megaphone className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="text-muted-foreground font-medium">{t("announcements.noAnnouncements")}</p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              {t("announcements.addAnnouncementHint")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((ann) => {
            const isExpired =
              ann.expiryDate && new Date(ann.expiryDate) < new Date();
            const isAnnActive = ann.isActive && !isExpired;
            const targetRoleLabel =
              ann.targetRole === "USTAD" ? t("announcements.teachers") : t("announcements.parents");
            const targetTypeLabel =
              ann.targetType === "GROUP" ? t("announcements.group") : t("announcements.individual");

            return (
              <Card
                key={ann.id}
                className={`rounded-2xl border-0 shadow-sm overflow-hidden transition-all hover:shadow-md relative ${
                  !ann.isActive
                    ? "opacity-50"
                    : isExpired
                    ? "opacity-60"
                    : ""
                }`}
              >
                {/* Colored top border */}
                <div className={`h-1 ${
                  isAnnActive
                    ? "bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-700 dark:via-emerald-600 dark:to-emerald-500"
                    : "bg-gradient-to-l from-gray-300 via-gray-200 to-gray-100 dark:from-gray-600 dark:via-gray-700 dark:to-gray-800"
                }`} />
                {/* Accent bar */}
                <div className={`absolute inset-y-1 ${isUrdu ? "left-0" : "right-0"} w-0.5 ${
                  isAnnActive
                    ? "bg-emerald-400 dark:bg-emerald-500"
                    : "bg-gray-300 dark:bg-gray-600"
                }`} />
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-2">
                      {/* Title row */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                          {ann.title}
                        </h4>
                        <Badge
                          className="rounded-lg text-[10px] px-1.5 py-0 bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700"
                          style={isUrdu ? urdu : undefined}
                        >
                          {targetRoleLabel}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="rounded-lg text-[10px] px-1.5 py-0"
                          style={isUrdu ? urdu : undefined}
                        >
                          {targetTypeLabel}
                        </Badge>
                        {!ann.isActive && (
                          <Badge
                            variant="secondary"
                            className="rounded-lg text-[10px] px-1.5 py-0 bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                            style={isUrdu ? urdu : undefined}
                          >
                            {t("announcements.deactivated")}
                          </Badge>
                        )}
                        {isExpired && (
                          <Badge
                            variant="secondary"
                            className="rounded-lg text-[10px] px-1.5 py-0 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400"
                            style={isUrdu ? urdu : undefined}
                          >
                            {t("announcements.expired")}
                          </Badge>
                        )}
                      </div>

                      {/* Content */}
                      <p
                        className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed"
                        style={isUrdu ? urdu : undefined}
                      >
                        {ann.content}
                      </p>

                      {/* Meta info */}
                      <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground/70">
                        <span className="flex items-center gap-1" style={isUrdu ? urdu : undefined}>
                          <Clock className="h-3 w-3" />
                          {formatUrduDate(ann.createdAt)}
                        </span>
                        {ann.creator && (
                          <span style={isUrdu ? urdu : undefined}>
                            {ann.creator.name}
                          </span>
                        )}
                        {ann.expiryDate && (
                          <span style={isUrdu ? urdu : undefined}>
                            {t("announcements.expiry")}: {formatUrduDate(ann.expiryDate)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {(role === "NAZIM" || role === "ADMIN") && (
                      <div className="flex items-center gap-1 shrink-0">
                        {ann.isActive && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 dark:hover:text-amber-400 dark:hover:bg-amber-900/20 rounded-xl"
                            onClick={() => handleDeactivate(ann.id)}
                            aria-label={t("announcements.deactivateLabel")}
                          >
                            <EyeOff className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl"
                          onClick={() => openDeleteDialog(ann)}
                          aria-label={t("common.delete")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ═══ New Announcement Dialog ═══ */}
      <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <Megaphone className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              {t("announcements.createAnnouncement")}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("announcements.enterDetails")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="ann-title" style={isUrdu ? urdu : undefined}>
                {t("announcements.announcementTitle")} *
              </Label>
              <Input
                id="ann-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("announcements.titlePlaceholder")}
                className="rounded-xl h-10"
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="ann-content" style={isUrdu ? urdu : undefined}>
                {t("announcements.content")} *
              </Label>
              <Textarea
                id="ann-content"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("announcements.contentPlaceholder")}
                className="rounded-xl min-h-[100px] resize-none"
                rows={4}
              />
            </div>

            {/* Target Role */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{t("announcements.targetRole")} *</Label>
              <Select
                value={newTargetRole}
                onValueChange={(val) => {
                  setNewTargetRole(val);
                  setNewTargetUserId("");
                }}
              >
                <SelectTrigger className="rounded-xl" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USTAD">{t("announcements.teachers")}</SelectItem>
                  <SelectItem value="PARENT">{t("announcements.parents")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Target Type */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{t("announcements.targetType")} *</Label>
              <Select
                value={newTargetType}
                onValueChange={(val) => {
                  setNewTargetType(val);
                  setNewTargetUserId("");
                }}
              >
                <SelectTrigger className="rounded-xl" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GROUP">{t("announcements.group")}</SelectItem>
                  <SelectItem value="INDIVIDUAL">{t("announcements.individual")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Individual Target User */}
            {newTargetType === "INDIVIDUAL" && (
              <div className="space-y-2">
                <Label style={isUrdu ? urdu : undefined}>{t("announcements.selectUser")} *</Label>
                {usersLoading ? (
                  <div className="flex items-center gap-2 h-10 px-3 rounded-xl border bg-muted/50">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("common.loading")}</span>
                  </div>
                ) : (
                  <Select
                    value={newTargetUserId}
                    onValueChange={setNewTargetUserId}
                  >
                    <SelectTrigger className="rounded-xl" style={isUrdu ? urdu : undefined}>
                      <SelectValue
                        placeholder={
                          newTargetRole === "USTAD"
                            ? t("announcements.selectTeacher")
                            : t("announcements.selectParent")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {targetUsers.length === 0 ? (
                        <SelectItem value="__none" disabled>
                          {newTargetRole === "USTAD"
                            ? t("announcements.noTeacherAvailable")
                            : t("announcements.noParentAvailable")}
                        </SelectItem>
                      ) : (
                        targetUsers.map((u: any) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
                {targetUsers.length === 0 && !usersLoading && (
                  <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                    {newTargetRole === "USTAD"
                      ? t("announcements.noTeacherAvailable")
                      : t("announcements.noParentAvailable")}
                  </p>
                )}
              </div>
            )}

            {/* Expiry Date */}
            <div className="space-y-2">
              <Label htmlFor="ann-expiry" style={isUrdu ? urdu : undefined}>
                {t("announcements.expiryDate")}
              </Label>
              <Input
                id="ann-expiry"
                type="date"
                value={newExpiryDate}
                onChange={(e) => setNewExpiryDate(e.target.value)}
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
                !newContent.trim() ||
                (newTargetType === "INDIVIDUAL" && !newTargetUserId)
              }
              className="bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white rounded-xl shadow-sm gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {newLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("announcements.createAnnouncement")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation Dialog ═══ */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle style={isUrdu ? urdu : undefined}>
              {t("announcements.deleteConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription style={isUrdu ? urdu : undefined}>
              {t("announcements.deleteAnnouncement")} &ldquo;{deleteAnnTitle}&rdquo; {t("announcements.deleteConfirmDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel
              style={isUrdu ? urdu : undefined}
              disabled={deleteLoading}
              className="rounded-xl"
            >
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
