import {
  Client,
  Account,
  Databases,
  Storage,
  Realtime,
  ID,
  Query,
  Permission,
  Role,
  AppwriteException,
  type RealtimeSubscription
} from 'appwrite';
import { AppData } from '../types';
import { INITIAL_APP_DATA, DEFAULT_CHAPELS, DEFAULT_CHAPEL_PINS } from '../constants/initialData';
import { DEFAULT_ORG_UNIT_PINS } from '../constants/churchStructure';
import { sanitizeAndDeduplicateAppData } from '../utils/idGenerator';
import { normalizeAmharicSearchText, mapToOfficialChapelStrict } from '../utils/amharicSearchAndChapel';

// ============================================================================
// APPWRITE CONFIGURATION & CLIENT INITIALIZATION
// ============================================================================
// Replace the Database, Collection, and Bucket ID placeholders below (or set
// VITE_APPWRITE_DATABASE_ID / VITE_APPWRITE_COLLECTION_ID / VITE_APPWRITE_BUCKET_ID
// in your .env file) once created in the Appwrite Console.
const DEFAULT_APPWRITE_ENDPOINT = 'https://fra.cloud.appwrite.io/v1';
const DEFAULT_APPWRITE_PROJECT_ID = '6b199be4001b6a856dca';
const DEFAULT_APPWRITE_DATABASE_ID = '6b19bcd2003577f4773d';
const DEFAULT_APPWRITE_COLLECTION_ID = '6b19bd2d0039b54a5d42';
const DEFAULT_APPWRITE_BUCKET_ID = '6b1a2d0900101d27b361';

const stripQuotesAndWhitespace = (value: unknown): string => {
  return String(value ?? '')
    .trim()
    .replace(/^["'`\s]+|["'`\s]+$/g, '');
};

const normalizeAppwriteEndpoint = (raw: unknown): string => {
  let candidate = stripQuotesAndWhitespace(raw).replace(/^<+|>+$/g, '');
  // Handle Markdown link syntax e.g. "[https://fra.cloud.appwrite.io/v1](https://fra.cloud.appwrite.io/v1)"
  const mdLinkMatch = /\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i.exec(candidate);
  if (mdLinkMatch?.[1]) {
    candidate = mdLinkMatch[1].trim();
  } else {
    const bareUrlMatch = /(https?:\/\/[^\s"'<>\]\)]+)/i.exec(candidate);
    if (bareUrlMatch?.[1]) {
      candidate = bareUrlMatch[1].trim();
    }
  }

  if (!/^https?:\/\//i.test(candidate)) {
    return DEFAULT_APPWRITE_ENDPOINT;
  }
  try {
    const parsed = new URL(candidate);
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return DEFAULT_APPWRITE_ENDPOINT;
  }
};

const RUNTIME_CONFIG_STORAGE_KEY = 'birbir_appwrite_runtime_config';

export interface AppwriteRuntimeConfigInput {
  endpoint?: string;
  projectId?: string;
  databaseId?: string;
  collectionId?: string;
  bucketId?: string;
}

const readStoredRuntimeConfig = (): AppwriteRuntimeConfigInput => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RUNTIME_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AppwriteRuntimeConfigInput) : {};
  } catch {
    return {};
  }
};

export const hasCustomAppwriteRuntimeConfig = (): boolean => {
  const stored = readStoredRuntimeConfig();
  return Boolean(
    stored.databaseId || stored.collectionId || stored.bucketId || stored.projectId || stored.endpoint
  );
};

const isPlaceholderId = (value: string): boolean => {
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('REPLACE_') ||
    trimmed.includes('<') ||
    trimmed.includes('>') ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  );
};

const pickValidAppwriteValue = (fallback: string, ...candidates: unknown[]): string => {
  for (const candidate of candidates) {
    const cleaned = stripQuotesAndWhitespace(candidate);
    if (cleaned && !isPlaceholderId(cleaned)) {
      return cleaned;
    }
  }
  return fallback;
};

export let APPWRITE_ENDPOINT = DEFAULT_APPWRITE_ENDPOINT;
export let APPWRITE_PROJECT_ID = DEFAULT_APPWRITE_PROJECT_ID;
export let APPWRITE_DATABASE_ID = DEFAULT_APPWRITE_DATABASE_ID;
export let APPWRITE_COLLECTION_ID = DEFAULT_APPWRITE_COLLECTION_ID;
export let APPWRITE_BUCKET_ID = DEFAULT_APPWRITE_BUCKET_ID;

export const client = new Client();

