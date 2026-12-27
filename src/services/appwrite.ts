import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  type Unsubscribe
} from 'firebase/firestore';
import {
  db,
  FIREBASE_CONFIG,
  FIREBASE_PROJECT_ID,
  FIREBASE_STORAGE_BUCKET,
  OperationType,
  handleFirestoreError
} from './firebase';
import { AppData } from '../types';
import { INITIAL_APP_DATA, DEFAULT_CHAPELS, DEFAULT_CHAPEL_PINS } from '../constants/initialData';
import { DEFAULT_ORG_UNIT_PINS } from '../constants/churchStructure';
import { sanitizeAndDeduplicateAppData } from '../utils/idGenerator';
import { normalizeAmharicSearchText, mapToOfficialChapelStrict } from '../utils/amharicSearchAndChapel';

// ============================================================================
// FIREBASE FIRESTORE CONFIGURATION (Compatibility exports kept for app modules)
// ============================================================================
const APP_DATA_COLLECTION = 'app_data';
const APP_DATA_CHUNKS_COLLECTION = 'app_data_chunks';
const DB_KEY = 'kaleheywet_data';
const MAX_DIRECT_DOC_BYTES = 700_000;
const CHUNK_SLICE_CHARS = 580_000;

export interface AppwriteRuntimeConfigInput {
  endpoint?: string;
  projectId?: string;
  databaseId?: string;
  collectionId?: string;
  bucketId?: string;
}

export const hasCustomAppwriteRuntimeConfig = (): boolean => false;

export const isAppwriteDatabaseConfigured = (): boolean => Boolean(FIREBASE_PROJECT_ID);
export const isAppwriteBucketConfigured = (): boolean => Boolean(FIREBASE_STORAGE_BUCKET);

export const getMissingAppwriteConfigMessage = (): string => '';

export interface AppwriteProjectProfile {
  id: string;
  endpoint: string;
  databaseId: string;
  collectionId: string;
  bucketId: string;
  label: string;
  configured: boolean;
  bucketConfigured: boolean;
}

export const getActiveProjectProfile = (): AppwriteProjectProfile => ({
  id: FIREBASE_PROJECT_ID,
  endpoint: FIREBASE_CONFIG.authDomain || 'firebaseapp.com',
  databaseId: '(default)',
  collectionId: APP_DATA_COLLECTION,
  bucketId: FIREBASE_STORAGE_BUCKET,
  label: `${FIREBASE_PROJECT_ID} (Firebase Cloud Firestore)`,
  configured: true,
  bucketConfigured: Boolean(FIREBASE_STORAGE_BUCKET)
});

// ============================================================================
// LOCAL STORAGE & INDEXEDDB OFFLINE SNAPSHOT LAYER
// ============================================================================
const LOCAL_STORAGE_KEY = 'birbir_khc_local_data';
const BACKUP_STORAGE_KEY = 'birbir_khc_safety_backup';
const LOCAL_MUTATION_TS_KEY = 'birbir_khc_local_mutation_ts';
const CLOUD_SYNCED_TS_KEY = 'birbir_khc_cloud_synced_ts';
const APP_SNAPSHOT_IDB_NAME = 'birbir_khc_app_snapshot_db';
const APP_SNAPSHOT_IDB_STORE = 'snapshots';
const APP_SNAPSHOT_IDB_KEY = 'primary_app_data';

let _inMemoryLocalMutationTs = 0;
let _inMemoryCloudSyncedTs = 0;

export const getLocalMutationTs = (): number => {
  if (_inMemoryLocalMutationTs > 0) return _inMemoryLocalMutationTs;
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.localStorage.getItem(LOCAL_MUTATION_TS_KEY) || 0);
    if (Number.isFinite(raw) && raw > 0) {
      _inMemoryLocalMutationTs = raw;
      return raw;
    }
  } catch {
    // ignore storage failure
  }
  return 0;
};

export const getCloudSyncedTs = (): number => {
  if (_inMemoryCloudSyncedTs > 0) return _inMemoryCloudSyncedTs;
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.localStorage.getItem(CLOUD_SYNCED_TS_KEY) || 0);
    if (Number.isFinite(raw) && raw > 0) {
      _inMemoryCloudSyncedTs = raw;
      return raw;
    }
  } catch {
    // ignore storage failure
  }
  return 0;
};

export const markLocalDataDirty = (ts = Date.now()): number => {
  const nextTs = Math.max(ts, _inMemoryLocalMutationTs + 1);
  _inMemoryLocalMutationTs = nextTs;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_MUTATION_TS_KEY, String(nextTs));
    } catch {
      // ignore storage failure
    }
  }
  return nextTs;
};

const markCloudSynced = (ts: number): void => {
  if (!Number.isFinite(ts) || ts <= 0) return;
  _inMemoryCloudSyncedTs = Math.max(_inMemoryCloudSyncedTs, ts);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CLOUD_SYNCED_TS_KEY, String(_inMemoryCloudSyncedTs));
    } catch {
      // ignore storage failure
    }
  }
};

export const hasUnsyncedLocalChanges = (): boolean => {
  const localTs = getLocalMutationTs();
  const cloudTs = getCloudSyncedTs();
  return localTs > 0 && localTs > cloudTs;
};

let _persistenceRequested = false;
const requestBrowserStoragePersistence = () => {
  if (_persistenceRequested || typeof navigator === 'undefined') return;
  _persistenceRequested = true;
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    void navigator.storage.persist().catch(() => {});
  }
};

