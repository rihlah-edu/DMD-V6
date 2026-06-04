"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Settings as SettingsIcon,
  School,
  Type,
  CalendarClock,
  Database,
  Download,
  Loader2,
  Crown,
  Save,
  CheckCircle,
  FlaskConical,
  Trash2,
  AlertTriangle,
  Sparkles,
  User,
  KeyRound,
  Phone,
  MapPin,
  Building,
  Moon,
  Info,
  MessageCircle,
  Eye,
  EyeOff,
  Lock,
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
  phone?: string;
}

// ─── Settings data type ──────────────────────────────────────
interface MadrasaSettings {
  id: string;
  name: string;
  weeklyHoliday: string;
  fontName: string;
  fontSize: string;
  autoBackup: string;
  isPremium: boolean;
  address?: string;
  city?: string;
  phone?: string;
  nazim?: { id: string; name: string; email?: string; phone?: string };
}


// ═══════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════
function SettingsSkeleton({ dir }: { dir: "rtl" | "ltr" }) {
  return (
    <div className="space-y-6" dir={dir}>
      <Skeleton className="h-8 w-32" />
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i} className="rounded-2xl border-0 shadow-sm">
          <CardContent className="p-5 space-y-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CARD HEADER HELPER
// ═══════════════════════════════════════════════════════════════
function SectionCard({
  icon,
  title,
  badge,
  children,
  accent = "full",
  isUrdu,
}: {
  icon: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  accent?: "full" | "light" | "amber";
  isUrdu: boolean;
}) {
  const barClass =
    accent === "amber"
      ? "bg-gradient-to-l from-amber-400 via-amber-300 to-amber-200 dark:from-amber-600 dark:via-amber-500 dark:to-amber-400"
      : accent === "light"
      ? "bg-gradient-to-l from-primary/40 via-primary/25 to-primary/10"
      : "bg-gradient-to-l from-primary via-primary/70 to-primary/40";

  const headerBg =
    accent === "amber"
      ? "bg-amber-50/50 dark:bg-amber-900/10"
      : "bg-muted/30";

  return (
    <Card className="rounded-2xl border-0 shadow-sm overflow-hidden hover-lift">
      <div className={`h-1.5 ${barClass}`} />
      <CardHeader className={`pb-3 ${headerBg}`}>
        <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5 text-base">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            {icon}
          </div>
          {title}
          {badge}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">{children}</CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════
// SAVE BUTTON
// ═══════════════════════════════════════════════════════════════
function SaveButton({
  loading,
  disabled,
  onClick,
  label,
  isUrdu,
}: {
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  isUrdu: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={loading || disabled}
      className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-1.5 flex-shrink-0 rounded-xl shadow-sm shadow-emerald-500/20"
      style={isUrdu ? urdu : undefined}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
      {label}
    </Button>
  );
}

// ═══════════════════════════════════════════════════════════════
// SETTINGS COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Settings() {
  const { data: session } = useSession();
  const { showPremiumPopup, setFontSettings } = useAppStore();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const isPremium = user?.isPremium || false;
  const role = user?.role || "";

  // ── State ──
  const [settings, setSettings] = useState<MadrasaSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Madrasa info ──
  const [madrasaName, setMadrasaName] = useState("");
  const [madrasaAddress, setMadrasaAddress] = useState("");
  const [madrasaCity, setMadrasaCity] = useState("");
  const [madrasaPhone, setMadrasaPhone] = useState("");
  const [baseFee, setBaseFee] = useState(0);
  const [savingMadrasa, setSavingMadrasa] = useState(false);

  // ── Font settings ──
  const [fontName, setFontName] = useState("Noto Naskh Arabic");
  const [englishFontName, setEnglishFontName] = useState("System");
  const [fontSize, setFontSize] = useState("MEDIUM");
  const [savingFont, setSavingFont] = useState(false);

  // ── Weekly holiday ──
  const [weeklyHoliday, setWeeklyHoliday] = useState("FRIDAY");
  const [savingWeekly, setSavingWeekly] = useState(false);

  // ── Auto backup ──
  const [autoBackup, setAutoBackup] = useState("WEEKLY");
  const [savingBackup, setSavingBackup] = useState(false);


  // ── Profile ──
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profilePhone, setProfilePhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // ── Password ──
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // ── Dark mode ──
  const [darkMode, setDarkMode] = useState(false);

  // ── Dummy Data ──
  const [dummyDataLoading, setDummyDataLoading] = useState(false);
  const [clearDataLoading, setClearDataLoading] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDummyConfirm, setShowDummyConfirm] = useState(false);


  // ── About modal ──
  const [showAboutConfirm, setShowAboutConfirm] = useState(false);

  // ── Fetch settings ──
  // Note: DO NOT add `t` to dependencies — it changes on language switch
  // and would cause re-fetch that overwrites the user's font selections.
  const fetchSettings = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const settingsRes = await fetch(`/api/settings?madrasaId=${madrasaId}`);

      if (settingsRes.ok) {
        const data = await settingsRes.json();
        const s = data.settings;
        setSettings(s);
        setMadrasaName(s.name);
        setMadrasaAddress(s.address || "");
        setMadrasaCity(s.city || "");
        setMadrasaPhone(s.phone || "");
        setBaseFee(s.baseFee || 0);
        const fn = s.fontName || "Noto Naskh Arabic";
        const fs = s.fontSize || "MEDIUM";
        const efn = s.englishFontName || "System";
        setFontName(fn);
        setFontSize(fs);
        setEnglishFontName(efn);
        // Also sync with Zustand store so font applies immediately
        setFontSettings(fn, fs, efn);
        setWeeklyHoliday(s.weeklyHoliday || "FRIDAY");
        setAutoBackup(s.autoBackup || "WEEKLY");
      }


    } catch {
      // silent — use defaults
    } finally {
      setLoading(false);
    }
  }, [madrasaId, setFontSettings]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // ── Dark mode effect ──
  useEffect(() => {
    const saved = localStorage.getItem("dmd-dark-mode");
    const isDark = saved === "true" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleDarkModeToggle = (checked: boolean) => {
    setDarkMode(checked);
    localStorage.setItem("dmd-dark-mode", String(checked));
    if (checked) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  // ── Save helper ──
  const saveSetting = async (data: Record<string, string>) => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ madrasaId, ...data }),
    });
    if (!res.ok) {
      const responseData = await res.json();
      throw new Error(responseData.error || "Failed");
    }
    return res.json();
  };

  // ── Save madrasa info ──
  const handleSaveMadrasa = async () => {
    if (!madrasaName.trim()) {
      toast({ title: t("settings.enterMadrasaName"), variant: "destructive" });
      return;
    }
    if (!isPremium && madrasaName !== settings?.name) {
      showPremiumPopup(t("settings.changeMadrasaName"));
      return;
    }
    setSavingMadrasa(true);
    try {
      const data: Record<string, string> = { name: madrasaName.trim() };
      if (madrasaAddress !== undefined) data.address = madrasaAddress;
      if (madrasaCity !== undefined) data.city = madrasaCity;
      if (madrasaPhone !== undefined) data.phone = madrasaPhone;
      if (baseFee !== undefined) data.baseFee = baseFee;
      await saveSetting(data);
      toast({ title: t("settings.madrasaInfoSaved") });
      fetchSettings();
    } catch (err: any) {
      toast({ title: err.message || t("settings.profileSaveError"), variant: "destructive" });
    } finally {
      setSavingMadrasa(false);
    }
  };

  // ── Apply font settings immediately (store + CSS) ──
  const applyFontImmediately = useCallback((fn: string, fs: string, efn: string) => {
    setFontSettings(fn, fs, efn);
  }, [setFontSettings]);

  // ── Auto-save font settings to API (debounced) ──
  const fontSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveFont = useCallback(async (fn: string, fs: string, efn: string) => {
    if (fontSaveTimerRef.current) clearTimeout(fontSaveTimerRef.current);
    fontSaveTimerRef.current = setTimeout(async () => {
      try {
        await saveSetting({ fontName: fn, fontSize: fs, englishFontName: efn });
      } catch {
        // silent auto-save failure
      }
    }, 500);
  }, [madrasaId]);

  // ── Font change handlers (immediate apply + auto-save) ──
  const handleFontNameChange = useCallback((value: string) => {
    setFontName(value);
    applyFontImmediately(value, fontSize, englishFontName);
    autoSaveFont(value, fontSize, englishFontName);
  }, [fontSize, englishFontName, applyFontImmediately, autoSaveFont]);

  const handleEnglishFontNameChange = useCallback((value: string) => {
    setEnglishFontName(value);
    applyFontImmediately(fontName, fontSize, value);
    autoSaveFont(fontName, fontSize, value);
  }, [fontName, fontSize, applyFontImmediately, autoSaveFont]);

  const handleFontSizeChange = useCallback((value: string) => {
    setFontSize(value);
    applyFontImmediately(fontName, value, englishFontName);
    autoSaveFont(fontName, value, englishFontName);
  }, [fontName, englishFontName, applyFontImmediately, autoSaveFont]);

  // ── Save font settings (explicit Save button) ──
  const handleSaveFont = async () => {
    setSavingFont(true);
    try {
      await saveSetting({ fontName, fontSize, englishFontName });
      setFontSettings(fontName, fontSize, englishFontName);
      toast({ title: t("settings.fontSettingsSaved") });
    } catch (err: any) {
      toast({ title: err.message || t("settings.fontSaveError"), variant: "destructive" });
    } finally {
      setSavingFont(false);
    }
  };

  // ── Save weekly holiday ──
  const handleSaveWeekly = async () => {
    setSavingWeekly(true);
    try {
      await saveSetting({ weeklyHoliday });
      toast({ title: t("settings.weeklyHolidaySaved") });
    } catch (err: any) {
      toast({ title: err.message || t("settings.fontSaveError"), variant: "destructive" });
    } finally {
      setSavingWeekly(false);
    }
  };

  // ── Save auto backup ──
  const handleSaveAutoBackup = async () => {
    setSavingBackup(true);
    try {
      await saveSetting({ autoBackup });
      toast({ title: t("settings.autoBackupSaved") });
    } catch (err: any) {
      toast({ title: err.message || t("settings.fontSaveError"), variant: "destructive" });
    } finally {
      setSavingBackup(false);
    }
  };

  // ── Save profile ──
  const handleSaveProfile = async () => {
    if (!profileName.trim()) {
      toast({ title: t("settings.enterName"), variant: "destructive" });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id, name: profileName.trim(), phone: profilePhone }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("settings.profileSaved") });
    } catch (err: any) {
      toast({ title: err.message || t("settings.profileSaveError"), variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  // ── Change password ──
  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast({ title: t("settings.enterCurrentPassword"), variant: "destructive" });
      return;
    }
    if (newPassword.length < 4) {
      toast({ title: t("settings.passwordMinLength"), variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: t("settings.passwordsDontMatch"), variant: "destructive" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id, currentPassword, newPassword }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast({ title: t("settings.passwordChanged") });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({ title: err.message || t("settings.passwordChangeError"), variant: "destructive" });
    } finally {
      setSavingPassword(false);
    }
  };



  // ── Generate Dummy Data ──
  const handleGenerateDummyData = async () => {
    setDummyDataLoading(true);
    try {
      const res = await fetch("/api/settings/dummy-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast({
        title: t("settings.dummyDataCreated"),
        description: `${data.generated?.classes || 0} ${t("settings.dummyDataClasses")}, ${data.generated?.students || 0} ${t("settings.dummyDataStudents")}, ${data.generated?.teachers || 0} ${t("settings.dummyDataTeachers")}`,
      });
    } catch (err: any) {
      toast({ title: err.message || t("settings.dummyDataError"), variant: "destructive" });
    } finally {
      setDummyDataLoading(false);
      setShowDummyConfirm(false);
    }
  };

  // ── Clear All Data ──
  const handleClearData = async () => {
    setClearDataLoading(true);
    try {
      const res = await fetch("/api/settings/dummy-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CLEAR" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast({ title: t("settings.allDataCleared") });
    } catch (err: any) {
      toast({ title: err.message || t("settings.clearDataError"), variant: "destructive" });
    } finally {
      setClearDataLoading(false);
      setShowClearConfirm(false);
    }
  };

  // ── About App ──
  const handleShowAbout = () => {
    localStorage.removeItem("dmd-about-seen");
    window.location.reload();
  };

  // ── Loading ──
  if (loading) return <SettingsSkeleton dir={dir} />;

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 max-w-3xl" dir={dir}>
      {/* ── Gradient Header ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-bl from-emerald-600 via-emerald-500 to-teal-500 dark:from-emerald-800 dark:via-emerald-700 dark:to-teal-700 p-6 shadow-lg shadow-emerald-500/20 dark:shadow-emerald-900/30 section-reveal">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/20 -translate-y-8 translate-x-8" />
          <div className="absolute bottom-0 left-0 w-24 h-24 rounded-full bg-white/15 translate-y-6 -translate-x-6" />
        </div>
        <div className="relative flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/10">
            <SettingsIcon className="h-7 w-7 text-white" />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white" style={isUrdu ? urdu : undefined}>{t("settings.title")}</h1>
            <p className="text-sm text-white/70 mt-0.5" style={isUrdu ? urdu : undefined}>{isUrdu ? "سیٹنگز اور ترجیحات کا انتظام" : "Manage your preferences & configuration"}</p>
          </div>
          {isPremium && (
            <Badge className="rounded-lg bg-white/20 backdrop-blur-sm text-white border border-white/20 gap-1.5 premium-shimmer" style={isUrdu ? urdu : undefined}>
              <Crown className="h-3.5 w-3.5" />
              {t("common.premium")}
            </Badge>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۱۔ پروفائل
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.05s' }}>
      <SectionCard
        icon={<User className="h-4 w-4 text-primary" />}
        title={t("settings.profile")}
        isUrdu={isUrdu}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("settings.name")}</Label>
            <Input
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              style={isUrdu ? urdu : undefined}
              placeholder={t("settings.namePlaceholder")}
              className="bg-background rounded-lg"
            />
          </div>
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("settings.phone")}</Label>
            <Input
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              style={isUrdu ? urdu : undefined}
              placeholder="03XX-XXXXXXX"
              className="bg-background rounded-lg"
              dir="ltr"
            />
          </div>
        </div>
        <SaveButton loading={savingProfile} onClick={handleSaveProfile} label={t("settings.save")} isUrdu={isUrdu} />
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <Lock className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۲۔ پاس ورڈ تبدیلی
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.1s' }}>
      <SectionCard
        icon={<KeyRound className="h-4 w-4 text-primary" />}
        title={t("settings.password")}
        isUrdu={isUrdu}
      >
        <div className="space-y-4">
          {/* Current password */}
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              {t("settings.currentPassword")}
            </Label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/80">
                <KeyRound className="h-3.5 w-3.5" />
              </div>
              <Input
                type={showCurrentPass ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("settings.currentPassword")}
                className="bg-background rounded-lg pl-9 pr-10"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPass(!showCurrentPass)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showCurrentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {/* New password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                {t("settings.newPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showNewPass ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={isUrdu ? urdu : undefined}
                  placeholder={t("settings.newPassword")}
                  className="bg-background rounded-lg pr-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {/* Password strength indicator */}
              {newPassword.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex gap-1">
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${newPassword.length >= 8 ? 'bg-emerald-500' : newPassword.length >= 5 ? 'bg-amber-500' : 'bg-red-500'}`} />
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${newPassword.length >= 8 ? 'bg-emerald-500' : newPassword.length >= 5 ? 'bg-amber-500' : 'bg-transparent'}`} />
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${newPassword.length >= 8 ? 'bg-emerald-500' : 'bg-transparent'}`} />
                  </div>
                  <p className={`text-[11px] font-medium ${newPassword.length >= 8 ? 'text-emerald-600 dark:text-emerald-400' : newPassword.length >= 5 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`} style={isUrdu ? urdu : undefined}>
                    {newPassword.length >= 8 ? (isUrdu ? 'مضبوط' : 'Strong') : newPassword.length >= 5 ? (isUrdu ? 'درمیانہ' : 'Medium') : (isUrdu ? 'کمزور' : 'Weak')}
                  </p>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                {t("settings.confirmPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showConfirmPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={isUrdu ? urdu : undefined}
                  placeholder={t("settings.confirmPasswordPlaceholder")}
                  className="bg-background rounded-lg pr-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirmPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {/* Match indicator */}
              {confirmPassword.length > 0 && (
                <p className={`text-[11px] font-medium flex items-center gap-1 ${newPassword === confirmPassword ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} style={isUrdu ? urdu : undefined}>
                  {newPassword === confirmPassword ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {newPassword === confirmPassword ? (isUrdu ? 'مل رہا ہے' : 'Passwords match') : (isUrdu ? 'نہیں مل رہا' : 'Passwords don\'t match')}
                </p>
              )}
            </div>
          </div>
          <SaveButton loading={savingPassword} onClick={handleChangePassword} label={t("settings.changePassword")} isUrdu={isUrdu} />
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <School className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۳۔ مدرسے کی معلومات
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.15s' }}>
      <SectionCard
        icon={<School className="h-4 w-4 text-primary" />}
        title={t("settings.madrasaInfo")}
        isUrdu={isUrdu}
        badge={
          !isPremium && role !== "ADMIN" ? (
            <Badge
              variant="outline"
              className="text-xs rounded-lg bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-700 cursor-pointer"
              style={isUrdu ? urdu : undefined}
              onClick={() => showPremiumPopup(t("settings.changeMadrasaName"))}
            >
              <Crown className="h-3 w-3 ml-1" />
              {t("common.premium")}
            </Badge>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="madrasa-name" style={isUrdu ? urdu : undefined}>{t("settings.madrasaName")}</Label>
            <Input
              id="madrasa-name"
              value={madrasaName}
              onChange={(e) => setMadrasaName(e.target.value)}
              style={isUrdu ? urdu : undefined}
              placeholder={t("settings.madrasaNamePlaceholder")}
              disabled={!isPremium && role !== "ADMIN"}
              className="bg-background rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                {t("settings.address")}
              </Label>
              <Input
                value={madrasaAddress}
                onChange={(e) => setMadrasaAddress(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("settings.addressPlaceholder")}
                className="bg-background rounded-lg"
              />
            </div>
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
                <Building className="h-3.5 w-3.5 text-muted-foreground" />
                {t("settings.city")}
              </Label>
              <Input
                value={madrasaCity}
                onChange={(e) => setMadrasaCity(e.target.value)}
                style={isUrdu ? urdu : undefined}
                placeholder={t("settings.cityPlaceholder")}
                className="bg-background rounded-lg"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              {t("settings.madrasaPhone")}
            </Label>
            <Input
              value={madrasaPhone}
              onChange={(e) => setMadrasaPhone(e.target.value)}
              style={isUrdu ? urdu : undefined}
              placeholder="042-XXXXXXX"
              className="bg-background rounded-lg"
              dir="ltr"
            />
          </div>
          {/* ── Fee Settings ── */}
          <Separator />
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
              {isUrdu ? "فیس سیٹنگ" : "Fee Settings"}
            </Label>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground shrink-0" style={isUrdu ? urdu : undefined}>Rs</span>
              <Input
                type="number"
                min={0}
                value={baseFee}
                onChange={(e) => setBaseFee(Number(e.target.value) || 0)}
                placeholder={isUrdu ? "ماہانہ فیس" : "Monthly Fee"}
                className="bg-background rounded-lg"
                dir="ltr"
              />
            </div>
            <p className="text-[11px] text-muted-foreground/80" style={isUrdu ? urdu : undefined}>
              {isUrdu ? "تمام طلباء کی ماہانہ فیس کی رقم" : "Monthly fee amount for all students"}
            </p>
          </div>
          <SaveButton loading={savingMadrasa} onClick={handleSaveMadrasa} label={t("settings.save")} isUrdu={isUrdu} />
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <Type className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۴۔ فونٹ سیٹنگز
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.2s' }}>
      <SectionCard
        icon={<Type className="h-4 w-4 text-primary" />}
        title={t("settings.fontSettings")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="space-y-4">
          {/* Urdu Font Selector */}
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("settings.urduFont")}</Label>
            <Select value={fontName} onValueChange={handleFontNameChange}>
              <SelectTrigger className="w-full bg-background rounded-lg" style={isUrdu ? urdu : undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="System">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "system-ui, sans-serif" }}>سسٹم</span>
                    <span className="text-xs text-muted-foreground">{t("settings.systemFont")}</span>
                  </div>
                </SelectItem>
                <SelectItem value="Noto Naskh Arabic">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Noto Naskh Arabic', serif" }}>نوسخ</span>
                    <span className="text-xs text-muted-foreground">Noto Naskh Arabic</span>
                  </div>
                </SelectItem>
                <SelectItem value="Noto Nastaliq Urdu">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Noto Nastaliq Urdu', serif" }}>نستعلیق</span>
                    <span className="text-xs text-muted-foreground">Noto Nastaliq Urdu</span>
                  </div>
                </SelectItem>
                <SelectItem value="Amiri">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Amiri', serif" }}>امیری</span>
                    <span className="text-xs text-muted-foreground">Amiri</span>
                  </div>
                </SelectItem>
                <SelectItem value="Scheherazade New">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Scheherazade New', serif" }}>شہرزاد</span>
                    <span className="text-xs text-muted-foreground">Scheherazade New</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {/* English Font Selector */}
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("settings.englishFont")}</Label>
            <Select value={englishFontName} onValueChange={handleEnglishFontNameChange}>
              <SelectTrigger className="w-full bg-background rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="System">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "system-ui, sans-serif" }}>System</span>
                    <span className="text-xs text-muted-foreground">{t("settings.systemFont")}</span>
                  </div>
                </SelectItem>
                <SelectItem value="Inter">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Inter', sans-serif" }}>Inter</span>
                    <span className="text-xs text-muted-foreground">Clean & Modern</span>
                  </div>
                </SelectItem>
                <SelectItem value="Roboto">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Roboto', sans-serif" }}>Roboto</span>
                    <span className="text-xs text-muted-foreground">Google Standard</span>
                  </div>
                </SelectItem>
                <SelectItem value="Poppins">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Poppins', sans-serif" }}>Poppins</span>
                    <span className="text-xs text-muted-foreground">Friendly & Rounded</span>
                  </div>
                </SelectItem>
                <SelectItem value="Lato">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Lato', sans-serif" }}>Lato</span>
                    <span className="text-xs text-muted-foreground">Warm & Professional</span>
                  </div>
                </SelectItem>
                <SelectItem value="Open Sans">
                  <div className="flex items-center gap-2">
                    <span style={{ fontFamily: "'Open Sans', sans-serif" }}>Open Sans</span>
                    <span className="text-xs text-muted-foreground">Neutral & Readable</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("settings.size")}</Label>
            <RadioGroup value={fontSize} onValueChange={handleFontSizeChange} className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="SMALL" id="size-small" />
                <Label htmlFor="size-small" style={isUrdu ? urdu : undefined} className="cursor-pointer text-sm">{t("settings.small")}</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="MEDIUM" id="size-medium" />
                <Label htmlFor="size-medium" style={isUrdu ? urdu : undefined} className="cursor-pointer text-sm">{t("settings.medium")}</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="LARGE" id="size-large" />
                <Label htmlFor="size-large" style={isUrdu ? urdu : undefined} className="cursor-pointer text-sm">{t("settings.large")}</Label>
              </div>
            </RadioGroup>
          </div>
          <SaveButton loading={savingFont} onClick={handleSaveFont} label={t("settings.save")} isUrdu={isUrdu} />
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <Moon className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۵۔ ظاہری سیٹنگز
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.25s' }}>
      <SectionCard
        icon={<Moon className="h-4 w-4 text-primary" />}
        title={t("settings.appearance")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 text-muted-foreground" />
            <Label style={isUrdu ? urdu : undefined} className="cursor-pointer">{t("settings.darkMode")}</Label>
          </div>
          <Switch
            checked={darkMode}
            onCheckedChange={handleDarkModeToggle}
          />
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <CalendarClock className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۶۔ ہفتہ وار تعطیل
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.3s' }}>
      <SectionCard
        icon={<CalendarClock className="h-4 w-4 text-primary" />}
        title={t("settings.weeklyHoliday")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="flex items-center gap-4">
          <Select
            value={weeklyHoliday}
            onValueChange={setWeeklyHoliday}
            disabled={role !== "NAZIM" && role !== "ADMIN"}
          >
            <SelectTrigger className="w-40 bg-background rounded-lg" style={isUrdu ? urdu : undefined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FRIDAY">{t("settings.friday")}</SelectItem>
              <SelectItem value="SATURDAY">{t("settings.saturday")}</SelectItem>
              <SelectItem value="SUNDAY">{t("settings.sunday")}</SelectItem>
            </SelectContent>
          </Select>
          <SaveButton
            loading={savingWeekly}
            disabled={weeklyHoliday === settings?.weeklyHoliday}
            onClick={handleSaveWeekly}
            label={t("settings.save")}
            isUrdu={isUrdu}
          />
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <Database className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۷۔ بیک اپ
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.35s' }}>
      <SectionCard
        icon={<Database className="h-4 w-4 text-primary" />}
        title={t("settings.backup")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="space-y-4">
          {/* Auto Backup */}
          <div className="flex items-center gap-4">
            <Label style={isUrdu ? urdu : undefined} className="flex-shrink-0">{t("settings.autoBackup")}</Label>
            <Select
              value={autoBackup}
              onValueChange={setAutoBackup}
              disabled={role !== "NAZIM" && role !== "ADMIN"}
            >
              <SelectTrigger className="w-40 bg-background rounded-lg" style={isUrdu ? urdu : undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">{t("settings.none")}</SelectItem>
                <SelectItem value="DAILY">{t("settings.daily")}</SelectItem>
                <SelectItem value="WEEKLY">{t("settings.weekly")}</SelectItem>
                <SelectItem value="MONTHLY">{t("settings.monthly")}</SelectItem>
              </SelectContent>
            </Select>
            <SaveButton
              loading={savingBackup}
              disabled={autoBackup === settings?.autoBackup}
              onClick={handleSaveAutoBackup}
              label={t("settings.save")}
              isUrdu={isUrdu}
            />
          </div>

        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <FlaskConical className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۸۔ ٹیسٹ ڈیٹا
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.4s' }}>
      <SectionCard
        icon={<FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        title={t("settings.testData")}
        accent="amber"
        isUrdu={isUrdu}
        badge={
          <Badge variant="outline" className="text-xs rounded-lg bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-700" style={isUrdu ? urdu : undefined}>
            {t("settings.testing")}
          </Badge>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-gradient-to-bl from-amber-50/80 to-amber-100/30 dark:from-amber-900/10 dark:to-amber-800/5 dark:border-amber-800 p-4 space-y-2">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
              {t("settings.importantInfo")}
            </p>
            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-1 mr-5 list-disc" style={isUrdu ? urdu : undefined}>
              <li>{t("settings.testDataInfo1")}</li>
              <li>{t("settings.testDataInfo2")}</li>
              <li>{t("settings.testDataInfo3")}</li>
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => setShowDummyConfirm(true)}
              disabled={dummyDataLoading || (role !== "NAZIM" && role !== "ADMIN")}
              className="gap-2 bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white rounded-xl shadow-sm shadow-amber-500/20"
              style={isUrdu ? urdu : undefined}
            >
              {dummyDataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {t("settings.generateDummyData")}
            </Button>
            <Button
              onClick={() => setShowClearConfirm(true)}
              disabled={clearDataLoading || (role !== "NAZIM" && role !== "ADMIN")}
              variant="outline"
              className="gap-2 rounded-xl border-red-200 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20"
              style={isUrdu ? urdu : undefined}
            >
              {clearDataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {t("settings.clearAllData")}
            </Button>
          </div>
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <Info className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۹۔ ایپ کے بارے میں
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.45s' }}>
      <SectionCard
        icon={<Info className="h-4 w-4 text-primary" />}
        title={t("settings.aboutApp")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/30 border border-border/50">
            <div className="w-10 h-10 rounded-lg bg-white/90 dark:bg-card/90 p-0.5 border border-[#D4A853] shadow-[0_0_10px_rgba(212,168,83,0.4)] shrink-0">
              <img src="/logo.png" alt={t("settings.aboutApp")} className="w-full h-full rounded object-contain" />
            </div>
            <div>
              <p className="font-bold text-sm" style={isUrdu ? urdu : undefined}>{t("settings.appName")}</p>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("settings.appDescription")}</p>
            </div>
          </div>
          <Button
            onClick={handleShowAbout}
            variant="outline"
            className="w-full gap-2 rounded-xl border-primary/20 text-primary hover:bg-primary/5"
            style={isUrdu ? urdu : undefined}
          >
            <Info className="h-4 w-4" />
            {t("settings.aboutAppView")}
          </Button>
        </div>
      </SectionCard>
      </div>

      {/* ── Section Divider ── */}
      <div className="flex items-center gap-3 px-2">
        <div className="h-px flex-1 bg-gradient-to-l from-border via-border/50 to-transparent" />
        <MessageCircle className="h-3.5 w-3.5 text-muted-foreground/70" />
        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/50 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════════════════
          ۱۰۔ مدد اور رابطہ
      ═══════════════════════════════════════════════════════ */}
      <div className="section-reveal" style={{ animationDelay: '0.5s' }}>
      <SectionCard
        icon={<MessageCircle className="h-4 w-4 text-primary" />}
        title={t("settings.helpAndContact")}
        accent="light"
        isUrdu={isUrdu}
      >
        <div className="space-y-3">
          <div className="rounded-xl bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-200/50 dark:border-emerald-800/30 p-4 space-y-2.5">
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300" style={isUrdu ? urdu : undefined}>
              {t("settings.contactHint")}
            </p>
            <div className="space-y-1.5">
              <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                <Phone className="h-3.5 w-3.5 shrink-0" />
                {t("settings.whatsappLabel")}: 03394115114
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2" style={isUrdu ? urdu : undefined}>
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                {t("settings.emailLabel")}: zia.mohsin313@gmail.com
              </p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground text-center pt-1" style={isUrdu ? urdu : undefined}>
            {t("settings.valuedFeedback")}
          </p>
        </div>
      </SectionCard>
      </div>

      {/* ═══════════════════════════════════════════════════════
          Designer Credit
      ═══════════════════════════════════════════════════════ */}
      <p
        className="text-center text-[10px] opacity-50 text-muted-foreground select-none pb-4"
        style={{ fontFamily: "var(--urdu-font-family)", letterSpacing: "0.5px" }}
      >
        {t("common.designerCredit")}
      </p>

      {/* ── Confirmation Dialogs ── */}
      <AlertDialog open={showDummyConfirm} onOpenChange={setShowDummyConfirm}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md" style={isUrdu ? urdu : undefined}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-right flex items-center gap-2 justify-end">
              <Sparkles className="h-5 w-5 text-amber-500" />
              {t("settings.dummyDataConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-right space-y-2">
              <span>{t("settings.dummyDataConfirmDesc1")}</span>
              <br />
              <span className="text-amber-600 dark:text-amber-400">
                {t("settings.dummyDataConfirmDesc2")}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} className="rounded-lg">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
              onClick={handleGenerateDummyData}
            >
              <Sparkles className="h-4 w-4" />
              {t("settings.generateDummyData")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent dir={dir} className="rounded-2xl max-w-[95vw] sm:max-w-md" style={isUrdu ? urdu : undefined}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-right flex items-center gap-2 justify-end">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              {t("settings.clearConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-right space-y-2">
              <span>{t("settings.clearConfirmDesc")}</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel style={isUrdu ? urdu : undefined} className="rounded-lg">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 rounded-xl"
              style={isUrdu ? urdu : undefined}
              onClick={handleClearData}
            >
              <Trash2 className="h-4 w-4" />
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