const refreshAppwriteRuntimeBindings = (): void => {
  const stored = readStoredRuntimeConfig();

  // Scrub stale placeholder or misassigned/swapped IDs in localStorage
  if (typeof window !== 'undefined' && (stored.databaseId || stored.collectionId || stored.projectId || stored.bucketId)) {
    const cleanStoredProject = stripQuotesAndWhitespace(stored.projectId);
    const cleanStoredDb = stripQuotesAndWhitespace(stored.databaseId);
    const cleanStoredCol = stripQuotesAndWhitespace(stored.collectionId);
    const cleanStoredBucket = stripQuotesAndWhitespace(stored.bucketId);

    const isMisassignedDb =
      cleanStoredDb === DEFAULT_APPWRITE_COLLECTION_ID ||
      cleanStoredDb === DEFAULT_APPWRITE_BUCKET_ID ||
      cleanStoredDb === DEFAULT_APPWRITE_PROJECT_ID;
    const isMisassignedCol =
      cleanStoredCol === DEFAULT_APPWRITE_BUCKET_ID ||
      cleanStoredCol === DEFAULT_APPWRITE_DATABASE_ID ||
      cleanStoredCol === DEFAULT_APPWRITE_PROJECT_ID;
    const isMisassignedBucket =
      cleanStoredBucket === DEFAULT_APPWRITE_COLLECTION_ID ||
      cleanStoredBucket === DEFAULT_APPWRITE_DATABASE_ID ||
      cleanStoredBucket === DEFAULT_APPWRITE_PROJECT_ID;

    const scrubbed: AppwriteRuntimeConfigInput = {
      endpoint: stored.endpoint ? normalizeAppwriteEndpoint(stored.endpoint) : undefined,
      projectId:
        cleanStoredProject && !isPlaceholderId(cleanStoredProject)
          ? cleanStoredProject
          : undefined,
      databaseId: isMisassignedDb
        ? DEFAULT_APPWRITE_DATABASE_ID
        : cleanStoredDb && !isPlaceholderId(cleanStoredDb)
        ? cleanStoredDb
        : undefined,
      collectionId: isMisassignedCol
        ? DEFAULT_APPWRITE_COLLECTION_ID
        : cleanStoredCol && !isPlaceholderId(cleanStoredCol)
        ? cleanStoredCol
        : isMisassignedDb
        ? DEFAULT_APPWRITE_COLLECTION_ID
        : undefined,
      bucketId: isMisassignedBucket
        ? DEFAULT_APPWRITE_BUCKET_ID
        : cleanStoredBucket && !isPlaceholderId(cleanStoredBucket)
        ? cleanStoredBucket
        : undefined
    };
    const changed =
      scrubbed.projectId !== stored.projectId ||
      scrubbed.databaseId !== stored.databaseId ||
      scrubbed.collectionId !== stored.collectionId ||
      scrubbed.bucketId !== stored.bucketId;
    if (changed) {
      stored.projectId = scrubbed.projectId;
      stored.databaseId = scrubbed.databaseId;
      stored.collectionId = scrubbed.collectionId;
      stored.bucketId = scrubbed.bucketId;
      try {
        if (
          scrubbed.endpoint ||
          scrubbed.projectId ||
          scrubbed.databaseId ||
          scrubbed.collectionId ||
          scrubbed.bucketId
        ) {
          window.localStorage.setItem(RUNTIME_CONFIG_STORAGE_KEY, JSON.stringify(scrubbed));
        } else {
          window.localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
        }
      } catch {
        // ignore storage error
      }
    }
  }

  APPWRITE_ENDPOINT = normalizeAppwriteEndpoint(
    stored.endpoint || import.meta.env.VITE_APPWRITE_ENDPOINT || DEFAULT_APPWRITE_ENDPOINT
  );
  APPWRITE_PROJECT_ID = pickValidAppwriteValue(
    DEFAULT_APPWRITE_PROJECT_ID,
    stored.projectId,
    import.meta.env.VITE_APPWRITE_PROJECT_ID
  );
  APPWRITE_DATABASE_ID = pickValidAppwriteValue(
    DEFAULT_APPWRITE_DATABASE_ID,
    stored.databaseId,
    import.meta.env.VITE_APPWRITE_DATABASE_ID
  );
  APPWRITE_COLLECTION_ID = pickValidAppwriteValue(
    DEFAULT_APPWRITE_COLLECTION_ID,
    stored.collectionId,
    import.meta.env.VITE_APPWRITE_COLLECTION_ID
  );
  APPWRITE_BUCKET_ID = pickValidAppwriteValue(
    DEFAULT_APPWRITE_BUCKET_ID,
    stored.bucketId,
    import.meta.env.VITE_APPWRITE_BUCKET_ID
  );

  const effectiveRestEndpoint = getEffectiveClientEndpoint();
  try {
    client.setEndpoint(effectiveRestEndpoint).setProject(APPWRITE_PROJECT_ID);
  } catch {
    client.setEndpoint(DEFAULT_APPWRITE_ENDPOINT).setProject(DEFAULT_APPWRITE_PROJECT_ID);
  }
  try {
    realtimeClient.setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID);
  } catch {
    realtimeClient.setEndpoint(DEFAULT_APPWRITE_ENDPOINT).setProject(DEFAULT_APPWRITE_PROJECT_ID);
  }
};

export const realtimeClient = new Client();

let usingSameOriginProxy = false;

const shouldPreferSameOriginProxy = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return (
    host.endsWith('.run.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.netlify.live') ||
    usingSameOriginProxy
  );
};

const getEffectiveClientEndpoint = (): string => {
  if (typeof window !== 'undefined' && shouldPreferSameOriginProxy()) {
    return `${window.location.origin}/api/appwrite/v1`;
  }
  return APPWRITE_ENDPOINT;
};

const isNetworkOrCorsError = (err: unknown): boolean => {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('unknown_origin') ||
    msg.includes('invalid origin')
  );
};

let sessionAttempted = false;
let sessionVerifiedAt = 0;
const SESSION_VERIFY_TTL_MS = 5 * 60_000;

const switchToSameOriginAppwriteProxy = (): boolean => {
  if (typeof window === 'undefined' || usingSameOriginProxy) return false;
  usingSameOriginProxy = true;
  sessionAttempted = false;
  sessionVerifiedAt = 0;
  try {
    client.setEndpoint(`${window.location.origin}/api/appwrite/v1`).setProject(APPWRITE_PROJECT_ID);
    return true;
  } catch {
    return false;
  }
};

refreshAppwriteRuntimeBindings();

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
export const realtime = new Realtime(realtimeClient);
export { ID, Query };

export const isAppwriteDatabaseConfigured = (): boolean =>
  !isPlaceholderId(APPWRITE_DATABASE_ID) && !isPlaceholderId(APPWRITE_COLLECTION_ID);

export const isAppwriteBucketConfigured = (): boolean =>
  !isPlaceholderId(APPWRITE_BUCKET_ID);

export const getMissingAppwriteConfigMessage = (): string => {
  const missingDb = isPlaceholderId(APPWRITE_DATABASE_ID);
  const missingCol = isPlaceholderId(APPWRITE_COLLECTION_ID);
  if (missingDb && missingCol) {
    return 'የAppwrite Database ID እና Collection ID ገና አልተሞሉም። ከመስመር ውጭ በLocal Storage እየሰራ ነው፤ በ"ዳታቤዝ & JSON" ውስጥ መሙላት ይችላሉ።';
  }
  if (missingDb) {
    return 'የAppwrite Database ID ገና አልተሞላም። ከመስመር ውጭ በLocal Storage እየሰራ ነው፤ በ"ዳታቤዝ & JSON" ውስጥ ያስገቡት።';
  }
  if (missingCol) {
    return `የAppwrite Collection / Table ID ገና አልተሞላም (Database ID: ${APPWRITE_DATABASE_ID} ተዘጋጅቷል)። በ"ዳታቤዝ & JSON" ውስጥ Collection ID ያስገቡ።`;
  }
  return '';
};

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
  id: APPWRITE_PROJECT_ID,
  endpoint: APPWRITE_ENDPOINT,
  databaseId: APPWRITE_DATABASE_ID,
  collectionId: APPWRITE_COLLECTION_ID,
  bucketId: APPWRITE_BUCKET_ID,
  label: `${APPWRITE_PROJECT_ID} (የቤተክርስቲያን ዋና Appwrite Cloud ዳታቤዝ)`,
  configured: isAppwriteDatabaseConfigured(),
  bucketConfigured: isAppwriteBucketConfigured()
});

// ============================================================================
// APPWRITE AUTHENTICATION / SESSION HELPERS
// ============================================================================
export const getCurrentAppwriteUser = async () => {
  try {
    return await account.get();
  } catch {
    return null;
  }
};

export const ensureAppwriteSession = async (forceRefresh = false): Promise<boolean> => {
  const now = Date.now();
  if (!forceRefresh && sessionVerifiedAt > 0 && now - sessionVerifiedAt < SESSION_VERIFY_TTL_MS) {
    return true;
  }

  const withAuthTimeout = <T>(p: Promise<T>): Promise<T> =>
    Promise.race([
      p,
      new Promise<T>((_, reject) => setTimeout(() => reject(new Error('auth_timeout')), 10_000))
    ]);

  try {
    await withAuthTimeout(account.get());
    sessionVerifiedAt = Date.now();
    return true;
  } catch (getErr) {
    if (isNetworkOrCorsError(getErr) && switchToSameOriginAppwriteProxy()) {
      try {
        await withAuthTimeout(account.get());
        sessionVerifiedAt = Date.now();
        return true;
      } catch {
        // continue to createAnonymousSession via proxy
      }
    }
    if (sessionAttempted && !forceRefresh) return false;
    sessionAttempted = true;
    try {
      await withAuthTimeout(account.createAnonymousSession());
      sessionVerifiedAt = Date.now();
      return true;
    } catch (anonErr) {
      if (isNetworkOrCorsError(anonErr) && switchToSameOriginAppwriteProxy()) {
        try {
          await withAuthTimeout(account.createAnonymousSession());
          sessionVerifiedAt = Date.now();
          return true;
        } catch {
          return false;
        }
      }
      // Anonymous auth may be disabled if Collection permissions use Role: Any
      return false;
    }
  }
};

