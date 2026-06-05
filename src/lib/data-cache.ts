import { cacheStore } from "./cache-store";
import { syncQueue } from "./sync-queue";
import { onlineDetector } from "./online-detector";

// ─── In-flight request deduplication ────────────────────────
const inflightRequests = new Map<string, Promise<any>>();

// ─── Current user context for cache scoping ─────────────────
let currentUserId: string | null = null;

/**
 * Set the current user ID for cache key scoping.
 * Call this when the session changes (login/logout/user switch).
 */
export function setCacheUserContext(userId: string | null) {
  if (currentUserId !== userId) {
    currentUserId = userId;
    // Don't clear cache here — stale data will be revalidated in background
  }
}

// ─── Cache key generator ─────────────────────────────────────
export function generateCacheKey(url: string): string {
  const userPrefix = currentUserId ? `user:${currentUserId}:` : "";
  return `api:${userPrefix}${url}`;
}

// ─── CachedFetch options ─────────────────────────────────────
interface CachedFetchOptions {
  cacheKey?: string;
  ttl?: number;
  staleWhileRevalidate?: boolean;
  madrasaId?: string;
  userId?: string;
  signal?: AbortSignal;
}

interface CachedFetchResult<T> {
  data: T;
  fromCache: boolean;
  isStale: boolean;
}

// ─── cachedFetch: Read data with cache-first strategy ────────
export async function cachedFetch<T>(
  url: string,
  options?: CachedFetchOptions
): Promise<CachedFetchResult<T>> {
  const key = options?.cacheKey || generateCacheKey(url);
  const isOnline = onlineDetector.isOnline();

  // 1. Try to get from cache
  const cached = await cacheStore.get<T>(key);

  // 2. If offline, return cache (even if stale)
  if (!isOnline) {
    if (cached) {
      return { data: cached.data, fromCache: true, isStale: true };
    }
    throw new Error("Offline and no cached data available");
  }

  // 3. If cache exists and not stale, return it
  if (cached && !cached.isStale) {
    return { data: cached.data, fromCache: true, isStale: false };
  }

  // 4. If cache exists but stale → return it, revalidate in background
  if (cached && options?.staleWhileRevalidate !== false) {
    // Background revalidation (don't await)
    revalidateInBackground(key, url, options);
    return { data: cached.data, fromCache: true, isStale: cached.isStale };
  }

  // 5. No cache → make network request (with deduplication)
  const inflightKey = url;
  if (inflightRequests.has(inflightKey)) {
    const data = await inflightRequests.get(inflightKey)!;
    return { data, fromCache: false, isStale: false };
  }

  const fetchPromise = (async () => {
    const response = await fetch(url, { signal: options?.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    // Cache the result
    await cacheStore.set(key, data, {
      madrasaId: options?.madrasaId,
      ttl: options?.ttl,
    });

    return data;
  })();

  inflightRequests.set(inflightKey, fetchPromise);
  try {
    const data = await fetchPromise;
    return { data, fromCache: false, isStale: false };
  } finally {
    inflightRequests.delete(inflightKey);
  }
}

// ─── Background revalidation ────────────────────────────────
async function revalidateInBackground(
  key: string,
  url: string,
  options?: CachedFetchOptions
): Promise<void> {
  try {
    const response = await fetch(url, { signal: options?.signal });
    if (response.ok) {
      const data = await response.json();
      await cacheStore.set(key, data, {
        madrasaId: options?.madrasaId,
        ttl: options?.ttl,
      });
    }
  } catch {
    // Silently fail — cached data is still valid
  }
}

// ─── QueuedFetch options ─────────────────────────────────────
interface QueuedFetchOptions {
  invalidatePatterns?: string[];
  madrasaId?: string;
}

// ─── queuedFetch: Write data with offline queue ──────────────
export async function queuedFetch(
  url: string,
  fetchOptions: RequestInit,
  queueOptions?: QueuedFetchOptions
): Promise<Response> {
  const isOnline = onlineDetector.isOnline();

  // If online → try the fetch normally
  if (isOnline) {
    try {
      const response = await fetch(url, fetchOptions);
      if (response.ok) {
        // Invalidate related cache entries
        if (queueOptions?.invalidatePatterns) {
          for (const pattern of queueOptions.invalidatePatterns) {
            await cacheStore.invalidate(generateCacheKey(pattern));
          }
        }
        return response;
      }
      // Server error (4xx, 5xx) — don't queue, throw
      return response;
    } catch (err) {
      // Network error might mean we went offline
      if (!onlineDetector.isOnline()) {
        // Fall through to offline queue
      } else {
        throw err;
      }
    }
  }

  // Offline → queue the mutation
  await syncQueue.enqueue({
    url,
    method: fetchOptions.method || "POST",
    body: (fetchOptions.body as string) || "",
    headers: (fetchOptions.headers as Record<string, string>) || {},
    madrasaId: queueOptions?.madrasaId,
  });

  // Invalidate related cache entries so next read triggers a fresh fetch
  if (queueOptions?.invalidatePatterns) {
    for (const pattern of queueOptions.invalidatePatterns) {
      await cacheStore.invalidate(generateCacheKey(pattern));
    }
  }

  // Return a synthetic "queued" response
  return new Response(JSON.stringify({ queued: true, offline: true }), {
    status: 202,
    headers: { "Content-Type": "application/json" },
  });
}

// ─── Cache invalidation patterns map ─────────────────────────
const INVALIDATION_MAP: Record<string, string[]> = {
  "/api/diary": ["/api/diary"],
  "/api/attendance": ["/api/attendance"],
  "/api/students": ["/api/students", "/api/classes"],
  "/api/classes": ["/api/classes", "/api/students"],
  "/api/teachers": ["/api/teachers", "/api/classes"],
  "/api/exams": ["/api/exams", "/api/results"],
  "/api/results": ["/api/results", "/api/exams"],
  "/api/holidays": ["/api/holidays"],
  "/api/settings": ["/api/settings"],
  "/api/announcements": ["/api/announcements"],
  "/api/accounts": ["/api/accounts"],
};

/**
 * Get cache invalidation patterns for a mutation URL
 */
export function getInvalidationPatterns(url: string, method: string): string[] {
  if (method === "GET") return [];
  const basePath = url.split("?")[0];
  // Try exact match first
  if (INVALIDATION_MAP[basePath]) return INVALIDATION_MAP[basePath];
  // Try removing last segment (for detail routes like /api/students/xxx)
  const parentPath = basePath.replace(/\/[^/]+$/, "");
  return INVALIDATION_MAP[parentPath] || [basePath];
}
