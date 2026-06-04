"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { useOnlineStatus } from "@/lib/online-detector";
import { syncEngine } from "@/lib/sync-engine";
import { syncQueue } from "@/lib/sync-queue";
import {
  RefreshCw,
  CloudOff,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

// ─── Sync Button Component with Data Backup Indicator ────────
export default function SyncButton() {
  const { data: session } = useSession();
  const { t, isUrdu } = useTranslation();
  const { isOnline: netOnline } = useOnlineStatus();
  const {
    isSyncing,
    setSyncing,
    setPendingSyncCount,
    setLastSyncedAt,
    pendingSyncCount,
    lastSyncedAt,
  } = useAppStore();

  const user = session?.user as { madrasaId?: string } | undefined;
  const madrasaId = user?.madrasaId || "";

  // Subscribe to sync queue changes
  useEffect(() => {
    const unsubscribe = syncQueue.onChange((count) => {
      setPendingSyncCount(count);
    });

    // Get initial count
    syncQueue.getCount().then(setPendingSyncCount);

    return unsubscribe;
  }, [setPendingSyncCount]);

  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    setSyncing(true);

    try {
      const result = await syncEngine.fullSync(madrasaId);
      setLastSyncedAt(new Date().toISOString());

      if (result.failed > 0) {
        toast({
          title: t("sync.syncError"),
          description: `${result.pushed} ✅ ${result.failed} ❌`,
          variant: "destructive",
        });
      } else if (result.pushed > 0) {
        toast({
          title: t("sync.syncSuccess"),
          description: `${result.pushed} changes synced`,
        });
      } else {
        toast({ title: t("sync.synced") });
      }
    } catch (err: any) {
      toast({
        title: t("sync.syncError"),
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  }, [isSyncing, madrasaId, setSyncing, setLastSyncedAt, t]);

  // Determine button state
  const isOffline = !netOnline;
  const hasPending = pendingSyncCount > 0;

  // Format last synced time
  const formatLastSynced = useCallback(() => {
    if (!lastSyncedAt) return null;
    try {
      const date = new Date(lastSyncedAt);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (isUrdu) {
        if (diffMins < 1) return "ابھی";
        if (diffMins < 60) return `${diffMins} منٹ پہلے`;
        if (diffHours < 24) return `${diffHours} گھنٹے پہلے`;
        return `${diffDays} دن پہلے`;
      } else {
        if (diffMins < 1) return "just now";
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        return `${diffDays}d ago`;
      }
    } catch {
      return null;
    }
  }, [lastSyncedAt, isUrdu]);

  const lastSyncLabel = formatLastSynced();

  // Status color: green=synced, amber=pending, red=offline/error
  const getStatusColor = () => {
    if (isOffline) return "text-red-500 dark:text-red-400";
    if (hasPending) return "text-amber-500 dark:text-amber-400";
    return "text-emerald-500 dark:text-emerald-400";
  };

  const getStatusBg = () => {
    if (isOffline) return "bg-red-50 dark:bg-red-900/20";
    if (hasPending) return "bg-amber-50 dark:bg-amber-900/20";
    return "bg-emerald-50/60 dark:bg-emerald-900/10";
  };

  const getStatusHoverBg = () => {
    if (isOffline) return "hover:bg-red-100/60 dark:hover:bg-red-900/30";
    if (hasPending) return "hover:bg-amber-100/60 dark:hover:bg-amber-900/30";
    return "hover:bg-emerald-100/60 dark:hover:bg-emerald-900/20";
  };

  // Build the tooltip title
  const tooltipTitle = isOffline
    ? t("sync.offline")
    : hasPending
    ? t("sync.pendingCount").replace("{count}", String(pendingSyncCount))
    : lastSyncLabel
    ? `${t("sync.synced")} — ${lastSyncLabel}`
    : t("sync.syncNow");

  return (
    <div className="relative flex items-center">
      <button
        onClick={handleSync}
        disabled={isSyncing || isOffline}
        className={`relative flex items-center gap-1.5 h-8 px-2 rounded-lg transition-all duration-200 ${getStatusBg()} ${getStatusColor()} ${
          isOffline
            ? "cursor-not-allowed opacity-60"
            : isSyncing
            ? "cursor-wait"
            : getStatusHoverBg()
        }`}
        aria-label={tooltipTitle}
        title={tooltipTitle}
      >
        {isOffline ? (
          <CloudOff className="h-3.5 w-3.5" />
        ) : isSyncing ? (
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        ) : hasPending ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5" />
        )}

        {/* Status label (desktop only) */}
        <span
          className={`hidden md:inline text-[10px] font-medium ${getStatusColor()}`}
          style={isUrdu ? { fontFamily: "var(--urdu-font-family)" } : {}}
        >
          {isOffline
            ? t("sync.offline")
            : hasPending
            ? t("sync.pending")
            : lastSyncLabel || t("sync.syncNow")}
        </span>

        {/* Pending count badge */}
        {hasPending && !isOffline && (
          <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-amber-500 text-white text-[8px] font-bold flex items-center justify-center px-1">
            {pendingSyncCount > 99 ? "99+" : pendingSyncCount}
          </span>
        )}
      </button>

      {/* Last synced indicator — small text below (desktop) */}
      {lastSyncLabel && !isOffline && !hasPending && (
        <span
          className="hidden lg:block absolute -bottom-3 left-1/2 -translate-x-1/2 text-[8px] text-muted-foreground/70 whitespace-nowrap"
          style={isUrdu ? { fontFamily: "var(--urdu-font-family)" } : {}}
        >
          <Clock className="h-2 w-2 inline-block mr-0.5" />
          {lastSyncLabel}
        </span>
      )}
    </div>
  );
}