export const signInAppwriteEmail = async (email: string, password: string) => {
  const session = await account.createEmailPasswordSession(email, password);
  sessionVerifiedAt = Date.now();
  return session;
};

export const signOutAppwriteSession = async () => {
  sessionVerifiedAt = 0;
  sessionAttempted = false;
  try {
    await account.deleteSession('current');
  } catch {
    // ignore if no active Appwrite session
  }
};

// ============================================================================
// LOCAL STORAGE & DATA NORMALIZATION
// ============================================================================
const LOCAL_STORAGE_KEY = 'birbir_khc_local_data';
const BACKUP_STORAGE_KEY = 'birbir_khc_safety_backup';
const LOCAL_MUTATION_TS_KEY = 'birbir_khc_local_mutation_ts';
const CLOUD_SYNCED_TS_KEY = 'birbir_khc_cloud_synced_ts';
const APP_SNAPSHOT_IDB_NAME = 'birbir_khc_app_snapshot_db';
const APP_SNAPSHOT_IDB_STORE = 'snapshots';
const APP_SNAPSHOT_IDB_KEY = 'primary_app_data';
const DB_KEY = 'kaleheywet_data';
const MAX_DOC_UTF8_BYTES = 52_000;
const CHUNK_SLICE_UTF8_BYTES = 45_000;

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
        const db = req.result;
        if (!db.objectStoreNames.contains(APP_SNAPSHOT_IDB_STORE)) {
          db.createObjectStore(APP_SNAPSHOT_IDB_STORE);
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
  const db = await openAppSnapshotDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(APP_SNAPSHOT_IDB_STORE, 'readwrite');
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
  const db = await openAppSnapshotDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(APP_SNAPSHOT_IDB_STORE, 'readonly');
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

// Strip only large inline dataUrl thumbnails (> 4KB) when building emergency localStorage fallback
// (Full data is preserved intact in IndexedDB + Appwrite + memory).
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

      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (
            k &&
            k !== LOCAL_STORAGE_KEY &&
            !legacyKeys.includes(k) &&
            (k.includes('birbir') || k.includes('kale') || k.includes('backup') || k.includes('student'))
          ) {
            const item = localStorage.getItem(k);
            if (item) {
              try {
                const parsed = JSON.parse(item);
                if (parsed && typeof parsed === 'object' && (parsed.students || parsed.teachers)) {
                  candidates.push(parsed);
                }
              } catch {}
            }
          }
        }
      } catch {}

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

    // Always store full untruncated snapshot in IndexedDB (no 5MB localStorage quota wall)
    void writeAppSnapshotToIdb(sanitized, savedAt);

    const jsonStr = JSON.stringify(sanitized);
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
  } catch (e) {
    console.error('Error saving to localStorage', e);
  }
};

// ============================================================================
// APPWRITE DIAGNOSTICS & SAFE ERROR CLASSIFICATION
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
  status: isAppwriteDatabaseConfigured() ? 'offline' : 'not_configured',
  projectId: APPWRITE_PROJECT_ID,
  projectLabel: `${APPWRITE_PROJECT_ID} (Appwrite Cloud)`,
  totalStudentsLocal: 0,
  errorMessage: isAppwriteDatabaseConfigured() ? undefined : getMissingAppwriteConfigMessage()
};

