"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Settings as SettingsIcon,
  KeyRound,
  ShieldCheck,
  Phone,
  Search,
  Loader2,
  Save,
  Building2,
  UserCheck,
  AtSign,
  Eye,
  EyeOff,
  Lock,
  CheckCircle,
  UserCog,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

interface SessionUser {
  id?: string;
  name?: string;
  role?: string;
  username?: string;
}

interface InstitutionResult {
  madrasaId: string;
  madrasaName: string;
  madrasaUsername: string;
  nazimName: string;
  nazimUsername: string;
  nazimPhone: string;
  nazimStatus: string;
  nazimId: string;
  isPremium: boolean;
  totalClasses: number;
  totalStudents: number;
}

export default function AdminSettings() {
  const { data: session } = useSession();
  const user = (session?.user || {}) as SessionUser;
  const { t, dir, isUrdu } = useTranslation();

  // ── Admin Password Change Dialog ──
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showUsernamePassword, setShowUsernamePassword] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showNazimNewPassword, setShowNazimNewPassword] = useState(false);

  // ── Admin Username Change ──
  const [usernameCurrentPassword, setUsernameCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [usernameLoading, setUsernameLoading] = useState(false);

  // ── Institution Lookup ──
  const [searchPhone, setSearchPhone] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<InstitutionResult[]>([]);
  const [searchDone, setSearchDone] = useState(false);

  // ── Institution PIN Reset ──
  const [resetTarget, setResetTarget] = useState<InstitutionResult | null>(null);
  const [newPin, setNewPin] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  // ── Nazim Password Reset ──
  const [nazimResetTarget, setNazimResetTarget] = useState<InstitutionResult | null>(null);
  const [nazimNewPassword, setNazimNewPassword] = useState("");
  const [nazimResetLoading, setNazimResetLoading] = useState(false);

  // ═══════════════════════════════════════════════════════════
  // PASSWORD STRENGTH HELPER
  // ═══════════════════════════════════════════════════════════
  const getPasswordStrength = (pw: string): "weak" | "medium" | "strong" => {
    if (!pw) return "weak";
    if (pw.length < 6) return "weak";
    const hasLetters = /[a-zA-Z]/.test(pw);
    const hasNumbers = /[0-9]/.test(pw);
    const hasMixed = /[a-z]/.test(pw) && /[A-Z]/.test(pw);
    const hasSpecial = /[^a-zA-Z0-9]/.test(pw);
    if (pw.length >= 8 && ((hasMixed && hasNumbers) || (hasLetters && hasNumbers && hasSpecial))) return "strong";
    if (pw.length >= 6 && hasLetters && hasNumbers) return "medium";
    return "weak";
  };

  // ═══════════════════════════════════════════════════════════
  // ADMIN PASSWORD CHANGE
  // ═══════════════════════════════════════════════════════════
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: t("adminSettings.allFieldsRequired"), variant: "destructive" });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: t("adminSettings.passwordInsufficient"),
        description: t("adminSettings.passwordMinLengthDesc"),
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: t("adminSettings.passwordMismatch"),
        description: t("adminSettings.passwordMismatchDesc"),
        variant: "destructive",
      });
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          action: "CHANGE_ADMIN_PASSWORD",
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t("common.error"));
      }

      toast({ title: t("adminSettings.passwordChangedSuccess") });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordDialog(false);
    } catch (err: any) {
      toast({
        title: err.message || t("adminSettings.passwordChangeError"),
        variant: "destructive",
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // ADMIN USERNAME CHANGE
  // ═══════════════════════════════════════════════════════════
  const handleUsernameChange = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!usernameCurrentPassword || !newUsername.trim()) {
      toast({ title: t("adminSettings.allFieldsRequired"), variant: "destructive" });
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(newUsername.trim())) {
      toast({
        title: t("adminSettings.usernameInvalid"),
        description: t("adminSettings.usernameInvalidDesc"),
        variant: "destructive",
      });
      return;
    }

    setUsernameLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          action: "CHANGE_ADMIN_USERNAME",
          currentPassword: usernameCurrentPassword,
          newUsername: newUsername.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t("common.error"));
      }

      toast({
        title: t("adminSettings.usernameChangedSuccess"),
        description: t("adminSettings.usernameChangedDesc", { username: newUsername.trim() }),
      });
      setUsernameCurrentPassword("");
      setNewUsername("");
    } catch (err: any) {
      toast({
        title: err.message || t("adminSettings.usernameChangeError"),
        variant: "destructive",
      });
    } finally {
      setUsernameLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // INSTITUTION LOOKUP BY PHONE
  // ═══════════════════════════════════════════════════════════
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchPhone.trim()) {
      toast({ title: t("adminSettings.enterPhone"), variant: "destructive" });
      return;
    }

    setSearchLoading(true);
    setSearchDone(false);
    try {
      const res = await fetch(
        `/api/admin/lookup?phone=${encodeURIComponent(searchPhone.trim())}`
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t("adminSettings.searchFailed"));
      }

      setSearchResults(data.results || []);
      setSearchDone(true);
    } catch (err: any) {
      toast({
        title: err.message || t("adminSettings.searchError"),
        variant: "destructive",
      });
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // RESET INSTITUTION PIN
  // ═══════════════════════════════════════════════════════════
  const handleResetPin = async () => {
    if (!resetTarget || !newPin) return;

    if (!/^\d{4}$/.test(newPin)) {
      toast({
        title: t("adminSettings.enter4Digits"),
        description: t("adminSettings.enter4DigitsDesc"),
        variant: "destructive",
      });
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESET_INSTITUTION_PIN",
          madrasaId: resetTarget.madrasaId,
          newPin,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t("common.error"));
      }

      toast({
        title: t("adminSettings.institutionPasswordResetSuccess"),
        description: `${resetTarget.madrasaName} ${t("adminSettings.institutionPasswordResetSuccessDesc")}`,
      });
      setResetTarget(null);
      setNewPin("");
      // Refresh results
      if (searchPhone.trim()) {
        handleSearch(new Event("submit") as any);
      }
    } catch (err: any) {
      toast({
        title: err.message || t("adminSettings.passwordChangeError"),
        variant: "destructive",
      });
    } finally {
      setResetLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // RESET NAZIM PASSWORD
  // ═══════════════════════════════════════════════════════════
  const handleNazimPasswordReset = async () => {
    if (!nazimResetTarget || !nazimNewPassword) return;

    if (nazimNewPassword.length < 6) {
      toast({
        title: t("adminSettings.passwordInsufficient"),
        description: t("adminSettings.passwordMinLengthDesc"),
        variant: "destructive",
      });
      return;
    }

    setNazimResetLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESET_NAZIM_PASSWORD",
          nazimId: nazimResetTarget.nazimId,
          newPassword: nazimNewPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t("common.error"));
      }

      toast({
        title: t("adminSettings.nazimPasswordResetSuccess"),
        description: `${nazimResetTarget.nazimName} ${t("adminSettings.nazimPasswordResetSuccessDesc")}`,
      });
      setNazimResetTarget(null);
      setNazimNewPassword("");
    } catch (err: any) {
      toast({
        title: err.message || t("adminSettings.passwordChangeError"),
        variant: "destructive",
      });
    } finally {
      setNazimResetLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8 max-w-3xl" dir={dir}>
      {/* ── Title ── */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <SettingsIcon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
            {t("adminSettings.title")}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
            {t("adminSettings.subtitle")}
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          Admin Password Change — Button opens Dialog
      ═══════════════════════════════════════════════════════ */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <div className="h-1 bg-gradient-to-l from-primary via-primary/70 to-primary/40" />
        <CardHeader className="pb-3 bg-muted/30">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <KeyRound className="h-5 w-5 text-primary" />
            {t("adminSettings.adminPasswordChange")}
          </CardTitle>
          <CardDescription style={isUrdu ? urdu : undefined} className="text-right text-xs">
            {t("adminSettings.adminPasswordChangeDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Button
            onClick={() => {
              setCurrentPassword("");
              setNewPassword("");
              setConfirmPassword("");
              setShowPasswordDialog(true);
            }}
            className="bg-gradient-to-l from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground gap-1.5"
            style={isUrdu ? urdu : undefined}
          >
            <KeyRound className="h-4 w-4" />
            {t("adminSettings.changePassword")}
          </Button>
        </CardContent>
      </Card>

      {/* ═══════════════════════════════════════════════════════
          Change Password Dialog
      ═══════════════════════════════════════════════════════ */}
      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <KeyRound className="h-4 w-4 text-primary" />
              </div>
              {t("adminSettings.changePassword")}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("adminSettings.adminPasswordChangeDesc")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordChange} className="space-y-4 py-2">
            {/* Current Password */}
            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.currentPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showCurrentPassword ? "text" : "password"}
                  placeholder={t("adminSettings.currentPasswordPlaceholder")}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="rounded-xl bg-background/50 pr-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.newPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  placeholder={t("adminSettings.passwordMinLengthDesc")}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`rounded-xl bg-background/50 pr-10 ${
                    confirmPassword && confirmPassword !== newPassword ? "border-red-300 dark:border-red-700" : ""
                  }`}
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {/* Password Strength Indicator */}
              {newPassword && (
                <div className="space-y-1.5">
                  <div className="flex gap-1">
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${
                      getPasswordStrength(newPassword) === "weak" ? "bg-red-400" :
                      getPasswordStrength(newPassword) === "medium" ? "bg-amber-400" :
                      "bg-emerald-400"
                    }`} />
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${
                      getPasswordStrength(newPassword) === "weak" ? "bg-gray-200 dark:bg-gray-700" :
                      getPasswordStrength(newPassword) === "medium" ? "bg-amber-400" :
                      "bg-emerald-400"
                    }`} />
                    <div className={`h-1.5 flex-1 rounded-full transition-colors ${
                      getPasswordStrength(newPassword) === "strong" ? "bg-emerald-400" : "bg-gray-200 dark:bg-gray-700"
                    }`} />
                  </div>
                  <p className={`text-xs text-right ${
                    getPasswordStrength(newPassword) === "weak" ? "text-red-500" :
                    getPasswordStrength(newPassword) === "medium" ? "text-amber-600 dark:text-amber-400" :
                    "text-emerald-600 dark:text-emerald-400"
                  }`} style={isUrdu ? urdu : undefined}>
                    {getPasswordStrength(newPassword) === "weak" ? t("adminSettings.passwordWeak") :
                     getPasswordStrength(newPassword) === "medium" ? t("adminSettings.passwordMedium") :
                     t("adminSettings.passwordStrong")}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.confirmNewPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder={t("adminSettings.confirmPasswordPlaceholder")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`rounded-xl bg-background/50 pl-10 ${
                    confirmPassword && confirmPassword !== newPassword ? "border-red-300 dark:border-red-700" : ""
                  }`}
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword && newPassword && confirmPassword !== newPassword && (
                <p className="text-xs text-destructive text-right" style={isUrdu ? urdu : undefined}>
                  {t("adminSettings.passwordMismatchInline")}
                </p>
              )}
            </div>
          </form>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowPasswordDialog(false)}
              style={isUrdu ? urdu : undefined}
              className="rounded-xl"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => handlePasswordChange(new Event("submit") as any)}
              disabled={
                passwordLoading ||
                !currentPassword ||
                !newPassword ||
                !confirmPassword ||
                newPassword !== confirmPassword
              }
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-1.5 rounded-xl shadow-sm"
              style={isUrdu ? urdu : undefined}
            >
              {passwordLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t("adminSettings.changePassword")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════════════════════════════════════════
          Admin Username Change
      ═══════════════════════════════════════════════════════ */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <div className="h-1 bg-gradient-to-l from-violet-400 via-violet-300 to-violet-200 dark:from-violet-600 dark:via-violet-500 dark:to-violet-400" />
        <CardHeader className="pb-3 bg-violet-50/30 dark:bg-violet-900/10">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <UserCog className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            {t("adminSettings.adminUsernameChange")}
          </CardTitle>
          <CardDescription style={isUrdu ? urdu : undefined} className="text-right text-xs">
            {t("adminSettings.adminUsernameChangeDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          {/* Current username display */}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/50 border">
            <AtSign className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
              {t("adminSettings.currentUsername")}
            </span>
            <strong dir="ltr" className="text-sm font-mono bg-background px-2 py-0.5 rounded">
              {user.username || "admin"}
            </strong>
          </div>

          <form onSubmit={handleUsernameChange} className="space-y-4">
            {/* Current Password for verification */}
            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.currentPasswordForVerification")}
              </Label>
              <div className="relative">
                <Input
                  type={showUsernamePassword ? "text" : "password"}
                  placeholder={t("adminSettings.currentPasswordPlaceholder")}
                  value={usernameCurrentPassword}
                  onChange={(e) => setUsernameCurrentPassword(e.target.value)}
                  className="rounded-xl bg-background/50 pl-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowUsernamePassword(!showUsernamePassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                >
                  {showUsernamePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* New Username */}
            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.newUsername")}
              </Label>
              <Input
                type="text"
                placeholder={t("adminSettings.newUsernamePlaceholder")}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))}
                className="rounded-xl bg-background/50"
                dir="ltr"
                maxLength={30}
              />
              {newUsername && !/^[a-zA-Z0-9_]{3,30}$/.test(newUsername) && (
                <p className="text-xs text-destructive text-right" style={isUrdu ? urdu : undefined}>
                  {t("adminSettings.usernameInvalidDesc")}
                </p>
              )}
              {newUsername && /^[a-zA-Z0-9_]{3,30}$/.test(newUsername) && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 text-right" style={isUrdu ? urdu : undefined}>
                  {t("adminSettings.usernameValid")}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={usernameLoading || !usernameCurrentPassword || !/^[a-zA-Z0-9_]{3,30}$/.test(newUsername)}
              className="bg-gradient-to-l from-violet-600 to-violet-500 hover:from-violet-700 hover:to-violet-600 text-white gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {usernameLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserCog className="h-4 w-4" />
              )}
              {t("adminSettings.adminUsernameChange")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ═══════════════════════════════════════════════════════
          Institution Search by Phone
      ═══════════════════════════════════════════════════════ */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <div className="h-1 bg-gradient-to-l from-emerald-400 via-emerald-300 to-emerald-200 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
        <CardHeader className="pb-3 bg-emerald-50/50 dark:bg-emerald-900/10">
          <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-base">
            <Phone className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {t("adminSettings.institutionSearch")}
          </CardTitle>
          <CardDescription style={isUrdu ? urdu : undefined} className="text-right text-xs">
            {t("adminSettings.institutionSearchDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <form onSubmit={handleSearch} className="flex items-end gap-3">
            <div className="flex-1 space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.nazimPhone")}
              </Label>
              <Input
                type="tel"
                placeholder={t("adminSettings.enterPhone")}
                value={searchPhone}
                onChange={(e) => setSearchPhone(e.target.value)}
                className="rounded-xl bg-background/50"
                dir="ltr"
              />
            </div>
            <Button
              type="submit"
              disabled={searchLoading}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-1.5 flex-shrink-0"
              style={isUrdu ? urdu : undefined}
            >
              {searchLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              {t("common.search")}
            </Button>
          </form>

          {/* Search Results */}
          {searchDone && searchResults.length === 0 && (
            <Alert className="rounded-xl border-amber-200 bg-amber-50/50 dark:bg-amber-900/10 dark:border-amber-800">
              <AlertDescription className="text-center text-sm" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.noInstitutionFound")}
              </AlertDescription>
            </Alert>
          )}

          {searchResults.length > 0 && (
            <div className="space-y-3">
              {searchResults.map((inst) => (
                <div
                  key={inst.madrasaId}
                  className="p-4 rounded-xl border bg-background/50 space-y-3"
                >
                  {/* Institution Info */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                          {inst.madrasaName}
                        </span>
                        {inst.isPremium && (
                          <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700 gap-0.5" style={isUrdu ? urdu : undefined}>
                            {t("common.premium")}
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1 mr-6">
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
                          <AtSign className="h-3 w-3 shrink-0" />
                          {t("adminSettings.institutionUsername")}
                          <strong dir="ltr" className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                            {inst.madrasaUsername}
                          </strong>
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
                          <UserCheck className="h-3 w-3 shrink-0" />
                          {t("adminSettings.nazimColon")} <strong>{inst.nazimName}</strong>
                          <span dir="ltr" className="text-muted-foreground">({inst.nazimUsername})</span>
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
                          <Phone className="h-3 w-3 shrink-0" />
                          {t("adminSettings.phoneColon")} <span dir="ltr">{inst.nazimPhone}</span>
                        </p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                          <span>{t("adminSettings.classesColon")} {inst.totalClasses}</span>
                          <span>{t("adminSettings.studentsColon")} {inst.totalStudents}</span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              inst.nazimStatus === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-700"
                                : inst.nazimStatus === "PENDING"
                                ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-700"
                                : "bg-red-50 text-red-700 border-red-300 dark:bg-red-900/20 dark:text-red-400 dark:border-red-700"
                            }`}
                            style={isUrdu ? urdu : undefined}
                          >
                            {inst.nazimStatus === "APPROVED"
                              ? t("adminSettings.approvedStatus")
                              : inst.nazimStatus === "PENDING"
                              ? t("adminSettings.pendingApproval")
                              : inst.nazimStatus === "BLOCKED"
                              ? t("adminSettings.blockedStatus")
                              : inst.nazimStatus}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs gap-1.5 text-emerald-600 border-emerald-300 hover:bg-emerald-50 dark:text-emerald-400 dark:border-emerald-700 dark:hover:bg-emerald-900/20"
                      onClick={() => {
                        setResetTarget(inst);
                        setNewPin("");
                      }}
                      style={isUrdu ? urdu : undefined}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {t("adminSettings.resetInstitutionPassword")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs gap-1.5 text-blue-600 border-blue-300 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-700 dark:hover:bg-blue-900/20"
                      onClick={() => {
                        setNazimResetTarget(inst);
                        setNazimNewPassword("");
                      }}
                      style={isUrdu ? urdu : undefined}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {t("adminSettings.resetNazimPassword")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══════════════════════════════════════════════════════
          Institution PIN Reset Dialog
      ═══════════════════════════════════════════════════════ */}
      {resetTarget && (
        <Card className="overflow-hidden border-2 border-emerald-200 dark:border-emerald-800 shadow-lg">
          <div className="h-1 bg-gradient-to-l from-emerald-400 via-emerald-300 to-emerald-200 dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-400" />
          <CardContent className="pt-5 pb-5 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-bold text-sm text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.resetPinTitle")}
              </h3>
            </div>

            <Alert className="rounded-xl border-emerald-200 bg-emerald-50/50 dark:bg-emerald-900/10 dark:border-emerald-800">
              <AlertDescription className="text-sm" style={isUrdu ? urdu : undefined}>
                <strong>{resetTarget.madrasaName}</strong> {t("adminSettings.resetPinDesc")}
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.new4DigitPassword")}
              </Label>
              <div className="relative">
                <Input
                  type={showNewPin ? "text" : "password"}
                  maxLength={4}
                  placeholder="••••"
                  value={newPin}
                  onChange={(e) =>
                    setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  className="text-center rounded-xl h-12 bg-background/50 tracking-[0.5em] text-xl pl-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPin(!showNewPin)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                >
                  {showNewPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleResetPin}
                disabled={resetLoading || !/^\d{4}$/.test(newPin)}
                className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white gap-1.5 flex-1"
                style={isUrdu ? urdu : undefined}
              >
                {resetLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                {t("adminSettings.resetButton")}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setResetTarget(null);
                  setNewPin("");
                }}
                style={isUrdu ? urdu : undefined}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════
          Nazim Password Reset Dialog
      ═══════════════════════════════════════════════════════ */}
      {nazimResetTarget && (
        <Card className="overflow-hidden border-2 border-blue-200 dark:border-blue-800 shadow-lg">
          <div className="h-1 bg-gradient-to-l from-blue-400 via-blue-300 to-blue-200 dark:from-blue-600 dark:via-blue-500 dark:to-blue-400" />
          <CardContent className="pt-5 pb-5 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h3 className="font-bold text-sm text-blue-700 dark:text-blue-400" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.resetNazimPassword")}
              </h3>
            </div>

            <Alert className="rounded-xl border-blue-200 bg-blue-50/50 dark:bg-blue-900/10 dark:border-blue-800">
              <AlertDescription className="text-sm" style={isUrdu ? urdu : undefined}>
                <strong>{nazimResetTarget.nazimName}</strong> ({nazimResetTarget.nazimUsername}) {t("adminSettings.nazimPasswordResetDesc")}
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label className="text-right block text-sm font-medium" style={isUrdu ? urdu : undefined}>
                {t("adminSettings.newPasswordMin6")}
              </Label>
              <div className="relative">
                <Input
                  type={showNazimNewPassword ? "text" : "password"}
                  placeholder={t("adminSettings.newPasswordPlaceholder")}
                  value={nazimNewPassword}
                  onChange={(e) => setNazimNewPassword(e.target.value)}
                  className="rounded-xl bg-background/50 pl-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowNazimNewPassword(!showNazimNewPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                >
                  {showNazimNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleNazimPasswordReset}
                disabled={nazimResetLoading || nazimNewPassword.length < 6}
                className="bg-gradient-to-l from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white gap-1.5 flex-1"
                style={isUrdu ? urdu : undefined}
              >
                {nazimResetLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                {t("adminSettings.resetButton")}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setNazimResetTarget(null);
                  setNazimNewPassword("");
                }}
                style={isUrdu ? urdu : undefined}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════
          Admin Guide
      ═══════════════════════════════════════════════════════ */}
      <Card className="rounded-2xl border-0 shadow-sm border-dashed">
        <CardContent className="pt-5 pb-5">
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 dark:bg-blue-900/10 dark:border-blue-800 p-4 space-y-2">
            <p className="text-xs font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5" style={isUrdu ? urdu : undefined}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {t("adminSettings.adminGuide")}
            </p>
            <ul className="text-xs text-blue-600 dark:text-blue-400 space-y-1 mr-5 list-disc" style={isUrdu ? urdu : undefined}>
              {Array.from({ length: 7 }, (_, i) => (
                <li key={i}>{t(`adminSettings.guidePoints.${i}`)}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
