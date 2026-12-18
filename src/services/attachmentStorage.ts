import { AppwriteException, Permission, Role } from 'appwrite';
import {
  storage,
  APPWRITE_ENDPOINT,
  APPWRITE_PROJECT_ID,
  APPWRITE_BUCKET_ID,
  isAppwriteBucketConfigured,
  ensureAppwriteSession
} from './appwrite';

const IDB_NAME = 'birbir_khc_attachments_db';
const IDB_STORE = 'files';
const IDB_VERSION = 1;

// Fast in-memory cache for active session
const memoryAttachmentCache = new Map<string, string>();

// Deterministically convert any arbitrary storageKey into a valid Appwrite fileId (<= 36 chars, [a-zA-Z0-9._-])
const toAppwriteFileId = (storageKey: string): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < storageKey.length; i++) {
    const ch = storageKey.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const safeTail = storageKey
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[^a-zA-Z0-9]+/, '')
    .slice(0, 14);
  return `att_${hex1}${hex2}${safeTail ? `_${safeTail}` : ''}`.slice(0, 36);
};

const dataUrlToFile = (dataUrl: string, fileName: string): File | null => {
  try {
    const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/i.exec(dataUrl);
    if (!match) return null;
    const mimeType = match[1] || 'application/octet-stream';
    const rawData = match[2] || '';
    const isBase64 = dataUrl.slice(0, dataUrl.indexOf(',')).toLowerCase().includes(';base64');

    let bytes: Uint8Array;
    if (isBase64) {
      const bin = atob(rawData);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
    } else {
      const decoded = decodeURIComponent(rawData);
      bytes = new TextEncoder().encode(decoded);
    }
    const cleanName = (fileName || 'attachment').replace(/[^\w.\-\u1200-\u137F]+/g, '_');
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return new File([buffer], cleanName, { type: mimeType });
  } catch {
    return null;
  }
};

const blobToDataUrl = (blob: Blob): Promise<string | null> => {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
};

let _attachmentPersistRequested = false;
const openAttachmentDb = (): Promise<IDBDatabase | null> => {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!_attachmentPersistRequested && typeof navigator !== 'undefined' && navigator.storage?.persist) {
    _attachmentPersistRequested = true;
    void navigator.storage.persist().catch(() => {});
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const readFromIdb = async (key: string): Promise<string | null> => {
  const db = await openAttachmentDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const writeToIdb = async (key: string, dataUrl: string): Promise<void> => {
  const db = await openAttachmentDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};

const removeFromIdb = async (key: string): Promise<void> => {
  const db = await openAttachmentDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};

export const saveAttachmentFile = async (
  storageKey: string,
  fileName: string,
  dataUrl: string
): Promise<void> => {
  if (!storageKey || !dataUrl) return;

  // 1. Store immediately in memory + IndexedDB (zero truncation, instant offline access)
  memoryAttachmentCache.set(storageKey, dataUrl);
  await writeToIdb(storageKey, dataUrl);

  // 2. Upload to Appwrite Storage Bucket when configured (with public/session read permissions)
  if (!isAppwriteBucketConfigured()) return;
  const file = dataUrlToFile(dataUrl, fileName);
  if (!file) return;

  const fileId = toAppwriteFileId(storageKey);
  const perms = [
    Permission.read(Role.any()),
    Permission.delete(Role.any()),
    Permission.read(Role.users()),
    Permission.delete(Role.users())
  ];

  const uploadOnce = async () => {
    try {
      await storage.createFile(APPWRITE_BUCKET_ID, fileId, file, perms);
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 409) {
        await storage.deleteFile(APPWRITE_BUCKET_ID, fileId).catch(() => {});
        try {
          await storage.createFile(APPWRITE_BUCKET_ID, fileId, file, perms);
        } catch {
          await storage.createFile(APPWRITE_BUCKET_ID, fileId, file);
        }
      } else if (err instanceof AppwriteException && err.code === 400) {
        const msg = String(err.message || '').toLowerCase();
        if (msg.includes('permission') || msg.includes('role')) {
          await storage.createFile(APPWRITE_BUCKET_ID, fileId, file);
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }
  };

  try {
    await ensureAppwriteSession();
    try {
      await uploadOnce();
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 401) {
        await ensureAppwriteSession(true);
        await uploadOnce();
      } else {
        throw err;
      }
    }
  } catch (err) {
    console.warn('Appwrite Storage upload fallback notice:', err);
  }
};

export const loadAttachmentDataUrl = async (
  storageKey?: string,
  inlineFallback?: string
): Promise<string | null> => {
  if (inlineFallback && inlineFallback.length > 0) {
    if (storageKey) memoryAttachmentCache.set(storageKey, inlineFallback);
    return inlineFallback;
  }

  if (!storageKey) return null;

  // 1. Memory cache
  const memHit = memoryAttachmentCache.get(storageKey);
  if (memHit) return memHit;

  // 2. IndexedDB
  const idbHit = await readFromIdb(storageKey);
  if (idbHit) {
    memoryAttachmentCache.set(storageKey, idbHit);
    return idbHit;
  }

  // 3. Appwrite Storage download (with X-Fallback-Cookies & same-origin proxy fallback)
  if (!isAppwriteBucketConfigured()) return null;
  const fileId = toAppwriteFileId(storageKey);
  try {
    await ensureAppwriteSession();
    const headers: Record<string, string> = {
      'X-Appwrite-Project': APPWRITE_PROJECT_ID
    };
    if (typeof window !== 'undefined' && window.localStorage) {
      const cookieFallback = window.localStorage.getItem('cookieFallback');
      if (cookieFallback) {
        headers['X-Fallback-Cookies'] = cookieFallback;
      }
    }

    const candidateUrls = [String(storage.getFileDownload(APPWRITE_BUCKET_ID, fileId))];
    if (typeof window !== 'undefined') {
      const proxyUrl = `${window.location.origin}/api/appwrite/v1/storage/buckets/${encodeURIComponent(
        APPWRITE_BUCKET_ID
      )}/files/${encodeURIComponent(fileId)}/download`;
      if (!candidateUrls.includes(proxyUrl)) candidateUrls.push(proxyUrl);
      const directUrl = `${APPWRITE_ENDPOINT}/storage/buckets/${encodeURIComponent(
        APPWRITE_BUCKET_ID
      )}/files/${encodeURIComponent(fileId)}/download`;
      if (!candidateUrls.includes(directUrl)) candidateUrls.push(directUrl);
    }

    for (const url of candidateUrls) {
      try {
        const resp = await fetch(url, { headers, credentials: 'include' });
        if (!resp.ok) continue;
        const blob = await resp.blob();
        const fullDataUrl = await blobToDataUrl(blob);
        if (fullDataUrl) {
          memoryAttachmentCache.set(storageKey, fullDataUrl);
          await writeToIdb(storageKey, fullDataUrl);
          return fullDataUrl;
        }
      } catch {
        // try next URL
      }
    }
  } catch (err) {
    console.warn('Appwrite attachment fetch notice:', err);
  }

  return null;
};

export const deleteAttachmentFile = async (storageKey?: string): Promise<void> => {
  if (!storageKey) return;
  memoryAttachmentCache.delete(storageKey);
  await removeFromIdb(storageKey);

  if (!isAppwriteBucketConfigured()) return;
  const fileId = toAppwriteFileId(storageKey);
  try {
    await ensureAppwriteSession();
    await storage.deleteFile(APPWRITE_BUCKET_ID, fileId);
  } catch {
    // ignore missing file or permission cleanup errors
  }
};
