"use client";

import type { IDBPDatabase } from "idb";

// ─── Cache entry type ────────────────────────────────────────
interface CacheEntry {
  key: string;
  data: any;
  cachedAt: number;     // timestamp
  ttl: number;          // time-to-live in ms
  madrasaId?: string;
}

// ─── Database info ───────────────────────────────────────────
const DB_NAME = "dmd-cache";
const DB_VERSION = 1;
const STORE_NAME = "responses";

// ─── Singleton DB instance ───────────────────────────────────
let dbPromise: Promise<IDBPDatabase> | null = null;

async function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    // Dynamic import to avoid SSR resolution issues
    const { openDB } = await import("idb");
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("madrasaId", "madrasaId");
        }
      },
    });
  }
  return dbPromise;
}

// ─── Default TTL ─────────────────────────────────────────────
const DEFAULT_TTL = 15 * 60 * 1000; // 15 minutes — balanced for madrasa data that changes daily

// ─── Check if IndexedDB is available ────────────────────────
function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

// ─── Cache Store API ─────────────────────────────────────────
export const cacheStore = {
  /**
   * Store a cached response
   */
  async set(
    key: string,
    data: any,
    options?: { madrasaId?: string; ttl?: number }
  ): Promise<void> {
    if (!isIndexedDBAvailable()) return;
    const db = await getDB();
    const entry: CacheEntry = {
      key,
      data,
      cachedAt: Date.now(),
      ttl: options?.ttl ?? DEFAULT_TTL,
      madrasaId: options?.madrasaId,
    };
    await db.put(STORE_NAME, entry);
  },

  /**
   * Get cached data. Returns null if expired or missing.
   */
  async get<T>(
    key: string
  ): Promise<{ data: T; cachedAt: number; isStale: boolean } | null> {
    if (!isIndexedDBAvailable()) return null;
    const db = await getDB();
    const entry = await db.get(STORE_NAME, key) as CacheEntry | undefined;
    if (!entry) return null;

    const age = Date.now() - entry.cachedAt;
    const isStale = age > entry.ttl;

    return {
      data: entry.data as T,
      cachedAt: entry.cachedAt,
      isStale,
    };
  },

  /**
   * Invalidate cache entries matching a prefix pattern
   */
  async invalidate(pattern: string): Promise<void> {
    if (!isIndexedDBAvailable()) return;
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    let cursor = await store.openCursor();

    while (cursor) {
      const key = cursor.key as string;
      if (key.startsWith(pattern)) {
        await cursor.delete();
      }
      cursor = await cursor.continue();
    }
    await tx.done;
  },

  /**
   * Invalidate all cache for a specific madrasa
   */
  async invalidateAll(madrasaId: string): Promise<void> {
    if (!isIndexedDBAvailable()) return;
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const index = store.index("madrasaId");
    let cursor = await index.openCursor(madrasaId);

    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  },

  /**
   * Get cache size info
   */
  async getSize(): Promise<{ entries: number }> {
    if (!isIndexedDBAvailable()) return { entries: 0 };
    const db = await getDB();
    const count = await db.count(STORE_NAME);
    return { entries: count };
  },

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    if (!isIndexedDBAvailable()) return;
    const db = await getDB();
    await db.clear(STORE_NAME);
  },
};
