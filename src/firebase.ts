import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const MAIN_ADMIN_EMAIL = 'ali.saqib45670@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function emailToSubAdminId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

export function isMainAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === MAIN_ADMIN_EMAIL);
}

export async function fetchSubAdminRecord(
  email: string
): Promise<{ exists: boolean; label?: string; email?: string }> {
  const subDocId = emailToSubAdminId(email);
  const ref = doc(db, 'subAdmins', subDocId);

  // Ensure Firestore receives the fresh verified JWT immediately on brand-new devices
  if (auth.currentUser) {
    await auth.currentUser.getIdToken(true).catch(() => undefined);
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const snap = await getDocFromServer(ref);
      if (snap.exists()) {
        const data = snap.data() as { label?: string; email?: string };
        return { exists: true, label: data.label, email: data.email };
      }
      return { exists: false };
    } catch (err) {
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        continue;
      }
      // Offline fallback to cached read if server is temporarily unreachable
      try {
        const cached = await getDoc(ref);
        if (cached.exists()) {
          const data = cached.data() as { label?: string; email?: string };
          return { exists: true, label: data.label, email: data.email };
        }
        return { exists: false };
      } catch {
        throw err;
      }
    }
  }

  return { exists: false };
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
