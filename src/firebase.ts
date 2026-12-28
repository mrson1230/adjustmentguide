import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  ContactLog,
  DebtItem,
  FontScale,
  ReviewCategory,
  SharedReviewItem,
  TimelineOrg,
  WizardState,
} from './data/guideData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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
  path: string | null,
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
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check per SDK guidelines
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

export function subscribeToAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export function makeSafeId(prefix: string): string {
  const raw = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return SAFE_ID_REGEX.test(raw) ? raw.slice(0, 128) : `${prefix}_${Date.now()}`;
}

function sanitizeId(id: string, fallbackPrefix: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : makeSafeId(fallbackPrefix);
}

export interface WorkspacePayload {
  checkedMap: Record<string, boolean>;
  timelineProgress: Record<TimelineOrg, Record<string, boolean>>;
  wizardState: WizardState;
  fontScale: FontScale;
}

export async function fetchUserWorkspace(uid: string): Promise<WorkspacePayload | null> {
  const path = `users/${uid}/state/workspace`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'state', 'workspace'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const checkedIds = Array.isArray(d.checkedIds) ? d.checkedIds : [];
    const checkedMap: Record<string, boolean> = {};
    for (const id of checkedIds) {
      if (typeof id === 'string') checkedMap[id] = true;
    }
    return {
      checkedMap,
      timelineProgress: {
        ccrs: typeof d.timelineCcrs === 'object' && d.timelineCcrs ? (d.timelineCcrs as Record<string, boolean>) : {},
        nsf: typeof d.timelineNsf === 'object' && d.timelineNsf ? (d.timelineNsf as Record<string, boolean>) : {},
      },
      wizardState: {
        business: (d.wizardBusiness || null) as WizardState['business'],
        delinquency: (d.wizardDelinquency || null) as WizardState['delinquency'],
        debtType: (d.wizardDebtType || null) as WizardState['debtType'],
      },
      fontScale: d.fontScale === 'large' ? 'large' : 'normal',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserWorkspace(uid: string, payload: WorkspacePayload): Promise<void> {
  const path = `users/${uid}/state/workspace`;
  try {
    const checkedIds = Object.entries(payload.checkedMap)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k.slice(0, 40))
      .slice(0, 20);

    const trimMap = (m: Record<string, boolean>) => {
      const out: Record<string, boolean> = {};
      Object.entries(m)
        .slice(0, 10)
        .forEach(([k, v]) => {
          out[k.slice(0, 10)] = Boolean(v);
        });
      return out;
    };

    const ref = doc(db, 'users', uid, 'state', 'workspace');
    await setDoc(ref, {
      ownerId: uid,
      checkedIds,
      timelineCcrs: trimMap(payload.timelineProgress.ccrs ?? {}),
      timelineNsf: trimMap(payload.timelineProgress.nsf ?? {}),
      wizardBusiness: payload.wizardState.business ?? '',
      wizardDelinquency: payload.wizardState.delinquency ?? '',
      wizardDebtType: payload.wizardState.debtType ?? '',
      fontScale: payload.fontScale,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserDebts(uid: string): Promise<DebtItem[]> {
  const path = `users/${uid}/debts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'debts'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        creditor: String(data.creditor ?? ''),
        debtType: (data.debtType ?? 'credit') as DebtItem['debtType'],
        principalMan: Number(data.principalMan ?? 0),
        annualRate: Number(data.annualRate ?? 0),
        overdueDays: Number(data.overdueDays ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertUserDebt(uid: string, item: DebtItem, isNew: boolean): Promise<void> {
  const safeId = sanitizeId(item.id, 'debt');
  const path = `users/${uid}/debts/${safeId}`;
  const cleanPayload = {
    creditor: item.creditor.trim().slice(0, 60),
    debtType: item.debtType,
    principalMan: Math.min(150000, Math.max(0, Number(item.principalMan) || 0)),
    annualRate: Math.min(30, Math.max(0, Number(item.annualRate) || 0)),
    overdueDays: Math.min(9999, Math.max(0, Math.round(Number(item.overdueDays) || 0))),
  };
  try {
    const ref = doc(db, 'users', uid, 'debts', safeId);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeUserDebt(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id, 'debt');
  const path = `users/${uid}/debts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'debts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserContactLogs(uid: string): Promise<ContactLog[]> {
  const path = `users/${uid}/contactLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'contactLogs'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date ?? ''),
          time: String(data.time ?? ''),
          org: String(data.org ?? ''),
          content: String(data.content ?? ''),
        };
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addUserContactLog(uid: string, log: ContactLog): Promise<void> {
  const safeId = sanitizeId(log.id, 'log');
  const path = `users/${uid}/contactLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'contactLogs', safeId), {
      ownerId: uid,
      date: /^\d{4}-\d{2}-\d{2}$/.test(log.date) ? log.date : '2026-01-01',
      time: /^\d{2}:\d{2}$/.test(log.time) ? log.time : '00:00',
      org: log.org.trim().slice(0, 80),
      content: log.content.trim().slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeUserContactLog(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id, 'log');
  const path = `users/${uid}/contactLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contactLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSharedReviews(): Promise<SharedReviewItem[]> {
  const path = 'sharedReviews';
  try {
    const q = query(
      collection(db, 'sharedReviews'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        category: (data.category ?? 'contact') as Exclude<ReviewCategory, 'all'>,
        authorLabel: String(data.authorLabel ?? '익명'),
        title: String(data.title ?? ''),
        content: String(data.content ?? ''),
        tip: String(data.tip ?? ''),
        dateLabel: String(data.dateLabel ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedReview(
  uid: string,
  entry: {
    category: Exclude<ReviewCategory, 'all'>;
    authorLabel: string;
    title: string;
    content: string;
    tip: string;
    dateLabel: string;
  },
): Promise<SharedReviewItem> {
  const safeId = makeSafeId('srev');
  const path = `sharedReviews/${safeId}`;
  const clean = {
    ownerId: uid,
    visibility: 'public',
    category: entry.category,
    authorLabel: (entry.authorLabel.trim() || '익명').slice(0, 30),
    title: entry.title.trim().slice(0, 80),
    content: entry.content.trim().slice(0, 800),
    tip: entry.tip.trim().slice(0, 200),
    dateLabel: /^\d{4}-\d{2}-\d{2}$/.test(entry.dateLabel) ? entry.dateLabel : '2026-01-01',
  };
  try {
    await setDoc(doc(db, 'sharedReviews', safeId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: safeId,
      ownerId: clean.ownerId,
      category: clean.category,
      authorLabel: clean.authorLabel,
      title: clean.title,
      content: clean.content,
      tip: clean.tip,
      dateLabel: clean.dateLabel,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSharedReview(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'srev');
  const path = `sharedReviews/${safeId}`;
  try {
    await deleteDoc(doc(db, 'sharedReviews', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function pushLocalBatchToCloud(
  uid: string,
  workspace: WorkspacePayload,
  debts: DebtItem[],
  logs: ContactLog[],
): Promise<void> {
  try {
    await saveUserWorkspace(uid, workspace);
    const batch = writeBatch(db);
    debts.slice(0, 50).forEach((item) => {
      const safeId = sanitizeId(item.id, 'debt');
      batch.set(doc(db, 'users', uid, 'debts', safeId), {
        ownerId: uid,
        creditor: item.creditor.trim().slice(0, 60),
        debtType: item.debtType,
        principalMan: Math.min(150000, Math.max(0, Number(item.principalMan) || 0)),
        annualRate: Math.min(30, Math.max(0, Number(item.annualRate) || 0)),
        overdueDays: Math.min(9999, Math.max(0, Math.round(Number(item.overdueDays) || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    logs.slice(0, 50).forEach((log) => {
      const safeId = sanitizeId(log.id, 'log');
      batch.set(doc(db, 'users', uid, 'contactLogs', safeId), {
        ownerId: uid,
        date: /^\d{4}-\d{2}-\d{2}$/.test(log.date) ? log.date : '2026-01-01',
        time: /^\d{2}:\d{2}$/.test(log.time) ? log.time : '00:00',
        org: log.org.trim().slice(0, 80),
        content: log.content.trim().slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
