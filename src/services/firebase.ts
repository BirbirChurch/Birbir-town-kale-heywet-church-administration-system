import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

export const FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyBPWS4YnKVBxxTHAsKm8VkH_GQxNgOVZts',
  authDomain: 'birbir-church-administra-f5933.firebaseapp.com',
  projectId: 'birbir-church-administra-f5933',
  storageBucket: 'birbir-church-administra-f5933.firebasestorage.app',
  messagingSenderId: '287208770940',
  appId: '1:287208770940:web:d29ac5faaf3abc82dea8f9'
};

export const FIREBASE_PROJECT_ID = FIREBASE_CONFIG.projectId!;
export const FIREBASE_STORAGE_BUCKET = FIREBASE_CONFIG.storageBucket!;

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(firebaseApp, {
      experimentalAutoDetectLongPolling: true
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(firebaseApp);
export const firebaseStorage = getStorage(firebaseApp);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    const msg = error instanceof Error ? error.message : String(error);
    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('Could not reach Cloud Firestore')
    ) {
      return false;
    }
    // Any server-returned status (e.g. not-found / permission-denied) proves Firestore is reachable
    return true;
  }
}
