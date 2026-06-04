"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Users,
  UserCheck,
  Copy,
  GraduationCap,
  Phone,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  KeyRound,
  LogIn,
  Shield,
  UserPlus,
  Hash,
  Search,
  Lock,
  Crown,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
import { cachedFetch, queuedFetch } from "@/lib/data-cache";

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

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

interface SessionUser {
  id?: string;
  name?: string;
  role?: string;
  madrasaId?: string;
  madrasaName?: string;
  isPremium?: boolean;
}

interface TeacherInfo {
  id: string;
  name: string;
  username: string;
  phone?: string;
  plainPassword?: string;
  status: string;
  teacherClasses: { class: { id: string; name: string } }[];
}

interface StudentInfo {
  id: string;
  name: string;
  fatherName: string;
  rollNumber: string;
  fatherWhatsapp?: string;
  currentClass?: { id: string; name: string };
}

function AccountsSkeleton({ dir }: { dir: "rtl" | "ltr" }) {
  return (
    <div className="space-y-8" dir={dir}>
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

export default function Accounts() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();
  const user = (session?.user || {}) as SessionUser;
  const madrasaId = user.madrasaId || "";
  const isPremium = user.isPremium || false;

  const [teachers, setTeachers] = useState<TeacherInfo[]>([]);
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [teacherSearch, setTeacherSearch] = useState("");
  const [parentSearch, setParentSearch] = useState("");
  const [teacherCurrentPage, setTeacherCurrentPage] = useState(1);
  const [teacherPerPage, setTeacherPerPage] = useState(10);
  const [parentCurrentPage, setParentCurrentPage] = useState(1);
  const [parentPerPage, setParentPerPage] = useState(10);

  const fetchData = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const [{ data: teachersData }, { data: studentsData }] = await Promise.all([
        cachedFetch<{ teachers: TeacherInfo[] }>(`/api/teachers?madrasaId=${madrasaId}`, { madrasaId }),
        cachedFetch<{ students: StudentInfo[] }>(`/api/students?madrasaId=${madrasaId}&isActive=true`, { madrasaId }),
      ]);
      if (teachersData) {
        setTeachers(teachersData.teachers || []);
      }
      if (studentsData) {
        setStudents(studentsData.students || []);
      }
    } catch {
      toast({ title: t("accounts.loadError"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const copyToClipboard = async (text: string, label: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({ title: t("accounts.copied", { label }) });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({ title: t("accounts.copyError"), variant: "destructive" });
    }
  };

  const regeneratePassword = async (teacherId: string, teacherName: string) => {
    setRegeneratingId(teacherId);
    try {
      const res = await queuedFetch(`/api/teachers/${teacherId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REGENERATE_PASSWORD" }),
      }, { invalidatePatterns: ["/api/accounts", "/api/teachers"], madrasaId });

      const data = await res.json();

      if (!res.ok) {
        toast({ title: data.error || t("accounts.regenerateFailed"), variant: "destructive" });
        return;
      }

      setTeachers((prev) =>
        prev.map((t) =>
          t.id === teacherId ? { ...t, plainPassword: data.newPassword } : t
        )
      );

      toast({
        title: t("accounts.passwordRegenerated", { name: teacherName }),
        description: t("accounts.newPasswordLabel", { password: data.newPassword }),
      });
    } catch {
      toast({ title: t("accounts.regenerateError"), variant: "destructive" });
    } finally {
      setRegeneratingId(null);
    }
  };

  // Generate parent password from phone number
  const getParentPassword = (phone?: string): string => {
    if (!phone) return "---";
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 6) return "---";
    return digits.slice(0, 3) + digits.slice(-3);
  };

  // Format phone number for WhatsApp (convert to international format)
  const formatPhoneForWhatsApp = (phone?: string): string => {
    if (!phone) return "";
    const digits = phone.replace(/\D/g, "");
    // Pakistani number starting with 0, e.g. 03123456789 → 923123456789
    if (digits.startsWith("0")) {
      return "92" + digits.slice(1);
    }
    // Already includes country code 92
    if (digits.startsWith("92")) {
      return digits;
    }
    // Assume it's a local number without prefix
    return "92" + digits;
  };

  // Generate teacher WhatsApp message
  const getTeacherWhatsAppUrl = (teacher: TeacherInfo): string | null => {
    if (!teacher.phone) return null;
    const phone = formatPhoneForWhatsApp(teacher.phone);
    const message = `السلام علیکم!\nآپ کو استاد کے طور پر رجسٹر کیا گیا ہے۔\nلاگ ان کرنے کا طریقہ:\n1: ایپ کھولیں\n2: اپنے مدرسے کا نام اور 4 ہندسوں کا کوڈ درج کریں\n3: "استاد" منتخب کریں\n4: یوزر نیم: ${teacher.username}\n5: پاسورڈ: ${teacher.plainPassword || ""}\n6: لاگ ان پر کلک کریں\n\nڈیجیٹل مکتب ڈائری`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  // Generate parent WhatsApp message
  const getParentWhatsAppUrl = (student: StudentInfo): string | null => {
    if (!student.fatherWhatsapp) return null;
    const phone = formatPhoneForWhatsApp(student.fatherWhatsapp);
    const parentPass = getParentPassword(student.fatherWhatsapp);
    const message = `السلام علیکم!\nآپ کو والد کے طور پر رجسٹر کیا گیا ہے۔\nلاگ ان کرنے کا طریقہ:\n1: ایپ کھولیں\n2: اپنے مدرسے کا نام اور 4 ہندسوں کا کوڈ درج کریں\n3: "والدین" منتخب کریں\n4: رول نمبر: ${student.rollNumber}\n5: پاسورڈ: ${parentPass}\n6: لاگ ان پر کلک کریں\n\nڈیجیٹل مکتب ڈائری`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  // Filter teachers
  const filteredTeachers = teachers.filter((t) => {
    if (!teacherSearch.trim()) return true;
    const q = teacherSearch.trim().toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.phone?.includes(q) ||
      t.teacherClasses?.some((tc) => tc.class.name.toLowerCase().includes(q)) ||
      t.plainPassword?.includes(q)
    );
  });

  // Filter students/parents
  const filteredStudents = students.filter((s) => {
    if (!parentSearch.trim()) return true;
    const q = parentSearch.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.fatherName.toLowerCase().includes(q) ||
      s.rollNumber.toLowerCase().includes(q) ||
      s.currentClass?.name.toLowerCase().includes(q) ||
      s.fatherWhatsapp?.includes(q)
    );
  });

  // ── Teacher pagination ──
  const teacherTotalPages = Math.max(1, Math.ceil(filteredTeachers.length / teacherPerPage));
  const teacherSafePage = Math.min(teacherCurrentPage, teacherTotalPages);
  const teacherStartIndex = (teacherSafePage - 1) * teacherPerPage;
  const teacherEndIndex = Math.min(teacherStartIndex + teacherPerPage, filteredTeachers.length);
  const paginatedTeachers = filteredTeachers.slice(teacherStartIndex, teacherEndIndex);

  // ── Parent pagination ──
  const parentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / parentPerPage));
  const parentSafePage = Math.min(parentCurrentPage, parentTotalPages);
  const parentStartIndex = (parentSafePage - 1) * parentPerPage;
  const parentEndIndex = Math.min(parentStartIndex + parentPerPage, filteredStudents.length);
  const paginatedStudents = filteredStudents.slice(parentStartIndex, parentEndIndex);

  // Reset teacher page when search changes
  useEffect(() => { setTeacherCurrentPage(1); }, [teacherSearch]);
  // Reset parent page when search changes
  useEffect(() => { setParentCurrentPage(1); }, [parentSearch]);

  if (loading) return <AccountsSkeleton dir={dir} />;

  // ─── Password Pill Component ───
  const PasswordPill = ({
    password,
    copyId,
    accentColor = "emerald",
  }: {
    password: string;
    copyId: string;
    accentColor?: "emerald" | "amber";
  }) => {
    const isCopied = copiedId === copyId;
    const colorConfig = {
      emerald: {
        pill: "bg-gradient-to-l from-emerald-50 to-emerald-100/60 dark:from-emerald-900/30 dark:to-emerald-800/20 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300",
        copyBtn: "text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300",
        copiedIcon: "text-emerald-500",
      },
      amber: {
        pill: "bg-gradient-to-l from-amber-50 to-amber-100/60 dark:from-amber-900/30 dark:to-amber-800/20 border-amber-200 dark:border-amber-700/50 text-amber-800 dark:text-amber-300",
        copyBtn: "text-amber-400 hover:text-amber-600 dark:hover:text-amber-300",
        copiedIcon: "text-amber-500",
      },
    };
    const colors = colorConfig[accentColor];

    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 shadow-sm transition-all duration-200 hover:shadow-md group/pill">
        <button
          onClick={() => copyToClipboard(password, t("accounts.passwordLabel"), copyId)}
          className={`transition-all duration-200 p-0.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 ${colors.copyBtn}`}
          title={t("accounts.copyLabel")}
        >
          {isCopied ? (
            <CheckCircle2 className={`h-3.5 w-3.5 ${colors.copiedIcon} animate-[scaleIn_0.2s_ease-out]`} />
          ) : (
            <Copy className="h-3.5 w-3.5 opacity-60 group-hover/pill:opacity-100 transition-opacity" />
          )}
        </button>
        <span
          dir="ltr"
          className="inline-block rounded-md px-2.5 py-1 text-sm font-mono font-semibold tracking-wider"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          <span className={`${colors.pill} rounded-md px-1.5 py-0.5`}>
            {password}
          </span>
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-8" dir={dir}>
      {/* ═══ Header ═══ */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-bl from-primary/20 to-primary/5 dark:from-primary/30 dark:to-primary/10 shadow-sm">
          <Users className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={isUrdu ? urdu : undefined}>
            {t("accounts.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 font-medium" style={isUrdu ? urdu : undefined}>
            {t("accounts.subtitle")}
          </p>
        </div>
      </div>

      {/* ═══ Quick Stats ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
        <Card className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>{t("accounts.teachersLabel")}</p>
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
                <p className="text-sm text-muted-foreground/80 font-medium" style={isUrdu ? urdu : undefined}>{t("accounts.parentsLabel")}</p>
                <p className="text-3xl font-bold text-amber-700 dark:text-amber-400 mt-1" style={isUrdu ? urdu : undefined}>
                  {students.length}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100/80 dark:bg-amber-900/30 shadow-sm">
                <GraduationCap className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══ Teacher Accounts ═══ */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-emerald-400 to-emerald-300 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
        <CardHeader className="bg-emerald-50/40 dark:bg-emerald-900/10 border-b border-emerald-100 dark:border-emerald-800/30 px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30 shadow-sm">
                  <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                {t("accounts.teacherAccounts")}
              </CardTitle>
              <CardDescription style={isUrdu ? urdu : undefined} className="text-right text-xs mt-1">
                {t("accounts.teacherLoginDesc")}
              </CardDescription>
            </div>
            {/* Search Bar */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400 dark:text-emerald-500" />
              <Input
                placeholder={t("accounts.searchTeacher")}
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                className="pr-10 h-9 rounded-xl border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/30 dark:bg-emerald-900/10 focus-visible:ring-emerald-400/30 text-sm"
                style={isUrdu ? urdu : undefined}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 md:p-6">
          {teachers.length === 0 ? (
            <div className="py-16 text-center" style={isUrdu ? urdu : undefined}>
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/20">
                <UserCheck className="h-10 w-10 text-emerald-700 dark:text-emerald-300" />
              </div>
              <p className="text-base font-semibold text-muted-foreground/80">{t("accounts.noTeachers")}</p>
              <p className="text-sm mt-1.5 text-muted-foreground/80">{t("accounts.addTeacherHint")}</p>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="py-12 text-center" style={isUrdu ? urdu : undefined}>
              <Search className="h-8 w-8 text-emerald-700 dark:text-emerald-300 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground/70">{t("accounts.noTeacherFound")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedTeachers.map((teacher, index) => (
                <div
                  key={teacher.id}
                  className={`group relative rounded-xl border transition-all duration-200 hover:shadow-md hover:border-emerald-200 dark:hover:border-emerald-700/50 ${
                    index % 2 === 0
                      ? "bg-gradient-to-l from-emerald-50/30 to-transparent dark:from-emerald-900/5 dark:to-transparent border-emerald-100/60 dark:border-emerald-800/20"
                      : "bg-gradient-to-l from-muted/30 to-transparent border-muted/60 dark:border-muted/20"
                  }`}
                >
                  {/* Left emerald accent bar */}
                  <div className="absolute right-0 top-3 bottom-3 w-1 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-500 dark:from-emerald-500 dark:to-emerald-600 opacity-60 group-hover:opacity-100 transition-opacity" />

                  <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5 p-4 pr-4 md:pr-5">
                    {/* Name + Avatar */}
                    <div className="flex items-center gap-3 md:min-w-[180px]">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-bl from-emerald-100 to-emerald-50 dark:from-emerald-900/40 dark:to-emerald-800/20 shadow-sm">
                        <UserCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{teacher.name}</span>
                    </div>

                    {/* Password */}
                    <div className="flex items-center gap-2 md:flex-1">
                      <KeyRound className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-500 shrink-0 hidden md:block" />
                      <PasswordPill
                        password={teacher.plainPassword || t("accounts.notFound")}
                        copyId={`p-${teacher.id}`}
                        accentColor="emerald"
                      />
                    </div>

                    {/* Classes */}
                    <div className="flex items-center gap-2 md:flex-1 flex-wrap">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-500 shrink-0 hidden md:block" />
                      <div className="flex flex-wrap gap-1.5">
                        {teacher.teacherClasses?.length > 0 ? (
                          teacher.teacherClasses.map((tc) => (
                            <Badge
                              key={tc.class.id}
                              variant="secondary"
                              className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/50 font-medium"
                              style={isUrdu ? urdu : undefined}
                            >
                              {tc.class.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground/80" style={isUrdu ? urdu : undefined}>{t("accounts.noClass")}</span>
                        )}
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="flex items-center gap-1.5" dir="ltr">
                      {teacher.phone ? (
                        <>
                          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-muted/50 dark:bg-muted/30">
                            <Phone className="h-3 w-3 text-muted-foreground" />
                          </div>
                          <span className="text-xs text-muted-foreground font-medium">{teacher.phone}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground/70">—</span>
                      )}
                    </div>

                    {/* WhatsApp Button */}
                    {getTeacherWhatsAppUrl(teacher) ? (
                      <a
                        href={getTeacherWhatsAppUrl(teacher)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 text-xs rounded-lg border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 hover:border-green-300 hover:text-green-800 dark:border-green-800/50 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/30 dark:hover:border-green-700/50 font-medium transition-all duration-200 shrink-0 no-underline"
                        title={t("accounts.sendWhatsApp")}
                        style={isUrdu ? urdu : undefined}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{t("accounts.sendWhatsApp")}</span>
                      </a>
                    ) : null}

                    {/* Regenerate */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 text-xs gap-1.5 rounded-lg border-emerald-200 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:border-emerald-800/50 dark:text-emerald-400 dark:hover:bg-emerald-900/20 dark:hover:border-emerald-700/50 font-medium transition-all duration-200 shrink-0"
                      onClick={() => regeneratePassword(teacher.id, teacher.name)}
                      disabled={regeneratingId === teacher.id}
                      title={t("accounts.regeneratePassword")}
                      style={isUrdu ? urdu : undefined}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 ${regeneratingId === teacher.id ? "animate-spin" : "group-hover:rotate-180"}`} />
                      <span>{regeneratingId === teacher.id ? t("accounts.generating") : t("accounts.regenerate")}</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* ── Teacher Pagination ── */}
          {filteredTeachers.length > 10 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t border-emerald-100 dark:border-emerald-800/30">
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? (
                  <>{filteredTeachers.length} اساتذہ {t("students.of")} {teacherStartIndex + 1}–{teacherEndIndex}</>
                ) : (
                  <>Showing {teacherStartIndex + 1}–{teacherEndIndex} of {filteredTeachers.length} teachers</>
                )}
              </p>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground whitespace-nowrap" style={isUrdu ? urdu : undefined}>
                    {t("students.perPage")}:
                  </span>
                  <Select value={String(teacherPerPage)} onValueChange={(val) => { setTeacherPerPage(Number(val)); setTeacherCurrentPage(1); }}>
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
                {teacherTotalPages > 1 && (
                  <Pagination className="mx-0 w-auto">
                    <PaginationContent className="gap-0.5">
                      <PaginationItem>
                        <PaginationLink
                          onClick={() => setTeacherCurrentPage((p) => Math.max(1, p - 1))}
                          className={cn(
                            "cursor-pointer h-8 w-8 rounded-lg text-xs",
                            teacherSafePage === 1 && "pointer-events-none opacity-40"
                          )}
                          aria-label={t("students.prev")}
                        >
                          {isUrdu ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                        </PaginationLink>
                      </PaginationItem>
                      {generatePageNumbers(teacherSafePage, teacherTotalPages).map((page, idx) => (
                        page === "ellipsis" ? (
                          <PaginationItem key={`ellipsis-${idx}`}>
                            <PaginationEllipsis className="h-8 w-8" />
                          </PaginationItem>
                        ) : (
                          <PaginationItem key={page}>
                            <PaginationLink
                              onClick={() => setTeacherCurrentPage(page)}
                              isActive={teacherSafePage === page}
                              className={cn(
                                "cursor-pointer h-8 w-8 rounded-lg text-xs",
                                teacherSafePage === page && "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800"
                              )}
                            >
                              {page}
                            </PaginationLink>
                          </PaginationItem>
                        )
                      ))}
                      <PaginationItem>
                        <PaginationLink
                          onClick={() => setTeacherCurrentPage((p) => Math.min(teacherTotalPages, p + 1))}
                          className={cn(
                            "cursor-pointer h-8 w-8 rounded-lg text-xs",
                            teacherSafePage === teacherTotalPages && "pointer-events-none opacity-40"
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
          )}
        </CardContent>
      </Card>
      {isPremium ? (
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1.5 bg-gradient-to-l from-amber-500 via-amber-400 to-amber-300 dark:from-amber-600 dark:via-amber-500 dark:to-amber-400" />
          <CardHeader className="bg-amber-50/40 dark:bg-amber-900/10 border-b border-amber-100 dark:border-amber-800/30 px-6 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base font-bold">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/30 shadow-sm">
                    <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  {t("accounts.parentAccounts")}
                </CardTitle>
                <CardDescription style={isUrdu ? urdu : undefined} className="text-right text-xs mt-1">
                  {t("accounts.parentLoginDesc")}
                </CardDescription>
              </div>
              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-400 dark:text-amber-500" />
                <Input
                  placeholder={t("accounts.searchStudent")}
                  value={parentSearch}
                  onChange={(e) => setParentSearch(e.target.value)}
                  className="pr-10 h-9 rounded-xl border-amber-200 dark:border-amber-800/50 bg-amber-50/30 dark:bg-amber-900/10 focus-visible:ring-amber-400/30 text-sm"
                  style={isUrdu ? urdu : undefined}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 md:p-6">
            {students.length === 0 ? (
              <div className="py-16 text-center" style={isUrdu ? urdu : undefined}>
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-900/20">
                  <GraduationCap className="h-10 w-10 text-amber-700 dark:text-amber-300" />
                </div>
                <p className="text-base font-semibold text-muted-foreground/80">{t("accounts.noStudents")}</p>
                <p className="text-sm mt-1.5 text-muted-foreground/80">{t("accounts.addStudentHint")}</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="py-12 text-center" style={isUrdu ? urdu : undefined}>
                <Search className="h-8 w-8 text-amber-700 dark:text-amber-300 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground/70">{t("accounts.noStudentFound")}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedStudents.map((s, index) => {
                  const parentPass = getParentPassword(s.fatherWhatsapp);
                  return (
                    <div
                      key={s.id}
                      className={`group relative rounded-xl border transition-all duration-200 hover:shadow-md hover:border-amber-200 dark:hover:border-amber-700/50 ${
                        index % 2 === 0
                          ? "bg-gradient-to-l from-amber-50/30 to-transparent dark:from-amber-900/5 dark:to-transparent border-amber-100/60 dark:border-amber-800/20"
                          : "bg-gradient-to-l from-muted/30 to-transparent border-muted/60 dark:border-muted/20"
                      }`}
                    >
                      {/* Left amber accent bar */}
                      <div className="absolute right-0 top-3 bottom-3 w-1 rounded-full bg-gradient-to-b from-amber-400 to-amber-500 dark:from-amber-500 dark:to-amber-600 opacity-60 group-hover:opacity-100 transition-opacity" />

                      <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5 p-4 pr-4 md:pr-5">
                        {/* Roll Number */}
                        <div className="flex items-center gap-3 md:min-w-[120px]">
                          <div className="flex h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-bl from-amber-100 to-amber-50 dark:from-amber-900/40 dark:to-amber-800/20 shadow-sm px-2">
                            <span dir="ltr" className="text-xs font-bold text-amber-700 dark:text-amber-400 tracking-wider">
                              {s.rollNumber || "—"}
                            </span>
                          </div>
                          <div className="md:hidden">
                            <span className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{s.name}</span>
                            <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{s.fatherName}</p>
                          </div>
                        </div>

                        {/* Student Name - Desktop */}
                        <div className="hidden md:block md:min-w-[150px]">
                          <div className="flex items-center gap-2">
                            <GraduationCap className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />
                            <span className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{s.name}</span>
                          </div>
                        </div>

                        {/* Father Name - Desktop */}
                        <div className="hidden md:block md:min-w-[120px]">
                          <span className="text-sm text-muted-foreground" style={isUrdu ? urdu : undefined}>{s.fatherName}</span>
                        </div>

                        {/* Class */}
                        <div className="flex items-center gap-2 md:flex-1">
                          <Badge
                            variant="secondary"
                            className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800/50 font-medium"
                            style={isUrdu ? urdu : undefined}
                          >
                            {s.currentClass?.name || "—"}
                          </Badge>
                        </div>

                        {/* Password */}
                        <div className="flex items-center gap-2 md:flex-1">
                          <KeyRound className="h-3.5 w-3.5 text-amber-400 dark:text-amber-500 shrink-0 hidden md:block" />
                          <PasswordPill
                            password={parentPass}
                            copyId={`sp-${s.id}`}
                            accentColor="amber"
                          />
                        </div>

                        {/* WhatsApp Button */}
                        {getParentWhatsAppUrl(s) ? (
                          <a
                            href={getParentWhatsAppUrl(s)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs rounded-lg border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 hover:border-green-300 hover:text-green-800 dark:border-green-800/50 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/30 dark:hover:border-green-700/50 font-medium transition-all duration-200 shrink-0 no-underline"
                            title={t("accounts.sendWhatsApp")}
                            style={isUrdu ? urdu : undefined}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{t("accounts.sendWhatsApp")}</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {/* ── Parent Pagination ── */}
            {filteredStudents.length > 10 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t border-amber-100 dark:border-amber-800/30">
                <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                  {isUrdu ? (
                    <>{filteredStudents.length} والدین {t("students.of")} {parentStartIndex + 1}–{parentEndIndex}</>
                  ) : (
                    <>Showing {parentStartIndex + 1}–{parentEndIndex} of {filteredStudents.length} parents</>
                  )}
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground whitespace-nowrap" style={isUrdu ? urdu : undefined}>
                      {t("students.perPage")}:
                    </span>
                    <Select value={String(parentPerPage)} onValueChange={(val) => { setParentPerPage(Number(val)); setParentCurrentPage(1); }}>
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
                  {parentTotalPages > 1 && (
                    <Pagination className="mx-0 w-auto">
                      <PaginationContent className="gap-0.5">
                        <PaginationItem>
                          <PaginationLink
                            onClick={() => setParentCurrentPage((p) => Math.max(1, p - 1))}
                            className={cn(
                              "cursor-pointer h-8 w-8 rounded-lg text-xs",
                              parentSafePage === 1 && "pointer-events-none opacity-40"
                            )}
                            aria-label={t("students.prev")}
                          >
                            {isUrdu ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                          </PaginationLink>
                        </PaginationItem>
                        {generatePageNumbers(parentSafePage, parentTotalPages).map((page, idx) => (
                          page === "ellipsis" ? (
                            <PaginationItem key={`ellipsis-${idx}`}>
                              <PaginationEllipsis className="h-8 w-8" />
                            </PaginationItem>
                          ) : (
                            <PaginationItem key={page}>
                              <PaginationLink
                                onClick={() => setParentCurrentPage(page)}
                                isActive={parentSafePage === page}
                                className={cn(
                                  "cursor-pointer h-8 w-8 rounded-lg text-xs",
                                  parentSafePage === page && "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800"
                                )}
                              >
                                {page}
                              </PaginationLink>
                            </PaginationItem>
                          )
                        ))}
                        <PaginationItem>
                          <PaginationLink
                            onClick={() => setParentCurrentPage((p) => Math.min(parentTotalPages, p + 1))}
                            className={cn(
                              "cursor-pointer h-8 w-8 rounded-lg text-xs",
                              parentSafePage === parentTotalPages && "pointer-events-none opacity-40"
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
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1.5 bg-gradient-to-l from-gray-300 via-gray-200 to-gray-300 dark:from-gray-600 dark:via-gray-500 dark:to-gray-600" />
          <CardContent className="py-10 text-center" style={isUrdu ? urdu : undefined}>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-bl from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 shadow-inner">
              <Lock className="h-8 w-8 text-gray-600 dark:text-gray-400" />
            </div>
            <div className="flex items-center justify-center gap-2 mb-2">
              <Crown className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              <p className="text-base font-bold text-muted-foreground/80">{t("accounts.parentAccountsPremium")}</p>
            </div>
            <p className="text-sm text-muted-foreground/80 max-w-xs mx-auto">{t("accounts.parentAccountsPremiumDesc")}</p>
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50/60 dark:bg-amber-900/10 border border-amber-200/60 dark:border-amber-800/30">
              <Lock className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">{t("accounts.premiumOnlyBadge")}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ Info Box ═══ */}
      <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-blue-500 via-blue-400 to-blue-300 dark:from-blue-600 dark:via-blue-500 dark:to-blue-400" />
        <CardContent className="p-0">
          <div className="p-5 md:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30 shadow-sm">
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-sm font-bold text-blue-700 dark:text-blue-400" style={isUrdu ? urdu : undefined}>
                {t("accounts.loginMethod")}
              </p>
            </div>

            <div className="grid gap-3">
              {/* Step 1 */}
              <div className="flex items-start gap-3 rounded-xl bg-gradient-to-l from-blue-50/60 to-blue-50/20 dark:from-blue-900/10 dark:to-blue-900/5 border border-blue-100/60 dark:border-blue-800/20 p-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 mt-0.5">
                  <LogIn className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("accounts.loginStep1")}
                </p>
              </div>

              {/* Step 2 */}
              <div className="flex items-start gap-3 rounded-xl bg-gradient-to-l from-blue-50/60 to-blue-50/20 dark:from-blue-900/10 dark:to-blue-900/5 border border-blue-100/60 dark:border-blue-800/20 p-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 mt-0.5">
                  <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("accounts.loginStep2")}
                </p>
              </div>

              {/* Step 3 */}
              <div className="flex items-start gap-3 rounded-xl bg-gradient-to-l from-emerald-50/60 to-emerald-50/20 dark:from-emerald-900/10 dark:to-emerald-900/5 border border-emerald-100/60 dark:border-emerald-800/20 p-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 mt-0.5">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("accounts.loginStep3")}
                </p>
              </div>

              {/* Step 4 */}
              <div className="flex items-start gap-3 rounded-xl bg-gradient-to-l from-amber-50/60 to-amber-50/20 dark:from-amber-900/10 dark:to-amber-900/5 border border-amber-100/60 dark:border-amber-800/20 p-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 mt-0.5">
                  <Hash className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("accounts.loginStep4")}
                </p>
              </div>

              {/* Step 5 */}
              <div className="flex items-start gap-3 rounded-xl bg-gradient-to-l from-primary/5 to-primary/2 dark:from-primary/5 dark:to-primary/2 border border-primary/10 dark:border-primary/10 p-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20 mt-0.5">
                  <UserPlus className="h-3.5 w-3.5 text-primary" />
                </div>
                <p className="text-xs text-foreground/80 dark:text-foreground/70 leading-relaxed" style={isUrdu ? urdu : undefined}>
                  {t("accounts.loginStep5")}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
