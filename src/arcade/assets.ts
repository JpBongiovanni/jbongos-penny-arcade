import type { AssetKind } from "./types";

const DB_NAME = "jbongo-arcade-assets";
const STORE = "blobs";
const DB_VERSION = 1;

export type StoredAsset = {
  gameId: string;
  slotId: string;
  kind: AssetKind;
  mime: string;
  name: string;
  updatedAt: number;
  blob: Blob;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: ["gameId", "slotId"] });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb open failed"));
  });
}

function assetKey(gameId: string, slotId: string): [string, string] {
  return [gameId, slotId];
}

export class AssetService {
  private cache = new Map<string, string>();

  private cacheKey(gameId: string, slotId: string) {
    return `${gameId}:${slotId}`;
  }

  async put(record: Omit<StoredAsset, "updatedAt">): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).put({ ...record, updatedAt: Date.now() });
    });
    this.revoke(record.gameId, record.slotId);
  }

  async get(gameId: string, slotId: string): Promise<StoredAsset | null> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(assetKey(gameId, slotId));
        req.onsuccess = () => resolve((req.result as StoredAsset | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async remove(gameId: string, slotId: string): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.objectStore(STORE).delete(assetKey(gameId, slotId));
      });
    } catch {
      /* ignore */
    }
    this.revoke(gameId, slotId);
  }

  async objectUrl(gameId: string, slotId: string): Promise<string | null> {
    const hit = this.cache.get(this.cacheKey(gameId, slotId));
    if (hit) return hit;
    const stored = await this.get(gameId, slotId);
    if (!stored) return null;
    const url = URL.createObjectURL(stored.blob);
    this.cache.set(this.cacheKey(gameId, slotId), url);
    return url;
  }

  async listMeta(gameId: string): Promise<Array<Omit<StoredAsset, "blob">>> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          const rows = (req.result as StoredAsset[])
            .filter((r) => r.gameId === gameId)
            .map(({ blob: _blob, ...rest }) => rest);
          resolve(rows);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  private revoke(gameId: string, slotId: string) {
    const k = this.cacheKey(gameId, slotId);
    const url = this.cache.get(k);
    if (url) URL.revokeObjectURL(url);
    this.cache.delete(k);
  }
}

let singleton: AssetService | null = null;

export function getAssets(): AssetService {
  singleton ??= new AssetService();
  return singleton;
}
