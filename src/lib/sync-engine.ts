import { syncQueue } from "./sync-queue";
import { cacheStore } from "./cache-store";
import { onlineDetector } from "./online-detector";
import { getInvalidationPatterns, generateCacheKey } from "./data-cache";

// ─── Sync result types ───────────────────────────────────────
export interface SyncResult {
  pushed: number;
  failed: number;
  errors: string[];
}

// ─── Sync event listeners ────────────────────────────────────
type SyncListener = () => void;
const startListeners = new Set<SyncListener>();
const completeListeners = new Set<(result: SyncResult) => void>();

// ─── Max retries before giving up on a mutation ──────────────
const MAX_RETRIES = 5;

// ─── Sync Engine API ─────────────────────────────────────────
export const syncEngine = {
  /**
   * Full sync: push all queued mutations, then refresh cache
   */
  async fullSync(madrasaId?: string): Promise<SyncResult> {
    if (!onlineDetector.isOnline()) {
      return { pushed: 0, failed: 0, errors: ["Offline — cannot sync"] };
    }

    startListeners.forEach((fn) => fn());

    const result = await this.pushPending();

    // After pushing, refresh all cache for the madrasa
    if (madrasaId && result.failed === 0) {
      await cacheStore.invalidateAll(madrasaId);
    }

    completeListeners.forEach((fn) => fn(result));
    return result;
  },

  /**
   * Push only: replay all queued mutations
   */
  async pushPending(): Promise<SyncResult> {
    const mutations = await syncQueue.getAll();
    if (mutations.length === 0) {
      return { pushed: 0, failed: 0, errors: [] };
    }

    let pushed = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const mutation of mutations) {
      try {
        const headers = JSON.parse(mutation.headers || "{}");

        const response = await fetch(mutation.url, {
          method: mutation.method,
          headers: {
            "Content-Type": "application/json",
            ...headers,
          },
          body: mutation.body || undefined,
        });

        if (response.ok) {
          // Successfully pushed — remove from queue
          await syncQueue.dequeue(mutation.id);

          // Invalidate related cache
          const patterns = getInvalidationPatterns(mutation.url, mutation.method);
          for (const pattern of patterns) {
            await cacheStore.invalidate(generateCacheKey(pattern));
          }

          pushed++;
        } else {
          // Server rejected — increment retry
          await syncQueue.markRetried(mutation.id);

          if (mutation.retryCount >= MAX_RETRIES) {
            // Give up on this mutation
            await syncQueue.dequeue(mutation.id);
            errors.push(`${mutation.method} ${mutation.url}: Server error (${response.status})`);
          }

          failed++;
        }
      } catch (err) {
        // Network error — increment retry
        await syncQueue.markRetried(mutation.id);

        if (mutation.retryCount >= MAX_RETRIES) {
          await syncQueue.dequeue(mutation.id);
          errors.push(`${mutation.method} ${mutation.url}: Network error`);
        }

        failed++;
      }
    }

    return { pushed, failed, errors };
  },

  /**
   * Pull fresh data: invalidate all cache (forces re-fetch on next read)
   */
  async pullFresh(madrasaId: string): Promise<void> {
    await cacheStore.invalidateAll(madrasaId);
  },

  /**
   * Subscribe to sync events
   */
  onSyncStart(callback: SyncListener): () => void {
    startListeners.add(callback);
    return () => startListeners.delete(callback);
  },

  onSyncComplete(callback: (result: SyncResult) => void): () => void {
    completeListeners.add(callback);
    return () => completeListeners.delete(callback);
  },
};