export const CLIENT_SESSION_ID = `client_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

const classifyAppwriteError = (
  err: unknown
): { diagStatus: SyncDiagnosticInfo['status']; message: string } => {
  if (err instanceof AppwriteException) {
    const code = Number(err.code || 0);
    const type = String(err.type || '');
    const msg = String(err.message || '');

    if (code === 401 || code === 403 || type.includes('unauthorized') || msg.toLowerCase().includes('permission')) {
      return {
        diagStatus: 'permission_denied',
        message:
          'የAppwrite Collection ፍቃድ አልተከፈተም (Permission Denied)። እባክዎ በAppwrite Console -> Database -> Collection -> Settings -> Permissions ውስጥ Create/Read/Update ፍቃድ ይስጡ።'
      };
    }
    if (type === 'database_not_found' || type === 'collection_not_found') {
      return {
        diagStatus: 'not_configured',
        message:
          `የAppwrite Database (${APPWRITE_DATABASE_ID}) ወይም Collection (${APPWRITE_COLLECTION_ID}) በConsole ውስጥ አልተገኘም።`
      };
    }
    if (type === 'document_invalid_structure' || msg.toLowerCase().includes('attribute')) {
      return {
        diagStatus: 'error',
        message:
          'በAppwrite Collection ውስጥ "payload" (String), "clientId" (String), እና "updatedAt" (String) Attributes መፈጠራቸውን ያረጋግጡ።'
      };
    }
    return {
      diagStatus: 'offline',
      message: msg || `Appwrite error (${code || 'network'})`
    };
  }
  const rawMsg = err instanceof Error ? err.message : String(err || 'Network error');
  if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('unauthorized')) {
    return {
      diagStatus: 'permission_denied',
      message:
        'የAppwrite Collection ፍቃድ አልተከፈተም። እባክዎ በAppwrite Console ውስጥ Read/Create/Update permissions ይክፈቱ።'
    };
  }
  if (isNetworkOrCorsError(err)) {
    const hostHint =
      typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
    return {
      diagStatus: 'offline',
      message: `የAppwrite ግንኙነት አልተሳካም (Failed to fetch)። በAppwrite Console -> Add Platform -> Web ውስጥ "${hostHint}" መጨመሩን ወይም ኢንተርኔትዎን ያረጋግጡ።`
    };
  }
  return { diagStatus: 'offline', message: rawMsg };
};

const stripUndefinedForAppwrite = <T>(obj: T): T => {
  return JSON.parse(JSON.stringify(obj));
};

// ============================================================================
// APPWRITE DATABASE DOCUMENT READ / WRITE (SCHEMA-ADAPTIVE + UTF-8 CHUNKING)
// ============================================================================
type AppwriteDocSchemaMode = 'auto' | 'payload' | 'birbir_church1';
let activeDocSchemaMode: AppwriteDocSchemaMode = 'auto';

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

const getUtf8ByteLength = (str: string): number => {
  if (utf8Encoder) return utf8Encoder.encode(str).length;
  return str.length * 3;
};

const splitStringByUtf8Bytes = (str: string, maxBytes: number): string[] => {
  if (!str) return [''];
  if (getUtf8ByteLength(str) <= maxBytes) return [str];

  const chunks: string[] = [];
  let startIdx = 0;
  let currentBytes = 0;

  for (let i = 0; i < str.length; ) {
    const cp = str.codePointAt(i) ?? 0;
    const charLen = cp > 0xffff ? 2 : 1;
    const cpBytes = cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;

    if (currentBytes + cpBytes > maxBytes && i > startIdx) {
      chunks.push(str.slice(startIdx, i));
      startIdx = i;
      currentBytes = 0;
    }

    currentBytes += cpBytes;
    i += charLen;
  }

  if (startIdx < str.length) {
    chunks.push(str.slice(startIdx));
  }
  return chunks;
};

const detectDocSchemaFromSnapshot = (docData: any): void => {
  if (!docData || typeof docData !== 'object') return;
  if ('Birbir_Church1' in docData && !('payload' in docData)) {
    activeDocSchemaMode = 'birbir_church1';
  } else if ('payload' in docData) {
    activeDocSchemaMode = 'payload';
  }
};

const parseDocumentPayload = (docData: any): any | null => {
  if (!docData || typeof docData !== 'object') return null;
  detectDocSchemaFromSnapshot(docData);

  const candidateFields: string[] = [];
  if (typeof docData.payload === 'string' && docData.payload.trim().length > 0) {
    candidateFields.push(docData.payload);
  }
  if (typeof docData.Birbir_Church1 === 'string' && docData.Birbir_Church1.trim().length > 0) {
    candidateFields.push(docData.Birbir_Church1);
  }
  for (const [key, val] of Object.entries(docData)) {
    if (!key.startsWith('$') && key !== 'payload' && key !== 'Birbir_Church1' && typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        candidateFields.push(trimmed);
      }
    }
  }

  for (const raw of candidateFields) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (!parsed._syncMeta && docData.clientId) {
          parsed._syncMeta = { clientId: docData.clientId, timestamp: Date.now() };
        }
        return parsed;
      }
    } catch {
      // try next field
    }
  }

  if (hasRecognizableAppFields(docData)) {
    return docData;
  }
  return null;
};

const buildDocumentBodyForMode = (
  mode: Exclude<AppwriteDocSchemaMode, 'auto'>,
  payloadStr: string,
  clientId: string
): Record<string, any> => {
  if (mode === 'birbir_church1') {
    return {
      Birbir_Church1: payloadStr
    };
  }
  return {
    payload: payloadStr,
    clientId,
    updatedAt: new Date().toISOString()
  };
};

const createDocumentWithBestPermissions = async (
  documentId: string,
  body: Record<string, any>
): Promise<void> => {
  const sharedPerms = [
    Permission.read(Role.any()),
    Permission.update(Role.any()),
    Permission.read(Role.users()),
    Permission.update(Role.users())
  ];
  try {
    await databases.createDocument(
      APPWRITE_DATABASE_ID,
      APPWRITE_COLLECTION_ID,
      documentId,
      body,
      sharedPerms
    );
  } catch (err) {
    // If collection rejects custom document permissions, fall back to collection defaults
    if (err instanceof AppwriteException && err.code === 400) {
      const msg = String(err.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('role')) {
        await databases.createDocument(APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID, documentId, body);
        return;
      }
    }
    throw err;
  }
};

const upsertWithMode = async (
  documentId: string,
  mode: Exclude<AppwriteDocSchemaMode, 'auto'>,
  payloadStr: string,
  clientId: string
): Promise<void> => {
  const body = buildDocumentBodyForMode(mode, payloadStr, clientId);
  try {
    await databases.updateDocument(
      APPWRITE_DATABASE_ID,
      APPWRITE_COLLECTION_ID,
      documentId,
      body
    );
  } catch (err) {
    if (err instanceof AppwriteException && err.code === 404 && err.type === 'document_not_found') {
      await createDocumentWithBestPermissions(documentId, body);
      return;
    }
    throw err;
  }
};

const upsertAppwriteDocument = async (
  documentId: string,
  payloadStr: string,
  clientId: string
): Promise<void> => {
  const primaryMode: Exclude<AppwriteDocSchemaMode, 'auto'> =
    activeDocSchemaMode === 'birbir_church1' ? 'birbir_church1' : 'payload';

  const runUpsert = async () => {
    try {
      await upsertWithMode(documentId, primaryMode, payloadStr, clientId);
    } catch (err) {
      if (
        err instanceof AppwriteException &&
        err.code === 400 &&
        (err.type === 'document_invalid_structure' || String(err.message || '').toLowerCase().includes('unknown attribute'))
      ) {
        const altMode: Exclude<AppwriteDocSchemaMode, 'auto'> =
          primaryMode === 'payload' ? 'birbir_church1' : 'payload';
        activeDocSchemaMode = altMode;
        await upsertWithMode(documentId, altMode, payloadStr, clientId);
        return;
      }
      throw err;
    }
  };

  try {
    await runUpsert();
  } catch (err) {
    if (err instanceof AppwriteException && err.code === 401) {
      sessionVerifiedAt = 0;
      sessionAttempted = false;
      const refreshed = await ensureAppwriteSession(true);
      if (refreshed) {
        await runUpsert();
        return;
      }
    }
    throw err;
  }
};

const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const sub = bytes.subarray(i, i + CHUNK);
    binary += String.fromCharCode(...sub);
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
      // Consume readable concurrently BEFORE writing so large payloads (> stream highWaterMark) never deadlock
      const outPromise = new Response(cs.readable).arrayBuffer();
      const writer = cs.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      const outBuf = await outPromise;
      return new Uint8Array(outBuf);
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
    // Consume readable concurrently BEFORE writing so decompressed outputs (> stream highWaterMark) never deadlock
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

let lastUploadedBucketSnapshotId: string | null = null;
const lastSyncedGzipSliceHashes = new Map<string, string>();
let lastSyncedRawSliceCount = 0;

const fetchChunkDocumentsInBatches = async (
  prefix: string,
  count: number,
  batchSize = 12
): Promise<Array<any | null>> => {
  const results: Array<any | null> = [];
  for (let i = 0; i < count; i += batchSize) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(batchSize, count - i) }, (_, offset) =>
        databases
          .getDocument(APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID, `${prefix}${i + offset}`)
          .catch(() => null)
      )
    );
    results.push(...batch);
  }
  return results;
};

const uploadBucketSnapshotFile = async (
  bytes: Uint8Array,
  compressed: 'gzip' | 'none'
): Promise<string> => {
  const fileId = `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const fileName = compressed === 'gzip' ? 'kaleheywet_snapshot.json.gz' : 'kaleheywet_snapshot.json';
  const mimeType = compressed === 'gzip' ? 'application/gzip' : 'application/json';
  const file = new File([copy.buffer], fileName, { type: mimeType });
  const perms = [
    Permission.read(Role.any()),
    Permission.delete(Role.any()),
    Permission.read(Role.users()),
    Permission.delete(Role.users())
  ];
  try {
    await storage.createFile(APPWRITE_BUCKET_ID, fileId, file, perms);
  } catch (err) {
    if (err instanceof AppwriteException && err.code === 400) {
      const msg = String(err.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('role')) {
        await storage.createFile(APPWRITE_BUCKET_ID, fileId, file);
        return fileId;
      }
    }
    throw err;
  }
  return fileId;
};

