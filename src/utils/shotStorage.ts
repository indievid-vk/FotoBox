import type { CapturedShot } from '../types/photo';

const DB_NAME = 'kadrmaster_gallery_db';
const DB_VERSION = 1;
const STORE_NAME = 'shots';
const LEGACY_LOCAL_KEY = 'kadrmaster_shots_v1';
const MAX_STORED_SHOTS = 80;

function openGalleryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLegacyLocalShots(): CapturedShot[] {
  try {
    const raw = localStorage.getItem(LEGACY_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CapturedShot[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackLocalShots(shots: CapturedShot[]): void {
  // Keep lightweight localStorage mirror for small sets only; never throw on quota
  for (const limit of [8, 4, 2]) {
    try {
      localStorage.setItem(LEGACY_LOCAL_KEY, JSON.stringify(shots.slice(0, limit)));
      return;
    } catch {
      // try fewer items
    }
  }
  try {
    localStorage.removeItem(LEGACY_LOCAL_KEY);
  } catch {
    // ignore
  }
}

export async function loadStoredShots(): Promise<CapturedShot[]> {
  const legacyShots = readLegacyLocalShots();
  const db = await openGalleryDb();

  if (!db) {
    return legacyShots;
  }

  const dbShots = await new Promise<CapturedShot[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as (CapturedShot & { _order?: number })[]) : [];
        rows.sort((a, b) => (b._order ?? 0) - (a._order ?? 0));
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  // Migrate any legacy localStorage shots into IndexedDB once
  if (dbShots.length === 0 && legacyShots.length > 0) {
    await saveStoredShots(legacyShots);
    return legacyShots;
  }

  return dbShots;
}

export async function saveStoredShots(shots: CapturedShot[]): Promise<boolean> {
  const trimmed = shots.slice(0, MAX_STORED_SHOTS);
  const db = await openGalleryDb();

  if (!db) {
    writeFallbackLocalShots(trimmed);
    return true;
  }

  const ok = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();

      const total = trimmed.length;
      trimmed.forEach((shot, idx) => {
        store.put({ ...shot, _order: total - idx });
      });

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });

  if (!ok) {
    writeFallbackLocalShots(trimmed);
  } else {
    // Clear legacy bloated localStorage copy so it doesn't exhaust 5MB quota
    try {
      localStorage.removeItem(LEGACY_LOCAL_KEY);
    } catch {
      // ignore
    }
  }

  return ok;
}
