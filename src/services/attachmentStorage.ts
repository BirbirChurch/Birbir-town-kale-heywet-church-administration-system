import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { firebaseStorage, FIREBASE_STORAGE_BUCKET } from './firebase';

const IDB_NAME = 'birbir_khc_attachments_db';
const IDB_STORE = 'files';
const IDB_VERSION = 1;

const memoryAttachmentCache = new Map<string, string>();

const toStorageFilePath = (storageKey: string): string => {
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
    .slice(0, 24);
  return `attachments/att_${hex1}${hex2}${safeTail ? `_${safeTail}` : ''}`;
};

const dataUrlToBlob = (dataUrl: string): Blob | null => {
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
      bytes = new TextEncoder().encode(decodeURIComponent(rawData));
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Blob([copy.buffer], { type: mimeType });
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

  memoryAttachmentCache.set(storageKey, dataUrl);
  await writeToIdb(storageKey, dataUrl);

  if (!FIREBASE_STORAGE_BUCKET) return;
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return;

  try {
    const fileRef = ref(firebaseStorage, toStorageFilePath(storageKey));
    const cleanName = (fileName || 'attachment').replace(/[^\w.\-\u1200-\u137F]+/g, '_');
    await uploadBytes(fileRef, blob, {
      contentType: blob.type || 'application/octet-stream',
      customMetadata: { originalName: cleanName }
    });
  } catch (err) {
    console.warn('Firebase Storage upload fallback notice:', err);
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

  const memHit = memoryAttachmentCache.get(storageKey);
  if (memHit) return memHit;

  const idbHit = await readFromIdb(storageKey);
  if (idbHit) {
    memoryAttachmentCache.set(storageKey, idbHit);
    return idbHit;
  }

  if (!FIREBASE_STORAGE_BUCKET) return null;
  try {
    const fileRef = ref(firebaseStorage, toStorageFilePath(storageKey));
    const downloadUrl = await getDownloadURL(fileRef);
    const resp = await fetch(downloadUrl);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const fullDataUrl = await blobToDataUrl(blob);
    if (fullDataUrl) {
      memoryAttachmentCache.set(storageKey, fullDataUrl);
      await writeToIdb(storageKey, fullDataUrl);
      return fullDataUrl;
    }
  } catch (err) {
    console.warn('Firebase Storage fetch notice:', err);
  }

  return null;
};

export const deleteAttachmentFile = async (storageKey?: string): Promise<void> => {
  if (!storageKey) return;
  memoryAttachmentCache.delete(storageKey);
  await removeFromIdb(storageKey);

  if (!FIREBASE_STORAGE_BUCKET) return;
  try {
    const fileRef = ref(firebaseStorage, toStorageFilePath(storageKey));
    await deleteObject(fileRef);
  } catch {
    // ignore missing file or permission cleanup errors
  }
};
