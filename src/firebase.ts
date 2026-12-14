import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { SubAdminPermissions } from './types';

export const MAIN_ADMIN_EMAIL = 'ali.saqib45670@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const ADMIN_REDIRECT_PENDING_KEY = 'vynoir_admin_google_redirect_pending';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
export const googleProvider = new GoogleAuthProvider();

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua)) {
    return true;
  }
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth < 900
  );
}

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

export function isMainAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === MAIN_ADMIN_EMAIL);
}

/**
 * Binds the Super Admin's exact Firebase UID immutably into Firestore `/superAdmin/config`
 * on first Super Admin sign-in, and verifies it matches on every subsequent login.
 */
export async function ensureSuperAdminUidBound(
  uid: string,
  email: string
): Promise<{ boundUid: string }> {
  const path = 'superAdmin/config';
  const ref = doc(db, 'superAdmin', 'config');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as { uid?: string };
      if (data.uid && data.uid !== uid) {
        throw new Error('Firebase UID does not match the registered Super Admin UID.');
      }
      return { boundUid: data.uid || uid };
    }

    await setDoc(ref, {
      uid,
      email: email.trim().toLowerCase(),
      boundAt: serverTimestamp(),
    });
    return { boundUid: uid };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface FirestoreSubAdminRecord {
  id: string;
  username: string;
  label: string;
  passwordHash: string;
  permissions: SubAdminPermissions;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Persists a newly created Sub-Admin (with server-generated salted scrypt passwordHash — NEVER plain text)
 * into the Firestore `subAdmins` collection. Strictly authorized to Super Admin UID via firestore.rules.
 */
export async function saveSubAdminToFirestore(
  subAdmin: FirestoreSubAdminRecord,
  superAdminUid: string
): Promise<void> {
  const path = `subAdmins/${subAdmin.id}`;
  try {
    await setDoc(doc(db, 'subAdmins', subAdmin.id), {
      id: subAdmin.id,
      username: subAdmin.username,
      label: subAdmin.label,
      passwordHash: subAdmin.passwordHash,
      permissions: {
        manageProducts: Boolean(subAdmin.permissions.manageProducts),
        viewOrders: Boolean(subAdmin.permissions.viewOrders),
        viewMessages: Boolean(subAdmin.permissions.viewMessages),
        viewAnalytics: Boolean(subAdmin.permissions.viewAnalytics),
      },
      active: Boolean(subAdmin.active),
      addedBy: superAdminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSubAdminInFirestore(
  subAdminId: string,
  updates: {
    label?: string;
    passwordHash?: string;
    permissions?: SubAdminPermissions;
    active?: boolean;
  }
): Promise<void> {
  const path = `subAdmins/${subAdminId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.label === 'string') payload.label = updates.label;
    if (typeof updates.passwordHash === 'string') payload.passwordHash = updates.passwordHash;
    if (updates.permissions) {
      payload.permissions = {
        manageProducts: Boolean(updates.permissions.manageProducts),
        viewOrders: Boolean(updates.permissions.viewOrders),
        viewMessages: Boolean(updates.permissions.viewMessages),
        viewAnalytics: Boolean(updates.permissions.viewAnalytics),
      };
    }
    if (typeof updates.active === 'boolean') payload.active = updates.active;

    await updateDoc(doc(db, 'subAdmins', subAdminId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSubAdminFromFirestore(subAdminId: string): Promise<void> {
  const path = `subAdmins/${subAdminId}`;
  try {
    await deleteDoc(doc(db, 'subAdmins', subAdminId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAllSubAdminsFromFirestore(
  superAdminUid: string
): Promise<FirestoreSubAdminRecord[]> {
  const path = 'subAdmins';
  try {
    const q = query(
      collection(db, 'subAdmins'),
      where('addedBy', '==', superAdminUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Partial<FirestoreSubAdminRecord> & {
          createdAt?: { toDate?: () => Date };
          updatedAt?: { toDate?: () => Date };
        };
        if (!data.id || !data.username || !data.passwordHash) return null;
        return {
          id: data.id,
          username: data.username,
          label: data.label || data.username,
          passwordHash: data.passwordHash,
          permissions: {
            manageProducts: Boolean(data.permissions?.manageProducts),
            viewOrders: Boolean(data.permissions?.viewOrders),
            viewMessages: Boolean(data.permissions?.viewMessages),
            viewAnalytics: Boolean(data.permissions?.viewAnalytics),
          },
          active: data.active !== false,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : undefined,
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : undefined,
        } as FirestoreSubAdminRecord;
      })
      .filter((item): item is FirestoreSubAdminRecord => item !== null);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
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
