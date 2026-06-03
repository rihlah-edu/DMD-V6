"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { useOnlineStatus } from "@/lib/online-detector";
import { syncEngine } from "@/lib/sync-engine";
import { syncQueue } from "@/lib/sync-queue";
import { RefreshCw, CloudOff, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

// ─── Sync Button Component ───────────────────────────────────
export default function SyncButton() {
  const { data: session } = useSession();
  const { t, isUrdu } = useTranslation();
  const { isOnline: netOnline } = useOnlineStatus();
  const { isSyncing, setSyncing, setPendingSyncCount, setLastSyncedAt, pendingSyncCount } = useAppStore();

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

  return (
    <button
      onClick={handleSync}
      disabled={isSyncing || isOffline}
      className={`relative flex items-center justify-center h-8 w-8 rounded-lg transition-all duration-200 ${
        isOffline
          ? "bg-gray-100/50 dark:bg-gray-800/30 text-gray-400 cursor-not-allowed"
          : isSyncing
          ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 cursor-wait"
          : hasPending
          ? "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-900/30"
          : "bg-emerald-50/60 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/20"
      }`}
      aria-label={isOffline ? t("sync.offline") : t("sync.syncNow")}
      title={
        isOffline
          ? t("sync.offline")
          : hasPending
          ? t("sync.pendingCount").replace("{count}", String(pendingSyncCount))
          : t("sync.syncNow")
      }
    >
      {isOffline ? (
        <CloudOff className="h-4 w-4" />
      ) : isSyncing ? (
        <RefreshCw className="h-4 w-4 animate-spin" />
      ) : hasPending ? (
        <>
          <RefreshCw className="h-4 w-4" />
          <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-amber-500 text-white text-[8px] font-bold flex items-center justify-center">
            {pendingSyncCount > 9 ? "9+" : pendingSyncCount}
          </span>
        </>
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      )}
    </button>
  );
}
