import { openDB, type IDBPDatabase } from "idb";

// ─── Queued mutation type ────────────────────────────────────
export interface QueuedMutation {
  id: string;
  url: string;
  method: string;       // 'POST' | 'PUT' | 'DELETE'
  body: string;         // JSON stringified
  headers: string;      // JSON stringified Record<string, string>
  createdAt: number;
  retryCount: number;
  madrasaId?: string;
}

// ─── Database info ───────────────────────────────────────────
const DB_NAME = "dmd-sync-queue";
const DB_VERSION = 1;
const STORE_NAME = "mutations";

// ─── Singleton DB instance ───────────────────────────────────
let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
          store.createIndex("madrasaId", "madrasaId");
        }
      },
    });
  }
  return dbPromise;
}

// ─── Generate simple unique ID ───────────────────────────────
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ─── Change listeners ────────────────────────────────────────
const listeners = new Set<(count: number) => void>();

function notifyListeners(count: number) {
  listeners.forEach((fn) => fn(count));
}

// ─── Sync Queue API ──────────────────────────────────────────
export const syncQueue = {
  /**
   * Add a mutation to the queue
   */
  async enqueue(options: {
    url: string;
    method: string;
    body: string;
    headers?: Record<string, string>;
    madrasaId?: string;
  }): Promise<string> {
    const db = await getDB();
    const mutation: QueuedMutation = {
      id: generateId(),
      url: options.url,
      method: options.method,
      body: options.body,
      headers: JSON.stringify(options.headers || {}),
      createdAt: Date.now(),
      retryCount: 0,
      madrasaId: options.madrasaId,
    };
    await db.put(STORE_NAME, mutation);
    const count = await db.count(STORE_NAME);
    notifyListeners(count);
    return mutation.id;
  },

  /**
   * Remove a mutation from the queue (after successful sync)
   */
  async dequeue(id: string): Promise<void> {
    const db = await getDB();
    await db.delete(STORE_NAME, id);
    const count = await db.count(STORE_NAME);
    notifyListeners(count);
  },

  /**
   * Get all queued mutations, ordered by creation time
   */
  async getAll(): Promise<QueuedMutation[]> {
    const db = await getDB();
    const all = await db.getAll(STORE_NAME);
    return all.sort((a, b) => a.createdAt - b.createdAt);
  },

  /**
   * Get count of queued mutations
   */
  async getCount(): Promise<number> {
    const db = await getDB();
    return db.count(STORE_NAME);
  },

  /**
   * Increment retry count for a mutation
   */
  async markRetried(id: string): Promise<void> {
    const db = await getDB();
    const entry = await db.get(STORE_NAME, id);
    if (entry) {
      entry.retryCount++;
      await db.put(STORE_NAME, entry);
    }
  },

  /**
   * Clear all queued mutations
   */
  async clear(): Promise<void> {
    const db = await getDB();
    await db.clear(STORE_NAME);
    notifyListeners(0);
  },

  /**
   * Subscribe to queue count changes
   */
  onChange(callback: (count: number) => void): () => void {
    listeners.add(callback);
    // Return unsubscribe function
    return () => {
      listeners.delete(callback);
    };
  },
};
