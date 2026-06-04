"use client";

import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n";
import BackupRestoreUI from "@/components/backup-restore";
import { HardDrive, Shield, Clock, Database } from "lucide-react";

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

export default function BackupPage() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const madrasaName = user?.madrasaName || "";
  const role = user?.role || "";

  // ── Get last backup from localStorage ──
  const getLastBackup = (): string | null => {
    try {
      return localStorage.getItem(`dmd-last-backup-${madrasaId}`);
    } catch {
      return null;
    }
  };

  const lastBackup = getLastBackup();

  const formatLastBackup = () => {
    if (!lastBackup) return isUrdu ? "کبھی نہیں" : "Never";
    try {
      const locale = isUrdu ? "ur-PK" : "en-US";
      return new Date(lastBackup).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isUrdu ? "کبھی نہیں" : "Never";
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6" dir={dir}>
      {/* ── Header Section ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-bl from-emerald-600 via-emerald-500 to-teal-500 p-6 text-white shadow-lg shadow-emerald-500/20">
        {/* Decorative background pattern */}
        <div className="absolute inset-0 opacity-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 20% 50%, rgba(255,255,255,0.3) 0%, transparent 50%),
                               radial-gradient(circle at 80% 20%, rgba(255,255,255,0.2) 0%, transparent 40%),
                               radial-gradient(circle at 60% 80%, rgba(255,255,255,0.15) 0%, transparent 45%)`,
            }}
          />
        </div>

        <div className="relative flex items-start gap-4">
          <div className="flex items-center justify-center h-14 w-14 rounded-xl bg-white/20 backdrop-blur-sm shrink-0">
            <Database className="h-7 w-7 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2
              className="text-xl font-bold leading-tight"
              style={isUrdu ? urdu : undefined}
            >
              {t("backup.title")}
            </h2>
            <p
              className="text-sm text-white/80 mt-1"
              style={isUrdu ? urdu : undefined}
            >
              {isUrdu
                ? "اپنے مدارس کے تمام ڈیٹا کا بیک اپ لیں اور بحال کریں"
                : "Backup and restore all your madrasa data"}
            </p>
          </div>
        </div>

        {/* Quick stats row */}
        <div className="relative mt-4 grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 rounded-lg bg-white/15 backdrop-blur-sm px-3 py-2">
            <Shield className="h-4 w-4 text-white/80 shrink-0" />
            <div>
              <p
                className="text-[10px] text-white/60 uppercase tracking-wider font-medium"
                style={isUrdu ? urdu : undefined}
              >
                {isUrdu ? "حفاظت" : "Security"}
              </p>
              <p
                className="text-xs font-semibold text-white"
                style={isUrdu ? urdu : undefined}
              >
                {isUrdu ? "خفیہ بیک اپ" : "Encrypted Backup"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-white/15 backdrop-blur-sm px-3 py-2">
            <Clock className="h-4 w-4 text-white/80 shrink-0" />
            <div>
              <p
                className="text-[10px] text-white/60 uppercase tracking-wider font-medium"
                style={isUrdu ? urdu : undefined}
              >
                {t("backup.lastBackup")}
              </p>
              <p
                className="text-xs font-semibold text-white truncate"
                style={isUrdu ? urdu : undefined}
              >
                {formatLastBackup()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Backup & Restore UI ── */}
      <div className="rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm shadow-sm overflow-hidden">
        <div className="p-5">
          <BackupRestoreUI
            madrasaId={madrasaId}
            madrasaName={madrasaName}
            role={role}
          />
        </div>
      </div>

      {/* ── Help Section ── */}
      <div
        className="rounded-xl border border-border/50 bg-muted/30 p-4 space-y-2"
        style={isUrdu ? urdu : undefined}
      >
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <HardDrive className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          {isUrdu ? "بیک اپ کی ہدایات" : "Backup Guide"}
        </div>
        <ul
          className="text-xs text-muted-foreground space-y-1.5 list-disc px-4"
          style={isUrdu ? { ...urdu, marginRight: "16px" } : { marginLeft: "16px" }}
        >
          <li>
            {isUrdu
              ? "بیک اپ فائل میں آپ کے مدارس کا تمام ڈیٹا محفوظ رہتا ہے"
              : "Backup file contains all your madrasa data"}
          </li>
          <li>
            {isUrdu
              ? "ری اسٹور کرنے سے پہلے، موجودہ ڈیٹا حذف ہو جائے گا"
              : "Before restoring, existing data will be replaced"}
          </li>
          <li>
            {isUrdu
              ? "بیک اپ فائل کو محفوظ جگہ پر رکھیں"
              : "Keep your backup file in a safe location"}
          </li>
          <li>
            {isUrdu
              ? "بیک اپ فائل .json فارمیٹ میں ہوتی ہے"
              : "Backup file is in .json format"}
          </li>
        </ul>
      </div>
    </div>
  );
}
