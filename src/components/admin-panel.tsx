"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  ShieldCheck,
  ShieldX,
  Trash2,
  Crown,
  Loader2,
  Phone,
  School,
  BookOpen,
  GraduationCap,
  Calendar,
  Clock,
  Ban,
  Gift,
  Sparkles,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";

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
interface SubscriptionInfo {
  id: string;
  plan: string;
  startDate: string;
  endDate?: string;
  amount: number;
  status: string;
  paymentMethod?: string;
  notes?: string;
  createdAt: string;
}

interface NazimInfo {
  id: string;
  name: string;
  username: string;
  email?: string;
  phone?: string;
  status: string;
  isPremium: boolean;
}

interface MadrasaInfo {
  id: string;
  name: string;
  isPremium: boolean;
  approvedAt?: string;
  createdAt: string;
  nazim: NazimInfo;
  _count: {
    classes: number;
    students: number;
    users: number;
  };
  subscriptions: SubscriptionInfo[];
}

interface AdminStats {
  totalMadrasas: number;
  premiumMadrasas: number;
  totalClasses: number;
  totalStudents: number;
}

// ─── Helper: calculate remaining days ────────────────────────
function getRemainingDays(endDate?: string): number | null {
  if (!endDate) return null;
  const now = new Date();
  const end = new Date(endDate);
  const diff = end.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// ─── Helper: format remaining period ─────────────────────────
function formatRemainingPeriod(endDate?: string, t?: (key: string, params?: Record<string, string | number>) => string): string {
  const days = getRemainingDays(endDate);
  if (days === null) return t ? t("adminPanel.unlimited") : "لامحدود";
  if (days <= 0) return t ? t("adminPanel.expired") : "ختم شدہ";
  if (days === 1) return t ? t("adminPanel.day") : "1 دن";
  if (days <= 30) return t ? t("adminPanel.days", { days }) : `${days} دن`;
  const months = Math.floor(days / 30);
  const remainingDays = days % 30;
  if (remainingDays === 0) return t ? t("adminPanel.month", { months }) : `${months} مہینہ`;
  return t ? t("adminPanel.monthDays", { months, days: remainingDays }) : `${months} مہینہ ${remainingDays} دن`;
}

// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function AdminSkeleton({ dir }: { dir: string }) {
  return (
    <div className="space-y-8" dir={dir}>
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-2xl" />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ADMIN PANEL COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function AdminPanel() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const role = user?.role || "";
  const { t, dir, isUrdu } = useTranslation();

  // ── State ──
  const [madrasas, setMadrasas] = useState<MadrasaInfo[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; madrasaName: string } | null>(null);

  // Premium subscription dialog state
  const [premiumDialogOpen, setPremiumDialogOpen] = useState(false);
  const [premiumTarget, setPremiumTarget] = useState<MadrasaInfo | null>(null);
  const [premiumDuration, setPremiumDuration] = useState<7 | 30 | 365>(30);
  const [premiumLoading, setPremiumLoading] = useState(false);

  // ── Fetch madrasas ──
  const fetchMadrasas = useCallback(async () => {
    try {
      const res = await fetch("/api/admin");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setMadrasas(data.madrasas || []);
      setStats(data.stats || null);
    } catch {
      toast({ title: t("dashboard.madrasaLoadError"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (role === "ADMIN") {
      fetchMadrasas();
    } else {
      setLoading(false);
    }
  }, [role, fetchMadrasas]);

  // ── Handle admin action (APPROVE / BLOCK / DELETE) ──
  const handleAction = async (userId: string, action: string) => {
    setActionLoading(userId + action);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      const actionLabels: Record<string, string> = {
        APPROVE: t("adminPanel.approveWithTrial"),
        BLOCK: t("adminPanel.disapprove"),
        DELETE: t("adminPanel.deleteLabel"),
      };
      toast({ title: `${actionLabels[action] || action} ${t("adminPanel.actionSuccessMsg")}` });
      fetchMadrasas();
    } catch (err: any) {
      toast({ title: err.message || t("adminPanel.actionFailedMsg"), variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  // ── Premium subscription dialog ──
  const openPremiumDialog = (madrasa: MadrasaInfo) => {
    setPremiumTarget(madrasa);
    setPremiumDuration(30);
    setPremiumDialogOpen(true);
  };

  const handlePremiumCreate = async () => {
    if (!premiumTarget) return;
    setPremiumLoading(true);
    try {
      const today = new Date();
      const endDate = new Date(today.getTime() + premiumDuration * 24 * 60 * 60 * 1000);

      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaId: premiumTarget.id,
          plan: "PREMIUM",
          startDate: today.toISOString().split("T")[0],
          endDate: endDate.toISOString().split("T")[0],
          amount: 0,
          paymentMethod: "ADMIN",
          notes: t("adminPanel.premiumNotes", { days: premiumDuration }),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      const durationLabels: Record<number, string> = {
        7: t("adminPanel.trialDays", { days: 7 }),
        30: t("adminPanel.daysPeriod", { days: 30 }),
        365: t("adminPanel.annualPeriod"),
      };
      toast({ title: `${durationLabels[premiumDuration]} ${t("adminPanel.subscriptionCreated")}` });
      setPremiumDialogOpen(false);
      fetchMadrasas();
    } catch (err: any) {
      toast({ title: err.message || t("adminPanel.subscriptionCreateError"), variant: "destructive" });
    } finally {
      setPremiumLoading(false);
    }
  };

  const handlePremiumCancel = async () => {
    if (!premiumTarget) return;
    const existingSub = premiumTarget.subscriptions?.[0];
    if (!existingSub) {
      toast({ title: t("adminPanel.noActiveSubscription"), variant: "destructive" });
      return;
    }
    setPremiumLoading(true);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: existingSub.id, action: "CANCEL" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast({ title: t("adminPanel.subscriptionCancelled") });
      setPremiumDialogOpen(false);
      fetchMadrasas();
    } catch (err: any) {
      toast({ title: err.message || t("adminPanel.cancelError"), variant: "destructive" });
    } finally {
      setPremiumLoading(false);
    }
  };

  // ── Not admin ──
  if (role !== "ADMIN") {
    return (
      <div className="space-y-8" dir={dir}>
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <ShieldCheck className="h-7 w-7 text-muted-foreground/40" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">{t("adminPanel.accessRestricted")}</p>
            <p className="text-sm text-muted-foreground mt-1">{t("adminPanel.accessRestrictedDesc")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Loading ──
  if (loading) return <AdminSkeleton dir={dir} />;

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6" dir={dir}>
      {/* ── Title ── */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <ShieldCheck className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>{t("adminPanel.title")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>{t("adminPanel.subtitle")}</p>
        </div>
      </div>

      {/* ── Stats Cards ── */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 mx-auto mb-2">
                <School className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold">{stats.totalMadrasas}</p>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("dashboard.totalMadrasas")}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 mx-auto mb-2">
                <Crown className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold">{stats.premiumMadrasas}</p>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("adminPanel.premiumMadrasas")}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-900/20 dark:text-teal-400 mx-auto mb-2">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold">{stats.totalClasses}</p>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("dashboard.totalClasses")}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400 mx-auto mb-2">
                <GraduationCap className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold">{stats.totalStudents}</p>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("dashboard.totalStudents")}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Madrasas List ── */}
      {madrasas.length === 0 ? (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <School className="h-7 w-7 text-muted-foreground/40" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">{t("dashboard.noMadrasa")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {madrasas.map((m) => {
            const currentSub = m.subscriptions?.[0];
            const isPremiumActive = currentSub?.plan === "PREMIUM" && currentSub?.status === "ACTIVE";
            const remainingDays = getRemainingDays(currentSub?.endDate);
            const isExpired = remainingDays !== null && remainingDays <= 0;
            const isPending = m.nazim.status === "PENDING";
            const isApproved = m.nazim.status === "APPROVED";
            const isBlocked = m.nazim.status === "BLOCKED";

            return (
              <Card key={m.id} className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                <CardContent className="p-0">
                  {/* Top accent bar */}
                  <div className={`h-1 ${
                    isPending ? "bg-gradient-to-l from-amber-400 via-amber-300 to-amber-200" :
                    isBlocked ? "bg-gradient-to-l from-red-400 via-red-300 to-red-200" :
                    isPremiumActive ? "bg-gradient-to-l from-amber-500 via-amber-400 to-amber-300" :
                    "bg-gradient-to-l from-gray-300 via-gray-200 to-gray-300 dark:from-gray-600 dark:via-gray-500 dark:to-gray-600"
                  }`} />

                  <div className="p-4 space-y-3">
                    {/* Row 1: Madrasa info */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Left: Madrasa info */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          isPending ? "bg-amber-100 dark:bg-amber-900/30" :
                          isBlocked ? "bg-red-100 dark:bg-red-900/30" :
                          isPremiumActive ? "bg-amber-100 dark:bg-amber-900/30" :
                          "bg-gray-100 dark:bg-gray-800/30"
                        }`}>
                          <School className={`h-5 w-5 ${
                            isPending ? "text-amber-600 dark:text-amber-400" :
                            isBlocked ? "text-red-600 dark:text-red-400" :
                            isPremiumActive ? "text-amber-600 dark:text-amber-400" :
                            "text-gray-500 dark:text-gray-400"
                          }`} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm truncate" style={isUrdu ? urdu : undefined}>{m.name}</h3>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                              {t("dashboard.nazim")}: {m.nazim.name}
                            </p>
                            {m.nazim.phone && (
                              <p className="text-xs text-muted-foreground flex items-center gap-0.5">
                                <Phone className="h-3 w-3" />
                                <span dir="ltr">{m.nazim.phone}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Status + Subscription info */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Status badge */}
                        {isPending && (
                          <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700" style={isUrdu ? urdu : undefined}>
                            {t("adminPanel.pendingLabel")}
                          </Badge>
                        )}
                        {isApproved && (
                          <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700" style={isUrdu ? urdu : undefined}>
                            {t("adminPanel.approvedLabel")}
                          </Badge>
                        )}
                        {isBlocked && (
                          <Badge variant="outline" className="bg-red-100 text-red-700 border-red-300 dark:bg-red-900/30 dark:text-red-400 dark:border-red-700" style={isUrdu ? urdu : undefined}>
                            {t("adminPanel.blockedLabel")}
                          </Badge>
                        )}

                        {/* Premium badge + remaining period */}
                        {isPremiumActive && !isExpired && (
                          <>
                            <Badge className="bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700 gap-1" variant="outline" style={isUrdu ? urdu : undefined}>
                              <Crown className="h-3 w-3" />
                              {t("adminPanel.premium")}
                            </Badge>
                            <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-0.5 font-medium" style={isUrdu ? urdu : undefined}>
                              <Clock className="h-3 w-3" />
                              {formatRemainingPeriod(currentSub?.endDate, t)}
                            </span>
                          </>
                        )}
                        {!isPremiumActive && isApproved && (
                          <Badge variant="outline" className="text-muted-foreground" style={isUrdu ? urdu : undefined}>
                            {t("adminPanel.basicLabel")}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Action buttons */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Button 1: Approve / Disapprove */}
                      {isPending && (
                        <Button
                          size="sm"
                          className="h-8 px-3 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm"
                          onClick={() => handleAction(m.nazim.id, "APPROVE")}
                          disabled={actionLoading === m.nazim.id + "APPROVE"}
                          style={isUrdu ? urdu : undefined}
                        >
                          {actionLoading === m.nazim.id + "APPROVE" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          {t("dashboard.approve")}
                        </Button>
                      )}
                      {isApproved && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs gap-1.5 text-red-600 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-800/50 dark:hover:bg-red-900/20 rounded-lg"
                          onClick={() => handleAction(m.nazim.id, "BLOCK")}
                          disabled={actionLoading === m.nazim.id + "BLOCK"}
                          style={isUrdu ? urdu : undefined}
                        >
                          {actionLoading === m.nazim.id + "BLOCK" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldX className="h-3.5 w-3.5" />}
                          {t("dashboard.block")}
                        </Button>
                      )}
                      {isBlocked && (
                        <Button
                          size="sm"
                          className="h-8 px-3 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm"
                          onClick={() => handleAction(m.nazim.id, "APPROVE")}
                          disabled={actionLoading === m.nazim.id + "APPROVE"}
                          style={isUrdu ? urdu : undefined}
                        >
                          {actionLoading === m.nazim.id + "APPROVE" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          {t("dashboard.approve")}
                        </Button>
                      )}

                      {/* Button 2: Premium */}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 text-xs gap-1.5 text-amber-600 border-amber-200 hover:bg-amber-50 dark:text-amber-400 dark:border-amber-800/50 dark:hover:bg-amber-900/20 rounded-lg"
                        onClick={() => openPremiumDialog(m)}
                        style={isUrdu ? urdu : undefined}
                      >
                        <Crown className="h-3.5 w-3.5" />
                        {t("common.premium")}
                      </Button>

                      {/* Button 3: Delete */}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 text-xs gap-1.5 text-orange-600 border-orange-200 hover:bg-orange-50 dark:text-orange-400 dark:border-orange-800/50 dark:hover:bg-orange-900/20 rounded-lg"
                        onClick={() => setDeleteTarget({ id: m.nazim.id, name: m.nazim.name, madrasaName: m.name })}
                        style={isUrdu ? urdu : undefined}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("adminPanel.deleteLabel")}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Delete Confirmation Dialog ── */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
      >
        <AlertDialogContent dir={dir} className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-right" style={isUrdu ? urdu : undefined}>{t("adminPanel.deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="text-right space-y-2" style={isUrdu ? urdu : undefined}>
              <span>{t("adminPanel.deleteConfirmDesc")} <strong>{deleteTarget?.name}</strong> {t("adminPanel.deleteConfirmDesc2")}</span>
              <br />
              <span className="text-orange-600 dark:text-orange-400">
                {t("adminPanel.deleteConfirmWarning").replace("مدرسہ", `مدرسہ "${deleteTarget?.madrasaName}"`).replace("The maktab", `The maktab "${deleteTarget?.madrasaName}"`)}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel style={isUrdu ? urdu : undefined}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-orange-600 hover:bg-orange-700 text-white gap-1.5"
              style={isUrdu ? urdu : undefined}
              onClick={() => {
                if (deleteTarget) {
                  handleAction(deleteTarget.id, "DELETE");
                  setDeleteTarget(null);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Premium Subscription Dialog ── */}
      <Dialog open={premiumDialogOpen} onOpenChange={setPremiumDialogOpen}>
        <DialogContent dir={dir} style={isUrdu ? urdu : undefined} className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2" style={isUrdu ? urdu : undefined}>
              <Crown className="h-5 w-5 text-amber-500" />
              {t("adminPanel.premiumSubscription")}
            </DialogTitle>
            <DialogDescription className="text-right" style={isUrdu ? urdu : undefined}>
              {premiumTarget?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Current subscription status */}
            {premiumTarget?.subscriptions?.[0] && premiumTarget.subscriptions[0].status === "ACTIVE" && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 p-3 space-y-1">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300" style={isUrdu ? urdu : undefined}>
                  {t("adminPanel.currentSubscription")} {premiumTarget.subscriptions[0].plan === "PREMIUM" ? t("adminPanel.premium") : t("adminPanel.basicLabel")} {t("adminPanel.activeSubscription")}
                </p>
                {premiumTarget.subscriptions[0].endDate && (
                  <p className="text-xs text-amber-700 dark:text-amber-400" style={isUrdu ? urdu : undefined}>
                    {t("adminPanel.expiry")} {formatRemainingPeriod(premiumTarget.subscriptions[0].endDate, t)}
                  </p>
                )}
              </div>
            )}

            {/* Duration selection */}
            <div className="space-y-3">
              <p className="text-sm font-semibold text-right" style={isUrdu ? urdu : undefined}>{t("adminPanel.selectDuration")}</p>
              <div className="grid grid-cols-3 gap-3">
                {/* 7 Days - Trial */}
                <button
                  type="button"
                  onClick={() => setPremiumDuration(7)}
                  className={`rounded-xl border-2 p-3 text-center transition-all ${
                    premiumDuration === 7
                      ? "border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-900/20"
                      : "border-muted bg-background hover:border-amber-200 dark:hover:border-amber-800"
                  }`}
                >
                  <Gift className={`h-5 w-5 mx-auto mb-1 ${premiumDuration === 7 ? "text-amber-500" : "text-muted-foreground"}`} />
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">7</p>
                  <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("adminPanel.daysTrial")}</p>
                </button>

                {/* 30 Days */}
                <button
                  type="button"
                  onClick={() => setPremiumDuration(30)}
                  className={`rounded-xl border-2 p-3 text-center transition-all ${
                    premiumDuration === 30
                      ? "border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-900/20"
                      : "border-muted bg-background hover:border-amber-200 dark:hover:border-amber-800"
                  }`}
                >
                  <Calendar className={`h-5 w-5 mx-auto mb-1 ${premiumDuration === 30 ? "text-amber-500" : "text-muted-foreground"}`} />
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">30</p>
                  <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("adminPanel.daysLabel")}</p>
                </button>

                {/* 365 Days */}
                <button
                  type="button"
                  onClick={() => setPremiumDuration(365)}
                  className={`rounded-xl border-2 p-3 text-center transition-all relative ${
                    premiumDuration === 365
                      ? "border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-900/20"
                      : "border-muted bg-background hover:border-amber-200 dark:hover:border-amber-800"
                  }`}
                >
                  <Sparkles className={`h-5 w-5 mx-auto mb-1 ${premiumDuration === 365 ? "text-amber-500" : "text-muted-foreground"}`} />
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">365</p>
                  <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("adminPanel.daysAnnual")}</p>
                </button>
              </div>

              {/* End date preview */}
              <p className="text-xs text-muted-foreground text-center" style={isUrdu ? urdu : undefined}>
                {t("adminPanel.expiryEnd")} {new Date(new Date().getTime() + premiumDuration * 24 * 60 * 60 * 1000).toLocaleDateString(isUrdu ? "ur-PK" : "en-US")}
              </p>
            </div>
          </div>

          <DialogFooter className="flex-row gap-2">
            {/* Cancel existing subscription button */}
            {premiumTarget?.subscriptions?.[0] && premiumTarget.subscriptions[0].status === "ACTIVE" && (
              <Button
                variant="destructive"
                onClick={handlePremiumCancel}
                disabled={premiumLoading}
                style={isUrdu ? urdu : undefined}
                className="gap-1.5 mr-auto"
              >
                {premiumLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                {t("adminPanel.cancelSubscription")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setPremiumDialogOpen(false)} style={isUrdu ? urdu : undefined}>{t("adminPanel.closeLabel")}</Button>
            <Button onClick={handlePremiumCreate} disabled={premiumLoading} style={isUrdu ? urdu : undefined} className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white">
              {premiumLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
              {t("adminPanel.confirmLabel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