const writeAppDataToAppwrite = async (payload: any): Promise<void> => {
  const clientId = String(payload?._syncMeta?.clientId || CLIENT_SESSION_ID);
  const fullSerialized = JSON.stringify({ ...payload, _membersChunkCount: 0 });
  const totalBytes = getUtf8ByteLength(fullSerialized);

  if (totalBytes <= MAX_DOC_UTF8_BYTES) {
    await upsertAppwriteDocument(DB_KEY, fullSerialized, clientId);
    return;
  }

  // Primary ultra-fast path: upload ONE gzipped snapshot file to Appwrite Storage Bucket (~0.47 MB instead of 4.16 MB)
  const { bytes: gzBytes, compressed } = await gzipTextToUint8Array(fullSerialized);
  if (isAppwriteBucketConfigured()) {
    try {
      const newFileId = await Promise.race([
        uploadBucketSnapshotFile(gzBytes, compressed),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('bucket_upload_timeout')), 28_000)
        )
      ]);
      const manifestStr = JSON.stringify({
        __bucketSnapshot: true,
        fileId: newFileId,
        compressed,
        totalBytes,
        _syncMeta: payload._syncMeta || null
      });
      await upsertAppwriteDocument(DB_KEY, manifestStr, clientId);

      const previousFileId = lastUploadedBucketSnapshotId;
      lastUploadedBucketSnapshotId = newFileId;
      if (previousFileId && previousFileId !== newFileId) {
        void storage.deleteFile(APPWRITE_BUCKET_ID, previousFileId).catch(() => {});
      }
      return;
    } catch (bucketErr) {
      console.warn('Bucket snapshot fallback to compressed DB chunks:', bucketErr);
    }
  }

  // Fallback path: gzip+base64 chunks (~14 chunks vs 93) with slice hash diffing so only changed chunks upload
  if (compressed === 'gzip') {
    const b64 = uint8ArrayToBase64(gzBytes);
    const slices = splitStringByUtf8Bytes(b64, CHUNK_SLICE_UTF8_BYTES);
    const dirtyIndices: number[] = [];
    const nextHashes = new Map<string, string>();
    const forceAll = slices.length !== lastSyncedRawSliceCount;

    slices.forEach((slice, idx) => {
      const docId = `${DB_KEY}_g_${idx}`;
      const h = fastHashString(slice);
      nextHashes.set(docId, h);
      if (forceAll || lastSyncedGzipSliceHashes.get(docId) !== h) {
        dirtyIndices.push(idx);
      }
    });

    const BATCH_SIZE = 8;
    for (let i = 0; i < dirtyIndices.length; i += BATCH_SIZE) {
      const batch = dirtyIndices.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map((idx) =>
          upsertAppwriteDocument(
            `${DB_KEY}_g_${idx}`,
            JSON.stringify({ __chunkIdx: idx, data: slices[idx] }),
            clientId
          )
        )
      );
    }

    const manifestStr = JSON.stringify({
      __gzipChunkedPayload: true,
      chunkCount: slices.length,
      totalBytes,
      _syncMeta: payload._syncMeta || null
    });
    await upsertAppwriteDocument(DB_KEY, manifestStr, clientId);
    lastSyncedRawSliceCount = slices.length;
    lastSyncedGzipSliceHashes.clear();
    nextHashes.forEach((v, k) => lastSyncedGzipSliceHashes.set(k, v));
    return;
  }

  // Plain UTF-8 byte-safe chunking fallback
  const slices = splitStringByUtf8Bytes(fullSerialized, CHUNK_SLICE_UTF8_BYTES);
  const BATCH_SIZE = 8;
  for (let i = 0; i < slices.length; i += BATCH_SIZE) {
    const batch = slices.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((slice, offset) =>
        upsertAppwriteDocument(
          `${DB_KEY}_p_${i + offset}`,
          JSON.stringify({ __chunkIdx: i + offset, data: slice }),
          clientId
        )
      )
    );
  }

  const manifestStr = JSON.stringify({
    __chunkedPayload: true,
    chunkCount: slices.length,
    totalBytes,
    _syncMeta: payload._syncMeta || null
  });
  await upsertAppwriteDocument(DB_KEY, manifestStr, clientId);
};

const isUnresolvedManifestPayload = (obj: any): boolean =>
  Boolean(
    obj &&
      typeof obj === 'object' &&
      (obj.__bucketSnapshot === true ||
        obj.__gzipChunkedPayload === true ||
        obj.__chunkedPayload === true)
  );

