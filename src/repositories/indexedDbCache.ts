import type { CollectionFileName } from '@/config/driveStructure';
import type { CollectionMap } from '@/domain/types';
import type { DriveProjectLayout } from '@/services/driveApi';

const DB_NAME = 'dockbuddy_cache_v1';
const STORE_NAME = 'collections';
const DB_VERSION = 1;

export interface CachedProjectSnapshot {
  projectKey: string;
  collections: CollectionMap;
  collectionFileIds: Partial<Record<CollectionFileName, string>>;
  modifiedTimes: Partial<Record<CollectionFileName, string>>;
  cachedAt: string;
  layout?: DriveProjectLayout;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'projectKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB.'));
  });
}

export async function saveSnapshotToCache(snapshot: CachedProjectSnapshot): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Cache lokal bersifat best-effort, tidak memblokir operasi utama
  }
}

export async function loadSnapshotFromCache(
  projectKey: string,
): Promise<CachedProjectSnapshot | null> {
  try {
    const db = await openDb();
    const result = await new Promise<CachedProjectSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(projectKey);
      req.onsuccess = () => resolve((req.result as CachedProjectSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearSnapshotCache(projectKey: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(projectKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Abaikan
  }
}