const openAppSnapshotDb = (): Promise<IDBDatabase | null> => {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  requestBrowserStoragePersistence();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(APP_SNAPSHOT_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const idb = req.result;
        if (!idb.objectStoreNames.contains(APP_SNAPSHOT_IDB_STORE)) {
          idb.createObjectStore(APP_SNAPSHOT_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const writeAppSnapshotToIdb = async (data: AppData, savedAt: number): Promise<void> => {
  const idb = await openAppSnapshotDb();
  if (!idb) return;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(APP_SNAPSHOT_IDB_STORE, 'readwrite');
      const store = tx.objectStore(APP_SNAPSHOT_IDB_STORE);
      store.put({ data, savedAt }, APP_SNAPSHOT_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};

const readAppSnapshotFromIdb = async (): Promise<{ data: AppData; savedAt: number } | null> => {
  const idb = await openAppSnapshotDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(APP_SNAPSHOT_IDB_STORE, 'readonly');
      const store = tx.objectStore(APP_SNAPSHOT_IDB_STORE);
      const req = store.get(APP_SNAPSHOT_IDB_KEY);
      req.onsuccess = () => {
        const res = req.result;
        if (res && typeof res === 'object' && res.data && typeof res.data === 'object') {
          resolve({
            data: res.data as AppData,
            savedAt: Number(res.savedAt || 0)
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const buildCompactLocalStorageFallback = (data: AppData): any => {
  const seen = new WeakSet<object>();
  const stripInlineMedia = (val: unknown): unknown => {
    if (!val || typeof val !== 'object') return val;
    if (seen.has(val as object)) return val;
    seen.add(val as object);
    if (Array.isArray(val)) return val.map(stripInlineMedia);
    const out: Record<string, unknown> = {};
    const src = val as Record<string, unknown>;
    const hasStorageKey = Boolean(
      src.photoStorageKey || src.storageKey || src.attachmentStorageKey || src.attachmentKey
    );
    for (const [k, v] of Object.entries(src)) {
      if (
        hasStorageKey &&
        (k === 'photoDataUrl' ||
          k === 'dataUrl' ||
          k === 'attachmentDataUrl' ||
          k === 'spousePhotoDataUrl') &&
        typeof v === 'string' &&
        v.length > 4096
      ) {
        continue;
      }
      out[k] = stripInlineMedia(v);
    }
    return out;
  };
  const stripped = stripInlineMedia(data) as Record<string, unknown>;
  stripped._hasCompactLocalFallback = true;
  return stripped;
};

export const countStudentsInData = (data: any): number => {
  if (!data?.students || typeof data.students !== 'object') return 0;
  return Object.values(data.students).reduce(
    (acc: number, classObj: any) =>
      acc +
      (typeof classObj === 'object'
        ? Object.values(classObj).reduce(
            (cAcc: number, arr: any) => cAcc + (Array.isArray(arr) ? arr.length : 0),
            0
          )
        : 0),
    0
  );
};

let _cachedLocalData: AppData | null = null;

export const loadStoredLocalData = (): AppData => {
  if (_cachedLocalData) return _cachedLocalData;
  try {
    let source: any = null;

    try {
      const primaryItem = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (primaryItem) {
        const parsed = JSON.parse(primaryItem);
        if (parsed && typeof parsed === 'object') {
          source = parsed;
        }
      }
    } catch {}

    if (!source) {
      const candidates: any[] = [];
      const legacyKeys = [
        BACKUP_STORAGE_KEY,
        'kaleheywet_data',
        'birbir_town_khc_data',
        'sunday_school_data',
        'church_data',
        'students_data'
      ];

      legacyKeys.forEach((k) => {
        try {
          const item = localStorage.getItem(k);
          if (item) {
            const parsed = JSON.parse(item);
            if (parsed && typeof parsed === 'object') candidates.push(parsed);
          }
        } catch {}
      });

      let bestSource: any = null;
      let maxStudents = -1;
      candidates.forEach((cand) => {
        const studentCount = countStudentsInData(cand);
        if (studentCount > maxStudents) {
          maxStudents = studentCount;
          bestSource = cand;
        }
      });

      source = bestSource || candidates[0] || {};
    }

    const rawData: AppData = {
      ...INITIAL_APP_DATA,
      ...source,
      pins: {
        admin: source.pins?.admin || INITIAL_APP_DATA.pins.admin,
        leader: source.pins?.leader || INITIAL_APP_DATA.pins.leader,
        childrenCoordinator:
          source.pins?.childrenCoordinator || INITIAL_APP_DATA.pins.childrenCoordinator,
        youthCoordinator:
          source.pins?.youthCoordinator || INITIAL_APP_DATA.pins.youthCoordinator,
        chapels: { ...DEFAULT_CHAPEL_PINS, ...(source.pins?.chapels || {}) },
        units: { ...DEFAULT_ORG_UNIT_PINS, ...(source.pins?.units || {}) }
      },
      teachers: source.teachers && source.teachers.length > 0 ? source.teachers : INITIAL_APP_DATA.teachers,
      plans: source.plans && source.plans.length > 0 ? source.plans : INITIAL_APP_DATA.plans,
      choirGroups:
        source.choirGroups && source.choirGroups.length > 0 ? source.choirGroups : INITIAL_APP_DATA.choirGroups,
      spiritualGroups:
        source.spiritualGroups && source.spiritualGroups.length > 0
          ? source.spiritualGroups
          : INITIAL_APP_DATA.spiritualGroups,
      subjects: source.subjects && source.subjects.length > 0 ? source.subjects : INITIAL_APP_DATA.subjects,
      classSubjects: source.classSubjects || {},
      students: source.students || {},
      attendance: source.attendance || [],
      choirMembers: source.choirMembers || [],
      spiritualMembers: source.spiritualMembers || [],
      chapels: DEFAULT_CHAPELS,
      churchChildren:
        source.churchChildren && source.churchChildren.length > 0
          ? source.churchChildren
          : INITIAL_APP_DATA.churchChildren || [],
      churchMembers: Array.isArray(source.churchMembers) ? source.churchMembers : [],
      departmentData: source.departmentData && typeof source.departmentData === 'object' ? source.departmentData : {},
      submissions: Array.isArray(source.submissions) ? source.submissions : [],
      planDispatches: Array.isArray(source.planDispatches) ? source.planDispatches : [],
      officialLetters: Array.isArray(source.officialLetters) ? source.officialLetters : [],
      pageCorrespondenceLogs:
        source.pageCorrespondenceLogs && typeof source.pageCorrespondenceLogs === 'object'
          ? source.pageCorrespondenceLogs
          : {},
      pageSignatures:
        source.pageSignatures && typeof source.pageSignatures === 'object'
          ? source.pageSignatures
          : {},
      signatureActorControls:
        source.signatureActorControls && typeof source.signatureActorControls === 'object'
          ? source.signatureActorControls
          : {},
      failedLoginAttempts: Array.isArray(source.failedLoginAttempts) ? source.failedLoginAttempts : [],
      blockedBrowsers: Array.isArray(source.blockedBrowsers) ? source.blockedBrowsers : [],
      pageSettings:
        source.pageSettings && typeof source.pageSettings === 'object' ? source.pageSettings : {},
      announcements: Array.isArray(source.announcements) ? source.announcements : [],
      notificationSubscribers: Array.isArray(source.notificationSubscribers)
        ? source.notificationSubscribers
        : [],
      telegramSettings:
        source.telegramSettings && typeof source.telegramSettings === 'object'
          ? source.telegramSettings
          : INITIAL_APP_DATA.telegramSettings
    };

    const sanitized = sanitizeAndDeduplicateAppData(rawData);
    _cachedLocalData = sanitized;
    return sanitized;
  } catch (e) {
    console.error('Error reading localStorage data', e);
  }
  return INITIAL_APP_DATA;
};

const _serializedAppDataCache = new WeakMap<
  AppData,
  { json: string; fingerprint: string; savedLocal: boolean }
>();
let lastSavedLocalDataRef: AppData | null = null;
let lastSyncedDataRef: AppData | null = null;

const LOCAL_STORAGE_MAX_FULL_CHARS = 3_500_000;

const fastSampleFingerprint = (str: string): string => {
  const len = str.length;
  let h1 = 0x811c9dc5 ^ len;
  let h2 = 0x9e3779b9 ^ len;
  if (len <= 120_000) {
    for (let i = 0; i < len; i++) {
      const ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  } else {
    // O(1) sampled fingerprint for multi-megabyte payloads so the main thread never stalls
    const edge = 1024;
    for (let i = 0; i < edge; i++) {
      const c1 = str.charCodeAt(i);
      const c2 = str.charCodeAt(len - 1 - i);
      h1 = Math.imul(h1 ^ c1, 0x01000193);
      h2 = Math.imul(h2 ^ c2, 0x85ebca6b);
    }
    const samples = 2048;
    const step = Math.max(1, Math.floor((len - edge * 2) / samples));
    for (let i = edge; i < len - edge; i += step) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 0x01000193);
      h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
    }
  }
  return `${len}:${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
};

const getOrSerializeAppData = (
  data: AppData
): { json: string; fingerprint: string; savedLocal: boolean } => {
  const cached = _serializedAppDataCache.get(data);
  if (cached) return cached;
  const json = JSON.stringify(data);
  const entry = {
    json,
    fingerprint: fastSampleFingerprint(json),
    savedLocal: false
  };
  _serializedAppDataCache.set(data, entry);
  return entry;
};

export const saveToLocalStorage = (
  data: AppData,
  options?: { skipSanitize?: boolean; fromRemote?: boolean; remoteTimestamp?: number; skipDirtyMark?: boolean }
) => {
  try {
    const sanitized = options?.skipSanitize ? data : sanitizeAndDeduplicateAppData(data);
    _cachedLocalData = sanitized;
    const savedAt = options?.fromRemote
      ? Number(options.remoteTimestamp || Date.now())
      : options?.skipDirtyMark
      ? getLocalMutationTs() || Date.now()
      : markLocalDataDirty();

    const cacheEntry = getOrSerializeAppData(sanitized);
    if (lastSavedLocalDataRef === sanitized && cacheEntry.savedLocal && !options?.fromRemote) {
      return;
    }

    void writeAppSnapshotToIdb(sanitized, savedAt);

    const jsonStr = cacheEntry.json;
    if (jsonStr.length > LOCAL_STORAGE_MAX_FULL_CHARS) {
      try {
        const compactFallback = JSON.stringify(buildCompactLocalStorageFallback(sanitized));
        localStorage.setItem(LOCAL_STORAGE_KEY, compactFallback);
      } catch {
        // Full snapshot is safely stored in IndexedDB
      }
      cacheEntry.savedLocal = true;
      lastSavedLocalDataRef = sanitized;
      return;
    }

    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, jsonStr);
    } catch {
      const legacyKeys = [
        'birbir_khc_safety_backup',
        'kaleheywet_data',
        'birbir_town_khc_data',
        'sunday_school_data'
      ];
      legacyKeys.forEach((k) => localStorage.removeItem(k));
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, jsonStr);
      } catch {
        try {
          const compactFallback = JSON.stringify(buildCompactLocalStorageFallback(sanitized));
          localStorage.setItem(LOCAL_STORAGE_KEY, compactFallback);
        } catch (retryErr) {
          console.warn('LocalStorage quota limit reached; full snapshot safely stored in IndexedDB:', retryErr);
        }
      }
    }
    cacheEntry.savedLocal = true;
    lastSavedLocalDataRef = sanitized;
  } catch (e) {
    console.error('Error saving to localStorage', e);
  }
};

// ============================================================================
// DIAGNOSTICS & ERROR CLASSIFICATION
// ============================================================================
export interface SyncDiagnosticInfo {
  status: 'connected' | 'saving' | 'offline' | 'permission_denied' | 'not_configured' | 'error';
  projectId: string;
  projectLabel: string;
  lastSyncTime?: string;
  errorMessage?: string;
  totalStudentsLocal?: number;
}

export let currentDiagnostic: SyncDiagnosticInfo = {
  status: 'offline',
  projectId: FIREBASE_PROJECT_ID,
  projectLabel: `${FIREBASE_PROJECT_ID} (Firebase Firestore)`,
  totalStudentsLocal: 0
};

export const CLIENT_SESSION_ID = `client_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

const classifyFirestoreError = (
  err: unknown
): { diagStatus: SyncDiagnosticInfo['status']; message: string } => {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Network error');
  const lower = rawMsg.toLowerCase();

  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return {
      diagStatus: 'permission_denied',
      message:
        `የFirebase Firestore ፍቃድ አልተከፈተም (Permission Denied)። እባክዎ በFirebase Console -> ${FIREBASE_PROJECT_ID} -> Firestore Database -> Rules ውስጥ የapp_data እና app_data_chunks ፍቃድ ይክፈቱ።`
    };
  }
  if (lower.includes('not-found') || lower.includes('database (default) does not exist')) {
    return {
      diagStatus: 'not_configured',
      message:
        `በFirebase Project (${FIREBASE_PROJECT_ID}) ውስጥ Firestore Database ገና አልተፈጠረም። በFirebase Console -> Build -> Firestore Database -> Create database ይጫኑ።`
    };
  }
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return {
      diagStatus: 'error',
      message:
        'የFirebase Firestore የዕለት ኮታ (Quota exceeded) ተሞልቷል። ነገ ጠዋት ይታደሳል ወይም በFirebase Console እቅድዎን ያሻሽሉ።'
    };
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return {
      diagStatus: 'offline',
      message: 'ኢንተርኔት ወይም Firebase ግንኙነት አልተገኘም፤ መረጃው በLocal Storage እና IndexedDB ተቀምጧል።'
    };
  }
  return { diagStatus: 'offline', message: rawMsg.slice(0, 220) };
};

// ============================================================================
// GZIP + CHUNKING HELPERS (keeps every Firestore document strictly < 1 MiB)
// ============================================================================
const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

const getUtf8ByteLength = (str: string): number => {
  if (utf8Encoder) return utf8Encoder.encode(str).length;
  return str.length * 3;
};

const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

const base64ToUint8Array = (b64: string): Uint8Array => {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const gzipTextToUint8Array = async (
  text: string
): Promise<{ bytes: Uint8Array; compressed: 'gzip' | 'none' }> => {
  const rawBytes = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'undefined') {
    return { bytes: rawBytes, compressed: 'none' };
  }
  try {
    const compressPromise = (async () => {
      const cs = new CompressionStream('gzip');
      if (typeof Blob !== 'undefined' && typeof Blob.prototype.stream === 'function') {
        const copy = new Uint8Array(rawBytes.byteLength);
        copy.set(rawBytes);
        const outBuf = await new Response(new Blob([copy]).stream().pipeThrough(cs)).arrayBuffer();
        return new Uint8Array(outBuf);
      }
      const outPromise = new Response(cs.readable).arrayBuffer();
      const writer = cs.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      return new Uint8Array(await outPromise);
    })();

    const gzBytes = await Promise.race([
      compressPromise,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('gzip_timeout')), 5_000))
    ]);
    return { bytes: gzBytes, compressed: 'gzip' };
  } catch {
    return { bytes: rawBytes, compressed: 'none' };
  }
};

const gunzipUint8ArrayToText = async (bytes: Uint8Array, compressed?: string): Promise<string> => {
  if (compressed === 'gzip' && typeof DecompressionStream !== 'undefined') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const ds = new DecompressionStream('gzip');
    if (typeof Blob !== 'undefined' && typeof Blob.prototype.stream === 'function') {
      return await new Response(new Blob([copy]).stream().pipeThrough(ds)).text();
    }
    const textPromise = new Response(ds.readable).text();
    const writer = ds.writable.getWriter();
    await writer.write(copy);
    await writer.close();
    return await textPromise;
  }
  return new TextDecoder().decode(bytes);
};

const fastHashString = (str: string): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${str.length}:${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
};

const splitStringByChars = (str: string, maxChars: number): string[] => {
  if (!str) return [''];
  const slices: string[] = [];
  for (let i = 0; i < str.length; i += maxChars) {
    slices.push(str.slice(i, i + maxChars));
  }
  return slices;
};

const lastSyncedSliceHashes = new Map<string, string>();
let lastSyncedSliceCount = 0;

// ============================================================================
// FIRESTORE READ / WRITE
// ============================================================================
const writeAppDataToFirestore = async (payload: any): Promise<void> => {
  const clientId = String(payload?._syncMeta?.clientId || CLIENT_SESSION_ID);
  const syncTs = Number(payload?._syncMeta?.timestamp || Date.now());
  const fullSerialized = JSON.stringify(payload);
  const totalBytes = getUtf8ByteLength(fullSerialized);
  const mainDocRef = doc(db, APP_DATA_COLLECTION, DB_KEY);

  if (totalBytes <= MAX_DIRECT_DOC_BYTES) {
    try {
      await setDoc(mainDocRef, {
        mode: 'direct',
        payload: fullSerialized,
        totalBytes,
        chunkCount: 0,
        clientId,
        syncTs,
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${APP_DATA_COLLECTION}/${DB_KEY}`);
    }
    return;
  }

  // Compress & split across app_data_chunks so every document stays safely below 1 MiB
  const { bytes: gzBytes, compressed } = await gzipTextToUint8Array(fullSerialized);
  const encodedStr = compressed === 'gzip' ? uint8ArrayToBase64(gzBytes) : fullSerialized;
  const slices = splitStringByChars(encodedStr, CHUNK_SLICE_CHARS);
  const forceAll = slices.length !== lastSyncedSliceCount;
  const dirtyIndices: number[] = [];
  const nextHashes = new Map<string, string>();

  slices.forEach((slice, idx) => {
    const chunkId = `${DB_KEY}_g_${idx}`;
    const h = fastHashString(slice);
    nextHashes.set(chunkId, h);
    if (forceAll || lastSyncedSliceHashes.get(chunkId) !== h) {
      dirtyIndices.push(idx);
    }
  });

  const BATCH_SIZE = 5;
  for (let i = 0; i < dirtyIndices.length; i += BATCH_SIZE) {
    const batch = dirtyIndices.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (idx) => {
        const chunkId = `${DB_KEY}_g_${idx}`;
        const chunkPath = `${APP_DATA_CHUNKS_COLLECTION}/${chunkId}`;
        try {
          await setDoc(doc(db, APP_DATA_CHUNKS_COLLECTION, chunkId), {
            index: idx,
            data: slices[idx],
            compressed,
            clientId,
            syncTs
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, chunkPath);
        }
      })
    );
  }

  try {
    await setDoc(mainDocRef, {
      mode: compressed === 'gzip' ? 'gzip_chunks' : 'raw_chunks',
      compressed,
      chunkCount: slices.length,
      totalBytes,
      clientId,
      syncTs,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${APP_DATA_COLLECTION}/${DB_KEY}`);
  }

  lastSyncedSliceCount = slices.length;
  lastSyncedSliceHashes.clear();
  nextHashes.forEach((v, k) => lastSyncedSliceHashes.set(k, v));
};

const readAppDataFromManifest = async (docData: Record<string, any> | undefined): Promise<any | null> => {
  if (!docData || typeof docData !== 'object') return null;

  if (docData.mode === 'direct' || (typeof docData.payload === 'string' && !docData.chunkCount)) {
    if (typeof docData.payload === 'string' && docData.payload.trim()) {
      try {
        const parsed = JSON.parse(docData.payload);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  const chunkCount = Number(docData.chunkCount || 0);
  if (
    (docData.mode === 'gzip_chunks' || docData.mode === 'raw_chunks') &&
    chunkCount > 0 &&
    chunkCount <= 200
  ) {
    const partStrings: string[] = new Array(chunkCount).fill('');
    const BATCH_SIZE = 10;
    for (let i = 0; i < chunkCount; i += BATCH_SIZE) {
      const len = Math.min(BATCH_SIZE, chunkCount - i);
      const snaps = await Promise.all(
        Array.from({ length: len }, async (_, offset) => {
          const chunkId = `${DB_KEY}_g_${i + offset}`;
          try {
            return await getDoc(doc(db, APP_DATA_CHUNKS_COLLECTION, chunkId));
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `${APP_DATA_CHUNKS_COLLECTION}/${chunkId}`);
          }
        })
      );
      snaps.forEach((snap, offset) => {
        if (snap.exists()) {
          const d = snap.data();
          if (typeof d?.data === 'string') {
            partStrings[i + offset] = d.data;
          }
        }
      });
    }

    const joined = partStrings.join('');
    if (!joined) return null;

    try {
      const jsonText =
        docData.mode === 'gzip_chunks'
          ? await gunzipUint8ArrayToText(base64ToUint8Array(joined), 'gzip')
          : joined;
      const parsed = JSON.parse(jsonText);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    } catch {
      return null;
    }
  }

  return null;
};

// ============================================================================
// REALTIME SUBSCRIPTION & SYNC
// ============================================================================
let activeSubscriptionHooks: {
  onData: (data: AppData) => void;
  onStatusChange: (status: 'connected' | 'saving' | 'offline' | 'error', diag?: SyncDiagnosticInfo) => void;
} | null = null;
let activeSubscriptionCleanup: (() => void) | null = null;
let activeSyncPromise: Promise<boolean> | null = null;
let queuedSyncData: AppData | null = null;
let lastCompletedSyncFingerprint = '';
let permissionDeniedPaused = false;
let initialRemoteHydrationCompleted = false;

interface SnapshotScale {
  members: number;
  children: number;
  evangPayments: number;
  evangPartners: number;
}

const getSnapshotScale = (data: any): SnapshotScale => ({
  members: Array.isArray(data?.churchMembers) ? data.churchMembers.length : 0,
  children: Array.isArray(data?.churchChildren) ? data.churchChildren.length : 0,
  evangPayments: Array.isArray(data?.departmentData?.evangelism?.evangelismPaymentRecords)
    ? data.departmentData.evangelism.evangelismPaymentRecords.length
    : 0,
  evangPartners: Array.isArray(data?.departmentData?.evangelism?.chapelEvangelismPartnerRecords)
    ? data.departmentData.evangelism.chapelEvangelismPartnerRecords.length
    : 0
});

const isSevereDataDrop = (candidate: SnapshotScale, baseline: SnapshotScale): boolean => {
  if (baseline.members >= 200 && candidate.members < Math.floor(baseline.members * 0.5)) {
    return true;
  }
  if (baseline.children >= 200 && candidate.children < Math.floor(baseline.children * 0.5)) {
    return true;
  }
  return false;
};

let lastKnownCloudScale: SnapshotScale = {
  members: 0,
  children: 0,
  evangPayments: 0,
  evangPartners: 0
};

const updateLastKnownCloudScale = (scale: SnapshotScale) => {
  lastKnownCloudScale = {
    members: Math.max(lastKnownCloudScale.members, scale.members),
    children: Math.max(lastKnownCloudScale.children, scale.children),
    evangPayments: Math.max(lastKnownCloudScale.evangPayments, scale.evangPayments),
    evangPartners: Math.max(lastKnownCloudScale.evangPartners, scale.evangPartners)
  };
};

const startFirestoreSubscription = (
  onData: (data: AppData) => void,
  onStatusChange: (status: 'connected' | 'saving' | 'offline' | 'error', diag?: SyncDiagnosticInfo) => void
): (() => void) => {
  let currentLocalSnapshot: AppData = loadStoredLocalData();
  const initialLocal = currentLocalSnapshot;
  onData(initialLocal);

  const profile = getActiveProjectProfile();
  let disposed = false;
  let unsubscribeSnapshot: Unsubscribe | null = null;
  let lastSeenStamp = '';
  let initialLoadHandled = false;

  const shouldProtectLocalOverRemote = (
    remoteVal: any,
    localVal: AppData,
    manifestSyncTs?: number
  ): boolean => {
    const remoteScale = getSnapshotScale(remoteVal);
    const localScale = getSnapshotScale(localVal);
    // Never let a smaller/empty default seed overwrite a populated cloud database
    if (isSevereDataDrop(localScale, remoteScale)) {
      return false;
    }
    if (hasUnsyncedLocalChanges()) return true;
    const remoteTs = Math.max(
      Number(remoteVal?._syncMeta?.timestamp || 0),
      Number(manifestSyncTs || 0)
    );
    const localMutationTs = getLocalMutationTs();
    if (localMutationTs > 0 && remoteTs > 0 && localMutationTs > remoteTs + 1500) {
      return true;
    }
    return false;
  };

  const markConnectedStatus = (localRef?: AppData) => {
    currentDiagnostic = {
      status: 'connected',
      projectId: profile.id,
      projectLabel: profile.label,
      lastSyncTime: new Date().toLocaleTimeString('am-ET'),
      totalStudentsLocal: countStudentsInData(localRef || loadStoredLocalData()),
      errorMessage: undefined
    };
    onStatusChange('connected', currentDiagnostic);
  };

  const handleRemoteData = (val: any, manifestSyncTs?: number) => {
    if (!val || typeof val !== 'object' || disposed) return;

    if (val._syncMeta && val._syncMeta.clientId === CLIENT_SESSION_ID) {
      markConnectedStatus();
      return;
    }

    const currentLocal = loadStoredLocalData();
    const remoteScale = getSnapshotScale(val);
    const localScale = getSnapshotScale(currentLocal);
    const remoteLooksWiped = isSevereDataDrop(remoteScale, localScale);

    if (!remoteLooksWiped) {
      updateLastKnownCloudScale(remoteScale);
    }

    if (shouldProtectLocalOverRemote(val, currentLocal, manifestSyncTs)) {
      markConnectedStatus(currentLocal);
      void syncAppDataToAppwrite(currentLocal);
      return;
    }

    const mergedStudents: AppData['students'] = {};
    const localStudents = currentLocal.students || {};
    const remoteStudents = val.students && typeof val.students === 'object' ? val.students : {};
    const allYears = Array.from(new Set([...Object.keys(localStudents), ...Object.keys(remoteStudents)]));

    allYears.forEach((yr) => {
      const localClassMap = localStudents[yr] || {};
      const remoteClassMap = remoteStudents[yr] || {};
      const allClasses = Array.from(new Set([...Object.keys(localClassMap), ...Object.keys(remoteClassMap)]));
      mergedStudents[yr] = {};
      allClasses.forEach((cls) => {
        const remoteList = Array.isArray(remoteClassMap[cls]) ? remoteClassMap[cls] : [];
        const localList = Array.isArray(localClassMap[cls]) ? localClassMap[cls] : [];
        mergedStudents[yr][cls] = remoteList.length > 0 ? remoteList : localList;
      });
    });

    const mergedDepartmentData: NonNullable<AppData['departmentData']> = {
      ...(currentLocal.departmentData || {}),
      ...(val.departmentData && typeof val.departmentData === 'object' ? val.departmentData : {})
    };

    if (remoteLooksWiped && currentLocal.departmentData?.evangelism) {
      const localEv = currentLocal.departmentData.evangelism;
      const mergedEv = mergedDepartmentData.evangelism || localEv;
      mergedDepartmentData.evangelism = {
        ...mergedEv,
        evangelismPaymentRecords:
          Array.isArray(mergedEv.evangelismPaymentRecords) && mergedEv.evangelismPaymentRecords.length > 0
            ? mergedEv.evangelismPaymentRecords
            : localEv.evangelismPaymentRecords,
        chapelEvangelismPartnerRecords:
          Array.isArray(mergedEv.chapelEvangelismPartnerRecords) && mergedEv.chapelEvangelismPartnerRecords.length > 0
            ? mergedEv.chapelEvangelismPartnerRecords
            : localEv.chapelEvangelismPartnerRecords,
        evangelismOverdueAlerts:
          Array.isArray(mergedEv.evangelismOverdueAlerts) && mergedEv.evangelismOverdueAlerts.length > 0
            ? mergedEv.evangelismOverdueAlerts
            : localEv.evangelismOverdueAlerts
      };
    }

    const mergedData: AppData = {
      ...INITIAL_APP_DATA,
      ...currentLocal,
      ...val,
      pins: {
        admin: val.pins?.admin || currentLocal.pins?.admin || INITIAL_APP_DATA.pins.admin,
        leader: val.pins?.leader || currentLocal.pins?.leader || INITIAL_APP_DATA.pins.leader,
        childrenCoordinator:
          val.pins?.childrenCoordinator ||
          currentLocal.pins?.childrenCoordinator ||
          INITIAL_APP_DATA.pins.childrenCoordinator,
        youthCoordinator:
          val.pins?.youthCoordinator ||
          currentLocal.pins?.youthCoordinator ||
          INITIAL_APP_DATA.pins.youthCoordinator,
        chapels: {
          ...DEFAULT_CHAPEL_PINS,
          ...(currentLocal.pins?.chapels || {}),
          ...(val.pins?.chapels || {})
        },
        units: {
          ...DEFAULT_ORG_UNIT_PINS,
          ...(currentLocal.pins?.units || {}),
          ...(val.pins?.units || {})
        }
      },
      teachers: val.teachers && val.teachers.length > 0 ? val.teachers : currentLocal.teachers,
      subjects: val.subjects && val.subjects.length > 0 ? val.subjects : currentLocal.subjects,
      classSubjects: val.classSubjects || currentLocal.classSubjects || {},
      choirGroups: val.choirGroups && val.choirGroups.length > 0 ? val.choirGroups : currentLocal.choirGroups,
      spiritualGroups:
        val.spiritualGroups && val.spiritualGroups.length > 0
          ? val.spiritualGroups
          : currentLocal.spiritualGroups,
      plans: val.plans && val.plans.length > 0 ? val.plans : currentLocal.plans,
      students: Object.keys(mergedStudents).length > 0 ? mergedStudents : currentLocal.students || {},
      attendance: val.attendance && val.attendance.length > 0 ? val.attendance : currentLocal.attendance,
      choirMembers: val.choirMembers && val.choirMembers.length > 0 ? val.choirMembers : currentLocal.choirMembers,
      chapels: DEFAULT_CHAPELS,
      churchChildren:
        !remoteLooksWiped && val.churchChildren && val.churchChildren.length > 0
          ? val.churchChildren
          : currentLocal.churchChildren || [],
      churchMembers:
        !remoteLooksWiped && val.churchMembers && val.churchMembers.length > 0
          ? val.churchMembers
          : currentLocal.churchMembers || [],
      departmentData: mergedDepartmentData,
      submissions:
        Array.isArray(val.submissions) && val.submissions.length > 0
          ? val.submissions
          : currentLocal.submissions || [],
      planDispatches:
        Array.isArray(val.planDispatches) && val.planDispatches.length > 0
          ? val.planDispatches
          : currentLocal.planDispatches || [],
      officialLetters:
        Array.isArray(val.officialLetters) && val.officialLetters.length > 0
          ? val.officialLetters
          : currentLocal.officialLetters || [],
      pageCorrespondenceLogs:
        val.pageCorrespondenceLogs && typeof val.pageCorrespondenceLogs === 'object'
          ? { ...(currentLocal.pageCorrespondenceLogs || {}), ...val.pageCorrespondenceLogs }
          : currentLocal.pageCorrespondenceLogs || {},
      pageSignatures:
        val.pageSignatures && typeof val.pageSignatures === 'object'
          ? { ...(currentLocal.pageSignatures || {}), ...val.pageSignatures }
          : currentLocal.pageSignatures || {},
      signatureActorControls:
        val.signatureActorControls && typeof val.signatureActorControls === 'object'
          ? { ...(currentLocal.signatureActorControls || {}), ...val.signatureActorControls }
          : currentLocal.signatureActorControls || {},
      failedLoginAttempts: Array.isArray(val.failedLoginAttempts)
        ? val.failedLoginAttempts
        : currentLocal.failedLoginAttempts || [],
      blockedBrowsers: Array.isArray(val.blockedBrowsers)
        ? val.blockedBrowsers
        : currentLocal.blockedBrowsers || [],
      pageSettings:
        val.pageSettings && typeof val.pageSettings === 'object'
          ? { ...(currentLocal.pageSettings || {}), ...val.pageSettings }
          : currentLocal.pageSettings || {},
      announcements: Array.isArray(val.announcements)
        ? val.announcements
        : currentLocal.announcements || [],
      notificationSubscribers: Array.isArray(val.notificationSubscribers)
        ? val.notificationSubscribers
        : currentLocal.notificationSubscribers || [],
      telegramSettings:
        val.telegramSettings && typeof val.telegramSettings === 'object'
          ? { ...(currentLocal.telegramSettings || {}), ...val.telegramSettings }
          : currentLocal.telegramSettings || INITIAL_APP_DATA.telegramSettings,
      years: val.years && val.years.length > 0 ? val.years : currentLocal.years
    };

    const sanitizedMerged = sanitizeAndDeduplicateAppData(mergedData);
    const remoteTs =
      Math.max(Number(val?._syncMeta?.timestamp || 0), Number(manifestSyncTs || 0)) || Date.now();
    markCloudSynced(remoteTs);
    saveToLocalStorage(sanitizedMerged, { fromRemote: true, remoteTimestamp: remoteTs });
    currentLocalSnapshot = sanitizedMerged;
    onData(sanitizedMerged);
    markConnectedStatus(sanitizedMerged);
  };

  const bootstrapAndSubscribe = async () => {
    const idbSnap = await readAppSnapshotFromIdb().catch(() => null);
    if (disposed) return;
    if (idbSnap?.data) {
      const localHasFallbackFlag = Boolean((currentLocalSnapshot as any)?._hasCompactLocalFallback);
      const idbIsNewer = idbSnap.savedAt > 0 && idbSnap.savedAt >= getLocalMutationTs();
      if (localHasFallbackFlag || idbIsNewer) {
        const sanitizedIdb = sanitizeAndDeduplicateAppData(idbSnap.data);
        _cachedLocalData = sanitizedIdb;
        currentLocalSnapshot = sanitizedIdb;
        if (idbSnap.savedAt > getCloudSyncedTs()) {
          markLocalDataDirty(idbSnap.savedAt);
        }
        onData(sanitizedIdb);
      }
    }

    const mainDocRef = doc(db, APP_DATA_COLLECTION, DB_KEY);
    unsubscribeSnapshot = onSnapshot(
      mainDocRef,
      async (snapshot) => {
        if (disposed) return;
        if (!snapshot.exists()) {
          initialRemoteHydrationCompleted = true;
          if (!initialLoadHandled) {
            initialLoadHandled = true;
            await syncAppDataToAppwrite(currentLocalSnapshot);
          }
          return;
        }
        initialLoadHandled = true;
        const manifest = snapshot.data() as Record<string, any>;
        const stamp = `${String(manifest.updatedAt || '')}|${String(manifest.syncTs || '')}|${String(manifest.chunkCount || 0)}`;
        if (stamp && stamp === lastSeenStamp) {
          initialRemoteHydrationCompleted = true;
          markConnectedStatus();
          return;
        }
        if (manifest.clientId === CLIENT_SESSION_ID) {
          initialRemoteHydrationCompleted = true;
          lastSeenStamp = stamp;
          markConnectedStatus();
          return;
        }
        try {
          const fullData = await readAppDataFromManifest(manifest);
          if (disposed) return;
          initialRemoteHydrationCompleted = true;
          if (fullData) {
            lastSeenStamp = stamp;
            handleRemoteData(fullData, Number(manifest.syncTs || 0));
          } else {
            markConnectedStatus();
          }
        } catch (err) {
          if (disposed) return;
          const classified = classifyFirestoreError(err);
          if (classified.diagStatus === 'permission_denied') {
            permissionDeniedPaused = true;
          }
          currentDiagnostic = {
            status: classified.diagStatus,
            projectId: profile.id,
            projectLabel: profile.label,
            totalStudentsLocal: countStudentsInData(currentLocalSnapshot),
            errorMessage: classified.message
          };
          onStatusChange(
            classified.diagStatus === 'error' ||
              classified.diagStatus === 'permission_denied' ||
              classified.diagStatus === 'not_configured'
              ? 'error'
              : 'offline',
            currentDiagnostic
          );
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `${APP_DATA_COLLECTION}/${DB_KEY}`);
        } catch (wrappedErr) {
          if (disposed) return;
          const classified = classifyFirestoreError(wrappedErr);
          if (classified.diagStatus === 'permission_denied') {
            permissionDeniedPaused = true;
          }
          currentDiagnostic = {
            status: classified.diagStatus,
            projectId: profile.id,
            projectLabel: profile.label,
            totalStudentsLocal: countStudentsInData(initialLocal),
            errorMessage: classified.message
          };
          onStatusChange(
            classified.diagStatus === 'error' ||
              classified.diagStatus === 'permission_denied' ||
              classified.diagStatus === 'not_configured'
              ? 'error'
              : 'offline',
            currentDiagnostic
          );
        }
      }
    );
  };

  void bootstrapAndSubscribe();

  return () => {
    disposed = true;
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
  };
};

export const subscribeToAppData = (
  onData: (data: AppData) => void,
  onStatusChange: (status: 'connected' | 'saving' | 'offline' | 'error', diag?: SyncDiagnosticInfo) => void
): (() => void) => {
  if (activeSubscriptionCleanup) {
    activeSubscriptionCleanup();
    activeSubscriptionCleanup = null;
  }
  activeSubscriptionHooks = { onData, onStatusChange };
  activeSubscriptionCleanup = startFirestoreSubscription(onData, onStatusChange);

  return () => {
    if (activeSubscriptionCleanup) {
      activeSubscriptionCleanup();
      activeSubscriptionCleanup = null;
    }
    activeSubscriptionHooks = null;
  };
};

export const reconnectAppwriteSync = (): void => {
  permissionDeniedPaused = false;
  if (!activeSubscriptionHooks) return;
  if (activeSubscriptionCleanup) {
    activeSubscriptionCleanup();
    activeSubscriptionCleanup = null;
  }
  activeSubscriptionCleanup = startFirestoreSubscription(
    activeSubscriptionHooks.onData,
    activeSubscriptionHooks.onStatusChange
  );
};

export const saveAppwriteRuntimeConfig = (_next: AppwriteRuntimeConfigInput): AppwriteProjectProfile => {
  reconnectAppwriteSync();
  return getActiveProjectProfile();
};

export const resetAppwriteRuntimeConfig = (): AppwriteProjectProfile => {
  reconnectAppwriteSync();
  return getActiveProjectProfile();
};

const executeSingleFirestoreSync = async (data: AppData, force = false): Promise<boolean> => {
  const syncStartMutationTs = getLocalMutationTs();
  if (lastSavedLocalDataRef !== data) {
    saveToLocalStorage(data, { skipSanitize: true, skipDirtyMark: true });
  }

  // Safety guard: never overwrite cloud data before the initial remote snapshot has hydrated
  if (!force && !initialRemoteHydrationCompleted) {
    return false;
  }

  // Safety guard: refuse to silently overwrite a populated cloud DB with a shrunken/default seed
  const localScale = getSnapshotScale(data);
  if (!force && isSevereDataDrop(localScale, lastKnownCloudScale)) {
    console.warn('Blocked unsafe Firestore overwrite: local snapshot is drastically smaller than cloud database.', {
      localScale,
      lastKnownCloudScale
    });
    return false;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    currentDiagnostic = {
      ...currentDiagnostic,
      status: 'offline',
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: 'ኢንተርኔት ተቋርጧል፤ መረጃው በLocal Storage እና IndexedDB ተቀምጧል።'
    };
    activeSubscriptionHooks?.onStatusChange('offline', currentDiagnostic);
    return false;
  }

  const cached = getOrSerializeAppData(data);
  const fingerprint = cached.fingerprint;
  if (
    (lastSyncedDataRef === data || fingerprint === lastCompletedSyncFingerprint) &&
    currentDiagnostic.status === 'connected' &&
    !hasUnsyncedLocalChanges()
  ) {
    activeSubscriptionHooks?.onStatusChange('connected', currentDiagnostic);
    return true;
  }

  const syncTimestamp = Date.now();
  const payload = {
    ...data,
    _syncMeta: {
      clientId: CLIENT_SESSION_ID,
      timestamp: syncTimestamp
    }
  };

  if (permissionDeniedPaused) {
    activeSubscriptionHooks?.onStatusChange('error', currentDiagnostic);
    return false;
  }

  try {
    await writeAppDataToFirestore(payload);
    permissionDeniedPaused = false;
    updateLastKnownCloudScale(localScale);
    lastSyncedDataRef = data;
    lastCompletedSyncFingerprint = fingerprint;
    if (!queuedSyncData && getLocalMutationTs() <= syncStartMutationTs) {
      markCloudSynced(Math.max(syncTimestamp, syncStartMutationTs));
    }
    currentDiagnostic = {
      ...currentDiagnostic,
      status: 'connected',
      projectId: FIREBASE_PROJECT_ID,
      projectLabel: `${FIREBASE_PROJECT_ID} (Firebase Firestore)`,
      lastSyncTime: new Date().toLocaleTimeString('am-ET'),
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: undefined
    };
    activeSubscriptionHooks?.onStatusChange('connected', currentDiagnostic);
    return true;
  } catch (err) {
    const classified = classifyFirestoreError(err);
    if (classified.diagStatus === 'permission_denied') {
      permissionDeniedPaused = true;
    }
    currentDiagnostic = {
      ...currentDiagnostic,
      status: classified.diagStatus,
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: classified.message
    };
    activeSubscriptionHooks?.onStatusChange(
      classified.diagStatus === 'error' ||
        classified.diagStatus === 'permission_denied' ||
        classified.diagStatus === 'not_configured'
        ? 'error'
        : 'offline',
      currentDiagnostic
    );
    console.warn('Firebase Firestore sync note:', classified.message);
    return false;
  }
};

export const syncAppDataToAppwrite = async (data: AppData, force = false): Promise<boolean> => {
  if (force) {
    permissionDeniedPaused = false;
  }
  if (lastSavedLocalDataRef !== data) {
    saveToLocalStorage(data, { skipSanitize: true, skipDirtyMark: true });
  }

  if (activeSyncPromise) {
    queuedSyncData = data;
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    let latestResult = await executeSingleFirestoreSync(data, force);
    while (queuedSyncData) {
      const nextData = queuedSyncData;
      queuedSyncData = null;
      latestResult = await executeSingleFirestoreSync(nextData, force);
    }
    return latestResult;
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
};

// ============================================================================
// JSON PAYLOAD EXTRACTION, MERGE & BACKUP IMPORT/EXPORT
// ============================================================================
const hasRecognizableAppFields = (obj: any): boolean => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return Boolean(
    obj.students ||
      obj.teachers ||
      obj.subjects ||
      obj.classSubjects ||
      obj.churchMembers ||
      obj.churchChildren ||
      obj.plans ||
      obj.attendance ||
      obj.weeklyAttendance ||
      obj.choirMembers ||
      obj.spiritualMembers ||
      obj.departmentData ||
      obj.submissions ||
      obj.officialLetters ||
      obj.pageCorrespondenceLogs ||
      obj.pageSignatures ||
      obj.signatureActorControls ||
      obj.announcements ||
      obj.notificationSubscribers ||
      obj.pins ||
      obj.years
  );
};

export const extractPayloadObject = (raw: any): any | null => {
  if (!raw || typeof raw !== 'object') return null;

  if (typeof raw.payload === 'string') {
    try {
      const inner = JSON.parse(raw.payload);
      if (hasRecognizableAppFields(inner)) return inner;
    } catch {}
  }

  if (Array.isArray(raw)) {
    if (raw.length === 0) return { churchMembers: [] };
    const sample = raw[0] || {};
    if (sample.m1 !== undefined || (sample.assignedClass === undefined && sample.total !== undefined)) {
      return { students: { '2019': { '1ኛ ክፍል ሀ': raw } } };
    }
    if (sample.assignedClass !== undefined && sample.pin !== undefined) {
      return { teachers: raw };
    }
    if (sample.chapel !== undefined || sample.parentName !== undefined || sample.age !== undefined) {
      const hasAdult = raw.some((r: any) => Number(r?.age) > 14);
      return hasAdult ? { churchMembers: raw } : { churchChildren: raw };
    }
    return { churchMembers: raw };
  }

  if (raw[DB_KEY] && typeof raw[DB_KEY] === 'object') {
    return raw[DB_KEY];
  }

  if (hasRecognizableAppFields(raw)) {
    return raw;
  }

  for (const val of Object.values(raw)) {
    if (hasRecognizableAppFields(val)) {
      return val;
    }
  }

  return null;
};

export interface ImportChurchDataSummary {
  studentsCount: number;
  subjectsCount: number;
  classSubjectsCount: number;
  teachersCount: number;
  churchMembersCount?: number;
  churchChildrenCount?: number;
}

const mergeNamedChurchRecords = <
  T extends { name: string; chapel?: string; phone?: string; parentName?: string; residence?: string }
>(
  existing: T[],
  incoming: T[]
): T[] => {
  if (!incoming || incoming.length === 0) return existing;
  if (!existing || existing.length === 0) {
    return incoming.map((item) => ({ ...item, chapel: mapToOfficialChapelStrict(item.chapel || '') }));
  }

  const result = [...existing];
  const keyToIdx = new Map<string, number>();
  result.forEach((item, idx) => {
    const key = `${normalizeAmharicSearchText(item.name)}|${mapToOfficialChapelStrict(item.chapel || '')}`;
    if (!keyToIdx.has(key)) keyToIdx.set(key, idx);
  });

  incoming.forEach((inc) => {
    if (!inc || !inc.name) return;
    const chapel = mapToOfficialChapelStrict(inc.chapel || '');
    const key = `${normalizeAmharicSearchText(inc.name)}|${chapel}`;
    const idx = keyToIdx.get(key);
    if (idx !== undefined) {
      const cur = result[idx];
      result[idx] = {
        ...cur,
        ...inc,
        chapel,
        phone: cur.phone || inc.phone,
        parentName: cur.parentName || inc.parentName,
        residence: cur.residence || inc.residence
      };
    } else {
      keyToIdx.set(key, result.length);
      result.push({ ...inc, chapel });
    }
  });

  return result;
};

export const mergeImportedAppData = (
  currentData: AppData,
  rawInput: any,
  mode: 'merge' | 'replace' = 'merge'
): { merged: AppData; summary: ImportChurchDataSummary } | null => {
  const source = extractPayloadObject(rawInput);
  if (!source) return null;

  const incomingStudents = source.students && typeof source.students === 'object' ? source.students : {};
  const incomingSubjects = Array.isArray(source.subjects) ? source.subjects.filter(Boolean) : [];
  const incomingChurchMembers = Array.isArray(source.churchMembers) ? source.churchMembers : [];
  const incomingChurchChildren = Array.isArray(source.churchChildren) ? source.churchChildren : [];
  const incomingTeachers = Array.isArray(source.teachers) ? source.teachers : [];

  if (mode === 'replace') {
    const replacedData: AppData = sanitizeAndDeduplicateAppData({
      ...INITIAL_APP_DATA,
      ...source,
      years:
        Array.isArray(source.years) && source.years.length > 0 ? source.years : INITIAL_APP_DATA.years,
      pins: {
        admin: source.pins?.admin || currentData.pins?.admin || INITIAL_APP_DATA.pins.admin,
        leader: source.pins?.leader || currentData.pins?.leader || INITIAL_APP_DATA.pins.leader,
        childrenCoordinator:
          source.pins?.childrenCoordinator ||
          currentData.pins?.childrenCoordinator ||
          INITIAL_APP_DATA.pins.childrenCoordinator,
        youthCoordinator:
          source.pins?.youthCoordinator ||
          currentData.pins?.youthCoordinator ||
          INITIAL_APP_DATA.pins.youthCoordinator,
        chapels: {
          ...DEFAULT_CHAPEL_PINS,
          ...(currentData.pins?.chapels || {}),
          ...(source.pins?.chapels || {})
        },
        units: {
          ...DEFAULT_ORG_UNIT_PINS,
          ...(currentData.pins?.units || {}),
          ...(source.pins?.units || {})
        }
      },
      teachers: incomingTeachers.length > 0 ? incomingTeachers : currentData.teachers,
      subjects: incomingSubjects.length > 0 ? incomingSubjects : currentData.subjects,
      classSubjects: source.classSubjects || {},
      students: incomingStudents,
      attendance: Array.isArray(source.attendance) ? source.attendance : [],
      weeklyAttendance: source.weeklyAttendance || {},
      weekDates: source.weekDates || {},
      plans: Array.isArray(source.plans) && source.plans.length > 0 ? source.plans : currentData.plans,
      choirGroups:
        Array.isArray(source.choirGroups) && source.choirGroups.length > 0
          ? source.choirGroups
          : currentData.choirGroups,
      choirMembers: Array.isArray(source.choirMembers) ? source.choirMembers : [],
      spiritualGroups:
        Array.isArray(source.spiritualGroups) && source.spiritualGroups.length > 0
          ? source.spiritualGroups
          : currentData.spiritualGroups,
      spiritualMembers: Array.isArray(source.spiritualMembers) ? source.spiritualMembers : [],
      chapels: DEFAULT_CHAPELS,
      churchChildren: incomingChurchChildren.map((c: any) => ({
        ...c,
        chapel: mapToOfficialChapelStrict(c.chapel || '')
      })),
      churchMembers: incomingChurchMembers.map((m: any) => ({
        ...m,
        chapel: mapToOfficialChapelStrict(m.chapel || '')
      })),
      departmentData: source.departmentData && typeof source.departmentData === 'object' ? source.departmentData : {},
      submissions: Array.isArray(source.submissions) ? source.submissions : [],
      planDispatches: Array.isArray(source.planDispatches) ? source.planDispatches : [],
      officialLetters: Array.isArray(source.officialLetters) ? source.officialLetters : [],
      pageCorrespondenceLogs:
        source.pageCorrespondenceLogs && typeof source.pageCorrespondenceLogs === 'object'
          ? source.pageCorrespondenceLogs
          : {},
      pageSignatures:
        source.pageSignatures && typeof source.pageSignatures === 'object'
          ? source.pageSignatures
          : {},
      signatureActorControls:
        source.signatureActorControls && typeof source.signatureActorControls === 'object'
          ? source.signatureActorControls
          : {},
      failedLoginAttempts: Array.isArray(source.failedLoginAttempts) ? source.failedLoginAttempts : [],
      blockedBrowsers: Array.isArray(source.blockedBrowsers) ? source.blockedBrowsers : [],
      pageSettings:
        source.pageSettings && typeof source.pageSettings === 'object' ? source.pageSettings : {},
      announcements: Array.isArray(source.announcements) ? source.announcements : [],
      notificationSubscribers: Array.isArray(source.notificationSubscribers)
        ? source.notificationSubscribers
        : [],
      telegramSettings:
        source.telegramSettings && typeof source.telegramSettings === 'object'
          ? source.telegramSettings
          : INITIAL_APP_DATA.telegramSettings
    });

    saveToLocalStorage(replacedData);
    void syncAppDataToAppwrite(replacedData);

    return {
      merged: replacedData,
      summary: {
        studentsCount: countStudentsInData(replacedData),
        subjectsCount: replacedData.subjects?.length || 0,
        classSubjectsCount: replacedData.classSubjects ? Object.keys(replacedData.classSubjects).length : 0,
        teachersCount: replacedData.teachers?.length || 0,
        churchMembersCount: replacedData.churchMembers?.length || 0,
        churchChildrenCount: replacedData.churchChildren?.length || 0
      }
    };
  }

  const mergedStudents: AppData['students'] = { ...(currentData.students || {}) };
  Object.entries(incomingStudents).forEach(([year, classMap]: [string, any]) => {
    if (!classMap || typeof classMap !== 'object') return;
    const existingYearMap = { ...(mergedStudents[year] || {}) };
    Object.entries(classMap).forEach(([clsName, arr]: [string, any]) => {
      if (Array.isArray(arr) && arr.length > 0) {
        const currentList = Array.isArray(existingYearMap[clsName]) ? [...existingYearMap[clsName]] : [];
        const existingNames = new Set(currentList.map((s: any) => normalizeAmharicSearchText(s?.name || '')));
        arr.forEach((st: any) => {
          const stName = String(st?.name || '').trim();
          const stNorm = normalizeAmharicSearchText(stName);
          if (stNorm && !existingNames.has(stNorm)) {
            currentList.push(st);
            existingNames.add(stNorm);
          } else if (stNorm && existingNames.has(stNorm)) {
            const idx = currentList.findIndex(
              (s: any) => normalizeAmharicSearchText(s?.name || '') === stNorm
            );
            if (idx !== -1 && Number(st?.total || 0) >= Number(currentList[idx]?.total || 0)) {
              currentList[idx] = { ...currentList[idx], ...st };
            }
          }
        });
        existingYearMap[clsName] = currentList;
      }
    });
    mergedStudents[year] = existingYearMap;
  });

  const mergedSubjects =
    incomingSubjects.length > 0
      ? Array.from(new Set([...incomingSubjects, ...(currentData.subjects || [])]))
      : currentData.subjects;

  const mergedClassSubjects: { [className: string]: string[] } = {
    ...(currentData.classSubjects || {}),
    ...(source.classSubjects && typeof source.classSubjects === 'object' ? source.classSubjects : {})
  };

  const mergedTeachers = incomingTeachers.length > 0 ? incomingTeachers : currentData.teachers;
  const mergedYears =
    Array.isArray(source.years) && source.years.length > 0
      ? Array.from(new Set([...(currentData.years || []), ...source.years])).sort()
      : currentData.years;

  const mergedChurchChildren = mergeNamedChurchRecords(
    currentData.churchChildren || [],
    incomingChurchChildren
  );
  const mergedChurchMembers = mergeNamedChurchRecords(
    currentData.churchMembers || [],
    incomingChurchMembers
  );

  const mergedData: AppData = {
    ...INITIAL_APP_DATA,
    ...currentData,
    years: mergedYears,
    ageReferenceYear:
      typeof source.ageReferenceYear === 'number'
        ? source.ageReferenceYear
        : currentData.ageReferenceYear || 2017,
    pins: {
      admin: source.pins?.admin || currentData.pins?.admin || INITIAL_APP_DATA.pins.admin,
      leader: source.pins?.leader || currentData.pins?.leader || INITIAL_APP_DATA.pins.leader,
      childrenCoordinator:
        source.pins?.childrenCoordinator ||
        currentData.pins?.childrenCoordinator ||
        INITIAL_APP_DATA.pins.childrenCoordinator,
      youthCoordinator:
        source.pins?.youthCoordinator ||
        currentData.pins?.youthCoordinator ||
        INITIAL_APP_DATA.pins.youthCoordinator,
      chapels: {
        ...DEFAULT_CHAPEL_PINS,
        ...(currentData.pins?.chapels || {}),
        ...(source.pins?.chapels || {})
      },
      units: {
        ...DEFAULT_ORG_UNIT_PINS,
        ...(currentData.pins?.units || {}),
        ...(source.pins?.units || {})
      }
    },
    teachers: mergedTeachers,
    subjects: mergedSubjects,
    classSubjects: mergedClassSubjects,
    students: mergedStudents,
    attendance:
      Array.isArray(source.attendance) && source.attendance.length > 0
        ? source.attendance
        : currentData.attendance,
    weeklyAttendance: { ...(currentData.weeklyAttendance || {}), ...(source.weeklyAttendance || {}) },
    weekDates: { ...(currentData.weekDates || {}), ...(source.weekDates || {}) },
    plans: Array.isArray(source.plans) && source.plans.length > 0 ? source.plans : currentData.plans,
    choirGroups:
      Array.isArray(source.choirGroups) && source.choirGroups.length > 0
        ? source.choirGroups
        : currentData.choirGroups,
    choirMembers:
      Array.isArray(source.choirMembers) && source.choirMembers.length > 0
        ? source.choirMembers
        : currentData.choirMembers,
    spiritualGroups:
      Array.isArray(source.spiritualGroups) && source.spiritualGroups.length > 0
        ? source.spiritualGroups
        : currentData.spiritualGroups,
    spiritualMembers:
      Array.isArray(source.spiritualMembers) && source.spiritualMembers.length > 0
        ? source.spiritualMembers
        : currentData.spiritualMembers,
    chapels: DEFAULT_CHAPELS,
    churchChildren: mergedChurchChildren,
    churchMembers: mergedChurchMembers,
    departmentData: {
      ...(currentData.departmentData || {}),
      ...(source.departmentData && typeof source.departmentData === 'object' ? source.departmentData : {})
    },
    submissions:
      Array.isArray(source.submissions) && source.submissions.length > 0
        ? source.submissions
        : currentData.submissions || [],
    planDispatches:
      Array.isArray(source.planDispatches) && source.planDispatches.length > 0
        ? source.planDispatches
        : currentData.planDispatches || [],
    officialLetters:
      Array.isArray(source.officialLetters) && source.officialLetters.length > 0
        ? source.officialLetters
        : currentData.officialLetters || [],
    pageCorrespondenceLogs:
      source.pageCorrespondenceLogs && typeof source.pageCorrespondenceLogs === 'object'
        ? { ...(currentData.pageCorrespondenceLogs || {}), ...source.pageCorrespondenceLogs }
        : currentData.pageCorrespondenceLogs || {},
    pageSignatures:
      source.pageSignatures && typeof source.pageSignatures === 'object'
        ? { ...(currentData.pageSignatures || {}), ...source.pageSignatures }
        : currentData.pageSignatures || {},
    signatureActorControls:
      source.signatureActorControls && typeof source.signatureActorControls === 'object'
        ? { ...(currentData.signatureActorControls || {}), ...source.signatureActorControls }
        : currentData.signatureActorControls || {},
    failedLoginAttempts:
      Array.isArray(source.failedLoginAttempts) && source.failedLoginAttempts.length > 0
        ? source.failedLoginAttempts
        : currentData.failedLoginAttempts || [],
    blockedBrowsers:
      Array.isArray(source.blockedBrowsers) && source.blockedBrowsers.length > 0
        ? source.blockedBrowsers
        : currentData.blockedBrowsers || [],
    pageSettings:
      source.pageSettings && typeof source.pageSettings === 'object'
        ? { ...(currentData.pageSettings || {}), ...source.pageSettings }
        : currentData.pageSettings || {},
    announcements:
      Array.isArray(source.announcements) && source.announcements.length > 0
        ? source.announcements
        : currentData.announcements || [],
    notificationSubscribers:
      Array.isArray(source.notificationSubscribers) && source.notificationSubscribers.length > 0
        ? source.notificationSubscribers
        : currentData.notificationSubscribers || [],
    telegramSettings:
      source.telegramSettings && typeof source.telegramSettings === 'object'
        ? { ...(currentData.telegramSettings || {}), ...source.telegramSettings }
        : currentData.telegramSettings || INITIAL_APP_DATA.telegramSettings
  };

  const sanitized = sanitizeAndDeduplicateAppData(mergedData);
  saveToLocalStorage(sanitized);
  void syncAppDataToAppwrite(sanitized);

  return {
    merged: sanitized,
    summary: {
      studentsCount: countStudentsInData({ students: incomingStudents }),
      subjectsCount: incomingSubjects.length,
      classSubjectsCount: source.classSubjects ? Object.keys(source.classSubjects).length : 0,
      teachersCount: incomingTeachers.length,
      churchMembersCount: incomingChurchMembers.length,
      churchChildrenCount: incomingChurchChildren.length
    }
  };
};

export const exportBackupJSON = (data: AppData) => {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `የብርብር_ቃለ_ሕይወት_ሙሉ_ዳታ_${new Date().toISOString().substring(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const importBackupJSON = (
  jsonString: string,
  currentData?: AppData,
  mode: 'merge' | 'replace' = 'merge'
): AppData | null => {
  try {
    const parsed = JSON.parse(jsonString);
    if (parsed && typeof parsed === 'object') {
      if (currentData) {
        const mergedRes = mergeImportedAppData(currentData, parsed, mode);
        if (mergedRes) return mergedRes.merged;
      }

      const source = extractPayloadObject(parsed) || parsed;
      const validData: AppData = sanitizeAndDeduplicateAppData({
        ...INITIAL_APP_DATA,
        ...source,
        pins: {
          admin: source.pins?.admin || INITIAL_APP_DATA.pins.admin,
          leader: source.pins?.leader || INITIAL_APP_DATA.pins.leader,
          childrenCoordinator:
            source.pins?.childrenCoordinator || INITIAL_APP_DATA.pins.childrenCoordinator,
          youthCoordinator:
            source.pins?.youthCoordinator || INITIAL_APP_DATA.pins.youthCoordinator,
          chapels: { ...DEFAULT_CHAPEL_PINS, ...(source.pins?.chapels || {}) },
          units: { ...DEFAULT_ORG_UNIT_PINS, ...(source.pins?.units || {}) }
        },
        students: source.students || {},
        teachers: source.teachers && source.teachers.length > 0 ? source.teachers : INITIAL_APP_DATA.teachers,
        subjects: source.subjects && source.subjects.length > 0 ? source.subjects : INITIAL_APP_DATA.subjects,
        classSubjects: source.classSubjects || {},
        plans: source.plans && source.plans.length > 0 ? source.plans : INITIAL_APP_DATA.plans,
        attendance: source.attendance || [],
        choirMembers: source.choirMembers || [],
        spiritualMembers: source.spiritualMembers || [],
        churchChildren: source.churchChildren || [],
        churchMembers: source.churchMembers || [],
        departmentData: source.departmentData && typeof source.departmentData === 'object' ? source.departmentData : {},
        submissions: Array.isArray(source.submissions) ? source.submissions : [],
        planDispatches: Array.isArray(source.planDispatches) ? source.planDispatches : [],
        officialLetters: Array.isArray(source.officialLetters) ? source.officialLetters : [],
        pageCorrespondenceLogs:
          source.pageCorrespondenceLogs && typeof source.pageCorrespondenceLogs === 'object'
            ? source.pageCorrespondenceLogs
            : {},
        pageSignatures:
          source.pageSignatures && typeof source.pageSignatures === 'object'
            ? source.pageSignatures
            : {},
        signatureActorControls:
          source.signatureActorControls && typeof source.signatureActorControls === 'object'
            ? source.signatureActorControls
            : {},
        failedLoginAttempts: Array.isArray(source.failedLoginAttempts) ? source.failedLoginAttempts : [],
        blockedBrowsers: Array.isArray(source.blockedBrowsers) ? source.blockedBrowsers : [],
        pageSettings:
          source.pageSettings && typeof source.pageSettings === 'object' ? source.pageSettings : {},
        announcements: Array.isArray(source.announcements) ? source.announcements : [],
        notificationSubscribers: Array.isArray(source.notificationSubscribers)
          ? source.notificationSubscribers
          : [],
        telegramSettings:
          source.telegramSettings && typeof source.telegramSettings === 'object'
            ? source.telegramSettings
            : INITIAL_APP_DATA.telegramSettings,
        chapels: DEFAULT_CHAPELS
      });
      saveToLocalStorage(validData);
      void syncAppDataToAppwrite(validData);
      return validData;
    }
  } catch (err) {
    console.error('Import backup failed:', err);
  }
  return null;
};