const downloadBucketSnapshotJson = async (fileId: string, compressed?: string): Promise<any | null> => {
  if (!isAppwriteBucketConfigured() || !fileId) return null;
  const doFetch = async (): Promise<Response> => {
    const endpoint = getEffectiveClientEndpoint();
    const url = `${endpoint}/storage/buckets/${encodeURIComponent(
      APPWRITE_BUCKET_ID
    )}/files/${encodeURIComponent(fileId)}/download`;
    const headers: Record<string, string> = {
      'X-Appwrite-Project': APPWRITE_PROJECT_ID
    };
    if (typeof window !== 'undefined' && window.localStorage) {
      const cookieFallback = window.localStorage.getItem('cookieFallback');
      if (cookieFallback) {
        headers['X-Fallback-Cookies'] = cookieFallback;
      }
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 20_000) : null;
    try {
      return await fetch(url, {
        headers,
        credentials: 'include',
        signal: controller?.signal
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let resp: Response;
  try {
    resp = await doFetch();
  } catch (err) {
    if (isNetworkOrCorsError(err) && switchToSameOriginAppwriteProxy()) {
      await ensureAppwriteSession(true);
      resp = await doFetch();
    } else {
      throw err;
    }
  }
  if (!resp.ok) return null;
  const buf = new Uint8Array(await resp.arrayBuffer());
  const text = await gunzipUint8ArrayToText(buf, compressed);
  if (text.trim().startsWith('{')) {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      lastUploadedBucketSnapshotId = fileId;
      return parsed;
    }
  }
  return null;
};

const readChunksFromAppwrite = async (parsedMain: any): Promise<any | null> => {
  // 1. Storage Bucket Snapshot (fast single-file read)
  if (parsedMain?.__bucketSnapshot === true && typeof parsedMain?.fileId === 'string') {
    const snap = await downloadBucketSnapshotJson(parsedMain.fileId, parsedMain.compressed).catch(() => null);
    if (snap) return snap;
    return null;
  }

  // 2. Gzip+Base64 chunked DB payload
  const gzipCount = Number(parsedMain?.__gzipChunkCount || parsedMain?.chunkCount || 0);
  if (parsedMain?.__gzipChunkedPayload === true && gzipCount > 0) {
    const partDocs = await fetchChunkDocumentsInBatches(`${DB_KEY}_g_`, gzipCount, 12);
    const b64 = partDocs
      .map((docSnap) => {
        if (!docSnap) return '';
        const parsedPart = parseDocumentPayload(docSnap);
        return typeof parsedPart?.data === 'string' ? parsedPart.data : '';
      })
      .join('');
    if (b64) {
      try {
        const text = await gunzipUint8ArrayToText(base64ToUint8Array(b64), 'gzip');
        const reassembled = JSON.parse(text);
        if (reassembled && typeof reassembled === 'object') {
          return reassembled;
        }
      } catch {
        // fall through
      }
    }
    return null;
  }

  // 3. Reassemble universal UTF-8 byte-chunked payload if present (batched 12 at a time)
  const envelopeCount = Number(parsedMain?.__chunkCount || parsedMain?.chunkCount || 0);
  if (parsedMain?.__chunkedPayload === true && envelopeCount > 0) {
    const partDocs = await fetchChunkDocumentsInBatches(`${DB_KEY}_p_`, envelopeCount, 12);
    const joined = partDocs
      .map((docSnap) => {
        if (!docSnap) return '';
        const parsedPart = parseDocumentPayload(docSnap);
        return typeof parsedPart?.data === 'string' ? parsedPart.data : '';
      })
      .join('');
    if (joined.trim().startsWith('{')) {
      try {
        const reassembled = JSON.parse(joined);
        if (reassembled && typeof reassembled === 'object') {
          return reassembled;
        }
      } catch {
        // fall through
      }
    }
    return null;
  }

  // 4. Legacy churchMembers chunking compatibility
  const chunkCount = Number(parsedMain?._membersChunkCount || 0);
  if (chunkCount <= 0) return parsedMain;

  const chunkDocs = await fetchChunkDocumentsInBatches(`${DB_KEY}_m_`, chunkCount, 12);

  const reassembledMembers: any[] = [];
  chunkDocs.forEach((docSnap) => {
    if (!docSnap) return;
    const parsedChunk = parseDocumentPayload(docSnap);
    if (Array.isArray(parsedChunk?.members)) {
      reassembledMembers.push(...parsedChunk.members);
    }
  });

  return {
    ...parsedMain,
    churchMembers: reassembledMembers
  };
};

let activeSubscriptionHooks: {
  onData: (data: AppData) => void;
  onStatusChange: (status: 'connected' | 'saving' | 'offline' | 'error', diag?: SyncDiagnosticInfo) => void;
} | null = null;
let activeSubscriptionCleanup: (() => void) | null = null;

const startAppwriteSubscription = (
  onData: (data: AppData) => void,
  onStatusChange: (status: 'connected' | 'saving' | 'offline' | 'error', diag?: SyncDiagnosticInfo) => void
): (() => void) => {
  let currentLocalSnapshot: AppData = loadStoredLocalData();
  const initialLocal = currentLocalSnapshot;
  onData(initialLocal);

  const profile = getActiveProjectProfile();
  let disposed = false;
  let activeSub: RealtimeSubscription | null = null;

  if (!isAppwriteDatabaseConfigured()) {
    currentDiagnostic = {
      status: 'not_configured',
      projectId: profile.id,
      projectLabel: profile.label,
      totalStudentsLocal: countStudentsInData(initialLocal),
      errorMessage: getMissingAppwriteConfigMessage()
    };
    onStatusChange('offline', currentDiagnostic);
    return () => {
      disposed = true;
    };
  }

  const shouldProtectLocalOverRemote = (remoteVal: any): boolean => {
    if (hasUnsyncedLocalChanges()) return true;
    const remoteTs = Number(remoteVal?._syncMeta?.timestamp || 0);
    const localMutationTs = getLocalMutationTs();
    if (localMutationTs > 0 && remoteTs > 0 && localMutationTs > remoteTs + 1500) {
      return true;
    }
    return false;
  };

  const handleRemoteData = (val: any) => {
    if (!val || typeof val !== 'object' || disposed) return;

    if (val._syncMeta && val._syncMeta.clientId === CLIENT_SESSION_ID) {
      currentDiagnostic = {
        status: 'connected',
        projectId: profile.id,
        projectLabel: profile.label,
        lastSyncTime: new Date().toLocaleTimeString('am-ET'),
        totalStudentsLocal: countStudentsInData(loadStoredLocalData())
      };
      onStatusChange('connected', currentDiagnostic);
      return;
    }

    const currentLocal = loadStoredLocalData();

    // Critical guard: never let an older cloud snapshot wipe out unsynced or newer local saves
    if (shouldProtectLocalOverRemote(val)) {
      currentDiagnostic = {
        status: 'connected',
        projectId: profile.id,
        projectLabel: profile.label,
        lastSyncTime: new Date().toLocaleTimeString('am-ET'),
        totalStudentsLocal: countStudentsInData(currentLocal)
      };
      onStatusChange('connected', currentDiagnostic);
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

    const mergedDepartmentData: AppData['departmentData'] = {
      ...(currentLocal.departmentData || {}),
      ...(val.departmentData && typeof val.departmentData === 'object' ? val.departmentData : {})
    };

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
        val.churchChildren && val.churchChildren.length > 0
          ? val.churchChildren
          : currentLocal.churchChildren || [],
      churchMembers:
        val.churchMembers && val.churchMembers.length > 0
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
    const remoteTs = Number(val?._syncMeta?.timestamp || Date.now());
    markCloudSynced(remoteTs);
    saveToLocalStorage(sanitizedMerged, { fromRemote: true, remoteTimestamp: remoteTs });
    currentLocalSnapshot = sanitizedMerged;
    onData(sanitizedMerged);

    currentDiagnostic = {
      status: 'connected',
      projectId: profile.id,
      projectLabel: profile.label,
      lastSyncTime: new Date().toLocaleTimeString('am-ET'),
      totalStudentsLocal: countStudentsInData(sanitizedMerged)
    };
    onStatusChange('connected', currentDiagnostic);
  };

  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let lastSeenDocUpdatedAt = '';
  let lastSeenSyncStamp = '';
  let consecutivePollFailures = 0;

  const isMissingTableOrDbError = (err: unknown): boolean =>
    err instanceof AppwriteException &&
    (err.type === 'database_not_found' || err.type === 'collection_not_found');

  const recoverDefaultIdsIfStaleOverride = (): boolean => {
    if (
      APPWRITE_DATABASE_ID !== DEFAULT_APPWRITE_DATABASE_ID ||
      APPWRITE_COLLECTION_ID !== DEFAULT_APPWRITE_COLLECTION_ID ||
      APPWRITE_PROJECT_ID !== DEFAULT_APPWRITE_PROJECT_ID
    ) {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
        } catch {
          // ignore storage failure
        }
      }
      refreshAppwriteRuntimeBindings();
      return true;
    }
    return false;
  };

  const fetchLatestRemoteDocument = async () => {
    try {
      return await databases.getDocument(
        APPWRITE_DATABASE_ID,
        APPWRITE_COLLECTION_ID,
        DB_KEY
      );
    } catch (err) {
      if (isMissingTableOrDbError(err) && recoverDefaultIdsIfStaleOverride()) {
        return databases.getDocument(
          APPWRITE_DATABASE_ID,
          APPWRITE_COLLECTION_ID,
          DB_KEY
        );
      }
      if (isNetworkOrCorsError(err) && switchToSameOriginAppwriteProxy()) {
        await ensureAppwriteSession();
        return databases.getDocument(
          APPWRITE_DATABASE_ID,
          APPWRITE_COLLECTION_ID,
          DB_KEY
        );
      }
      throw err;
    }
  };

  const getRemoteStamp = (docSnap: any, parsed: any): string => {
    const docUpdated = typeof docSnap?.$updatedAt === 'string' ? docSnap.$updatedAt : '';
    const fileId = typeof parsed?.fileId === 'string' ? parsed.fileId : '';
    const ts = parsed?._syncMeta?.timestamp ? String(parsed._syncMeta.timestamp) : '';
    return `${docUpdated}|${fileId}|${ts}`;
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

  const pollOnce = async () => {
    if (disposed || activeAppwriteSyncPromise) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      const docSnap = await fetchLatestRemoteDocument();
      if (disposed) return;
      consecutivePollFailures = 0;

      const parsed = parseDocumentPayload(docSnap);
      if (!parsed) {
        if (currentDiagnostic.status !== 'connected') {
          markConnectedStatus();
        }
        return;
      }

      const nextStamp = getRemoteStamp(docSnap, parsed);
      if (nextStamp && nextStamp === lastSeenSyncStamp) {
        if (currentDiagnostic.status !== 'connected') {
          markConnectedStatus();
        }
        return;
      }

      // Skip overwriting local edits if this pointer came from our own tab session
      if (parsed?._syncMeta?.clientId === CLIENT_SESSION_ID) {
        lastSeenSyncStamp = nextStamp;
        lastSeenDocUpdatedAt = String(docSnap?.$updatedAt || '');
        markConnectedStatus();
        return;
      }

      const fullData = await readChunksFromAppwrite(parsed).catch(() => null);
      if (disposed) return;
      if (fullData && !isUnresolvedManifestPayload(fullData)) {
        lastSeenSyncStamp = nextStamp;
        lastSeenDocUpdatedAt = String(docSnap?.$updatedAt || '');
        handleRemoteData(fullData);
      } else if (currentDiagnostic.status !== 'connected') {
        markConnectedStatus();
      }
    } catch {
      consecutivePollFailures += 1;
      // Only mark offline if 2 consecutive background checks fail (avoids status flapping on transient blips)
      if (consecutivePollFailures >= 2 && currentDiagnostic.status !== 'offline' && !disposed) {
        currentDiagnostic = {
          ...currentDiagnostic,
          status: 'offline',
          totalStudentsLocal: countStudentsInData(loadStoredLocalData())
        };
        onStatusChange('offline', currentDiagnostic);
      }
    }
  };

  const handleOnlineOrVisible = () => {
    if (disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    void pollOnce();
  };

  const bootstrapAndSubscribe = async () => {
    // 1. Hydrate full snapshot from IndexedDB first (protects against 5MB localStorage limits)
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

    await ensureAppwriteSession();
    if (disposed) return;

    try {
      const docSnap = await fetchLatestRemoteDocument();
      if (disposed) return;
      consecutivePollFailures = 0;
      const parsed = parseDocumentPayload(docSnap);
      if (parsed) {
        const nextStamp = getRemoteStamp(docSnap, parsed);
        const fullData = await readChunksFromAppwrite(parsed).catch(() => null);
        if (disposed) return;
        if (fullData && !isUnresolvedManifestPayload(fullData)) {
          lastSeenSyncStamp = nextStamp;
          lastSeenDocUpdatedAt = String(docSnap?.$updatedAt || '');
          if (shouldProtectLocalOverRemote(fullData)) {
            markConnectedStatus(currentLocalSnapshot);
            void syncAppDataToAppwrite(currentLocalSnapshot);
          } else {
            handleRemoteData(fullData);
          }
        } else {
          markConnectedStatus(currentLocalSnapshot);
        }
      } else {
        markConnectedStatus(currentLocalSnapshot);
      }
    } catch (err) {
      if (disposed) return;
      if (err instanceof AppwriteException && err.code === 404 && err.type === 'document_not_found') {
        try {
          await writeAppDataToAppwrite({
            ...currentLocalSnapshot,
            _syncMeta: { clientId: CLIENT_SESSION_ID, timestamp: Date.now() }
          });
          if (disposed) return;
          markConnectedStatus(currentLocalSnapshot);
        } catch (seedErr) {
          if (disposed) return;
          const classified = classifyAppwriteError(seedErr);
          currentDiagnostic = {
            status: classified.diagStatus,
            projectId: profile.id,
            projectLabel: profile.label,
            totalStudentsLocal: countStudentsInData(initialLocal),
            errorMessage: classified.message
          };
          onStatusChange(classified.diagStatus === 'error' ? 'error' : 'offline', currentDiagnostic);
          return;
        }
      } else {
        const classified = classifyAppwriteError(err);
        currentDiagnostic = {
          status: classified.diagStatus,
          projectId: profile.id,
          projectLabel: profile.label,
          totalStudentsLocal: countStudentsInData(initialLocal),
          errorMessage: classified.message
        };
        onStatusChange(classified.diagStatus === 'error' ? 'error' : 'offline', currentDiagnostic);
        if (classified.diagStatus === 'not_configured') return;
      }
    }

    if (disposed) return;
    let realtimeActive = false;

    // On proxied preview/Netlify/Firebase domains, Appwrite WebSocket realtime is often blocked by origin checks
    // and flaps in a reconnect loop. Use clean lightweight $updatedAt delta-polling instead.
    if (!shouldPreferSameOriginProxy()) {
      try {
        const channel = `databases.${APPWRITE_DATABASE_ID}.collections.${APPWRITE_COLLECTION_ID}.documents.${DB_KEY}`;
        const sub = await realtime.subscribe(channel, async (event) => {
          if (disposed) return;
          const payloadDoc = event?.payload;
          const parsed = parseDocumentPayload(payloadDoc);
          if (!parsed) return;
          const nextStamp = getRemoteStamp(payloadDoc, parsed);
          if (nextStamp && nextStamp === lastSeenSyncStamp) return;
          if (parsed?._syncMeta?.clientId === CLIENT_SESSION_ID) {
            lastSeenSyncStamp = nextStamp;
            markConnectedStatus();
            return;
          }
          try {
            const fullData = await readChunksFromAppwrite(parsed);
            if (fullData && !isUnresolvedManifestPayload(fullData)) {
              lastSeenSyncStamp = nextStamp;
              handleRemoteData(fullData);
            }
          } catch {
            // keep local state untouched on transient read error
          }
        });
        if (disposed) {
          void sub.unsubscribe().catch(() => {});
        } else {
          activeSub = sub;
          realtimeActive = true;
        }
      } catch {
        // Realtime WebSocket failures fall back safely to lightweight delta-polling
      }
    }

    if (!realtimeActive && !disposed) {
      pollTimer = setInterval(() => {
        void pollOnce();
      }, 30_000);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnlineOrVisible);
      document.addEventListener('visibilitychange', handleOnlineOrVisible);
    }
  };

  void bootstrapAndSubscribe();

  return () => {
    disposed = true;
    void lastSeenDocUpdatedAt;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnlineOrVisible);
      document.removeEventListener('visibilitychange', handleOnlineOrVisible);
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (activeSub) {
      void activeSub.unsubscribe().catch(() => {});
      activeSub = null;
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
  activeSubscriptionCleanup = startAppwriteSubscription(onData, onStatusChange);

  return () => {
    if (activeSubscriptionCleanup) {
      activeSubscriptionCleanup();
      activeSubscriptionCleanup = null;
    }
    activeSubscriptionHooks = null;
  };
};

export const reconnectAppwriteSync = (): void => {
  if (!activeSubscriptionHooks) return;
  sessionAttempted = false;
  sessionVerifiedAt = 0;
  if (activeSubscriptionCleanup) {
    activeSubscriptionCleanup();
    activeSubscriptionCleanup = null;
  }
  activeSubscriptionCleanup = startAppwriteSubscription(
    activeSubscriptionHooks.onData,
    activeSubscriptionHooks.onStatusChange
  );
};

export const saveAppwriteRuntimeConfig = (next: AppwriteRuntimeConfigInput): AppwriteProjectProfile => {
  const cleanNext: AppwriteRuntimeConfigInput = {
    endpoint: next.endpoint ? normalizeAppwriteEndpoint(next.endpoint) : undefined,
    projectId: stripQuotesAndWhitespace(next.projectId) || undefined,
    databaseId: stripQuotesAndWhitespace(next.databaseId) || undefined,
    collectionId: stripQuotesAndWhitespace(next.collectionId) || undefined,
    bucketId: stripQuotesAndWhitespace(next.bucketId) || undefined
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RUNTIME_CONFIG_STORAGE_KEY, JSON.stringify(cleanNext));
    } catch {
      // ignore storage failure
    }
  }
  refreshAppwriteRuntimeBindings();
  const profile = getActiveProjectProfile();
  currentDiagnostic = {
    status: profile.configured ? 'offline' : 'not_configured',
    projectId: profile.id,
    projectLabel: profile.label,
    totalStudentsLocal: countStudentsInData(loadStoredLocalData()),
    errorMessage: profile.configured ? undefined : getMissingAppwriteConfigMessage()
  };
  reconnectAppwriteSync();
  return profile;
};

export const resetAppwriteRuntimeConfig = (): AppwriteProjectProfile => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  }
  refreshAppwriteRuntimeBindings();
  const profile = getActiveProjectProfile();
  currentDiagnostic = {
    status: profile.configured ? 'offline' : 'not_configured',
    projectId: profile.id,
    projectLabel: profile.label,
    totalStudentsLocal: countStudentsInData(loadStoredLocalData()),
    errorMessage: profile.configured ? undefined : getMissingAppwriteConfigMessage()
  };
  reconnectAppwriteSync();
  return profile;
};

let activeAppwriteSyncPromise: Promise<boolean> | null = null;
let queuedAppwriteSyncData: AppData | null = null;
let lastCompletedSyncFingerprint = '';

const executeSingleAppwriteSync = async (data: AppData): Promise<boolean> => {
  const syncStartMutationTs = getLocalMutationTs();
  saveToLocalStorage(data, { skipSanitize: true, skipDirtyMark: true });

  if (!isAppwriteDatabaseConfigured()) {
    currentDiagnostic = {
      ...currentDiagnostic,
      status: 'not_configured',
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: getMissingAppwriteConfigMessage()
    };
    activeSubscriptionHooks?.onStatusChange('offline', currentDiagnostic);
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

  const fingerprint = fastHashString(JSON.stringify({ ...data, _syncMeta: undefined }));
  if (
    fingerprint === lastCompletedSyncFingerprint &&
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

  try {
    await ensureAppwriteSession();
    const runSyncWithTimeout = async () => {
      await Promise.race([
        writeAppDataToAppwrite(payload),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 60_000))
      ]);
    };

    try {
      await runSyncWithTimeout();
    } catch (firstErr) {
      if (
        firstErr instanceof AppwriteException &&
        (firstErr.type === 'database_not_found' || firstErr.type === 'collection_not_found') &&
        (APPWRITE_DATABASE_ID !== DEFAULT_APPWRITE_DATABASE_ID ||
          APPWRITE_COLLECTION_ID !== DEFAULT_APPWRITE_COLLECTION_ID)
      ) {
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
          } catch {
            // ignore storage failure
          }
        }
        refreshAppwriteRuntimeBindings();
        await ensureAppwriteSession(true);
        await runSyncWithTimeout();
      } else if (isNetworkOrCorsError(firstErr) && switchToSameOriginAppwriteProxy()) {
        await ensureAppwriteSession(true);
        await runSyncWithTimeout();
      } else {
        const errCode = firstErr instanceof AppwriteException ? firstErr.code : 0;
        const msg = (firstErr instanceof Error ? firstErr.message : String(firstErr || '')).toLowerCase();
        const isTransient =
          errCode === 401 ||
          errCode === 429 ||
          errCode >= 500 ||
          isNetworkOrCorsError(firstErr) ||
          msg.includes('timeout') ||
          msg.includes('abort');
        if (isTransient) {
          await new Promise((r) => setTimeout(r, 1200));
          await ensureAppwriteSession(errCode === 401);
          await runSyncWithTimeout();
        } else {
          throw firstErr;
        }
      }
    }

    lastCompletedSyncFingerprint = fingerprint;
    if (!queuedAppwriteSyncData && getLocalMutationTs() <= syncStartMutationTs) {
      markCloudSynced(Math.max(syncTimestamp, syncStartMutationTs));
    }
    currentDiagnostic = {
      ...currentDiagnostic,
      status: 'connected',
      lastSyncTime: new Date().toLocaleTimeString('am-ET'),
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: undefined
    };
    activeSubscriptionHooks?.onStatusChange('connected', currentDiagnostic);
    return true;
  } catch (err) {
    const classified = classifyAppwriteError(err);
    currentDiagnostic = {
      ...currentDiagnostic,
      status: classified.diagStatus,
      totalStudentsLocal: countStudentsInData(data),
      errorMessage: classified.message
    };
    activeSubscriptionHooks?.onStatusChange(classified.diagStatus === 'error' ? 'error' : 'offline', currentDiagnostic);
    console.warn('Appwrite sync note:', classified.message);
    return false;
  }
};

export const syncAppDataToAppwrite = async (data: AppData): Promise<boolean> => {
  saveToLocalStorage(data, { skipSanitize: true, skipDirtyMark: true });

  if (activeAppwriteSyncPromise) {
    queuedAppwriteSyncData = data;
    return activeAppwriteSyncPromise;
  }

  activeAppwriteSyncPromise = (async () => {
    let latestResult = await executeSingleAppwriteSync(data);
    while (queuedAppwriteSyncData) {
      const nextData = queuedAppwriteSyncData;
      queuedAppwriteSyncData = null;
      latestResult = await executeSingleAppwriteSync(nextData);
    }
    return latestResult;
  })().finally(() => {
    activeAppwriteSyncPromise = null;
  });

  return activeAppwriteSyncPromise;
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
