import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  collection,
  deleteDoc,
  writeBatch,
  query,
  limit,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../lib/firebase';

export type FirestoreSyncStatus = 'unknown' | 'connected' | 'permission_denied' | 'offline';

interface PendingWrite {
  key: string;
  colName: string;
  docId: string;
  data: any;
  updatedAt: string;
}

const K_PENDING_WRITES = 'analisaku_fb_pending_writes';
let syncStatus: FirestoreSyncStatus = 'unknown';
let permissionWarningLogged = false;
const statusListeners = new Set<(status: FirestoreSyncStatus) => void>();

function notifyStatusListeners(next: FirestoreSyncStatus): void {
  syncStatus = next;
  statusListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {}
  });
}

export function subscribeToSyncStatus(listener: (status: FirestoreSyncStatus) => void): () => void {
  statusListeners.add(listener);
  listener(syncStatus);
  return () => {
    statusListeners.delete(listener);
  };
}

function loadPendingWrites(): PendingWrite[] {
  try {
    const raw = localStorage.getItem(K_PENDING_WRITES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePendingWrites(items: PendingWrite[]): void {
  try {
    localStorage.setItem(K_PENDING_WRITES, JSON.stringify(items));
  } catch {}
}

function enqueuePendingWrite(colName: string, docId: string, data: any): void {
  const key = `${colName}/${docId}`;
  const items = loadPendingWrites().filter((item) => item.key !== key);
  items.push({
    key,
    colName,
    docId,
    data,
    updatedAt: new Date().toISOString(),
  });
  savePendingWrites(items.slice(-100));
}

function dequeuePendingWrite(colName: string, docId: string): void {
  const key = `${colName}/${docId}`;
  const items = loadPendingWrites();
  const next = items.filter((item) => item.key !== key);
  if (next.length !== items.length) {
    savePendingWrites(next);
  }
}

export function getPendingWriteCount(): number {
  return loadPendingWrites().length;
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === 'permission-denied' ||
    (typeof e.message === 'string' && e.message.toLowerCase().includes('missing or insufficient permissions'))
  );
}

function handleFirestoreFail(context: string, err: unknown): void {
  if (isPermissionDeniedError(err)) {
    notifyStatusListeners('permission_denied');
    if (!permissionWarningLogged) {
      permissionWarningLogged = true;
      console.warn(
        `[Firebase] Akses Firestore (${context}) ditolak oleh Security Rules project "fixlolosptn". Data diantrekan di penyimpanan lokal dan akan disinkronkan otomatis saat akses tersedia.`
      );
    }
    return;
  }
  notifyStatusListeners('offline');
  console.warn(`[Firebase] ${context} gagal atau offline:`, err);
}

export function getFirestoreSyncStatus(): FirestoreSyncStatus {
  return syncStatus;
}

let authAttempted = false;
let authPromise: Promise<void> | null = null;

/**
 * Mengaktifkan sesi Firebase Auth anonim bila Security Rules memakai request.auth != null
 */
export async function ensureFirebaseAuth(): Promise<void> {
  if (auth.currentUser) return;
  if (authAttempted && !authPromise) return;
  if (authPromise) return authPromise;

  authAttempted = true;
  authPromise = (async () => {
    try {
      await signInAnonymously(auth);
    } catch {
      // Aman diabaikan bila Anonymous Auth tidak diaktifkan di Firebase Console
    } finally {
      authPromise = null;
    }
  })();

  return authPromise;
}

export function resetFirestoreSyncStatus(): void {
  notifyStatusListeners('unknown');
  permissionWarningLogged = false;
  authAttempted = false;
}

/**
 * Menyimpan atau memperbarui dokumen di Firestore secara realtime (dengan antrean cadangan otomatis)
 */
export async function fsSetDoc(colName: string, docId: string, data: any): Promise<boolean> {
  const cleanData = JSON.parse(JSON.stringify(data));
  try {
    await ensureFirebaseAuth();
    const ref = doc(db, colName, docId);
    await setDoc(ref, cleanData, { merge: true });
    dequeuePendingWrite(colName, docId);
    notifyStatusListeners('connected');
    return true;
  } catch (err) {
    enqueuePendingWrite(colName, docId, cleanData);
    handleFirestoreFail(`menyimpan ke ${colName}/${docId}`, err);
    return false;
  }
}

/**
 * Mengirim ulang seluruh antrean tulis lokal yang tertunda ke Firestore
 */
export async function flushPendingFirebaseWrites(): Promise<number> {
  const pending = loadPendingWrites();
  if (pending.length === 0) return 0;

  let synced = 0;
  const remaining: PendingWrite[] = [];

  for (const item of pending) {
    try {
      const ref = doc(db, item.colName, item.docId);
      await setDoc(ref, item.data, { merge: true });
      synced += 1;
      notifyStatusListeners('connected');
    } catch (err) {
      remaining.push(item);
      handleFirestoreFail(`flush ${item.key}`, err);
      if (isPermissionDeniedError(err)) {
        // Hentikan loop jika Security Rules menolak
        const restIdx = pending.indexOf(item) + 1;
        remaining.push(...pending.slice(restIdx));
        break;
      }
    }
  }

  savePendingWrites(remaining);
  return synced;
}

export interface FsDocResult<T> {
  data: T | null;
  ok: boolean;
  permissionDenied: boolean;
}

/**
 * Mengambil satu dokumen dari Firestore beserta status baca
 */
export async function fsGetDocWithStatus<T>(colName: string, docId: string): Promise<FsDocResult<T>> {
  try {
    await ensureFirebaseAuth();
    const ref = doc(db, colName, docId);
    const snap = await getDoc(ref);
    notifyStatusListeners('connected');
    if (snap.exists()) {
      return { data: snap.data() as T, ok: true, permissionDenied: false };
    }
    return { data: null, ok: true, permissionDenied: false };
  } catch (err) {
    const denied = isPermissionDeniedError(err);
    handleFirestoreFail(`membaca dari ${colName}/${docId}`, err);
    return { data: null, ok: false, permissionDenied: denied };
  }
}

/**
 * Mengambil satu dokumen dari Firestore
 */
export async function fsGetDoc<T>(colName: string, docId: string): Promise<T | null> {
  const res = await fsGetDocWithStatus<T>(colName, docId);
  return res.data;
}

export interface FsCollectionResult<T> {
  items: T[] | null;
  ok: boolean;
  permissionDenied: boolean;
}

/**
 * Mengambil seluruh dokumen dari sebuah koleksi beserta status baca
 */
export async function fsGetCollectionWithStatus<T>(colName: string): Promise<FsCollectionResult<T>> {
  try {
    await ensureFirebaseAuth();
    const colRef = collection(db, colName);
    const snap = await getDocs(colRef);
    notifyStatusListeners('connected');
    if (!snap.empty) {
      return { items: snap.docs.map((d) => d.data() as T), ok: true, permissionDenied: false };
    }
    return { items: [], ok: true, permissionDenied: false };
  } catch (err) {
    const denied = isPermissionDeniedError(err);
    handleFirestoreFail(`membaca koleksi ${colName}`, err);
    return { items: null, ok: false, permissionDenied: denied };
  }
}

/**
 * Mengambil seluruh dokumen dari sebuah koleksi di Firestore
 */
export async function fsGetCollection<T>(colName: string): Promise<T[] | null> {
  const res = await fsGetCollectionWithStatus<T>(colName);
  if (!res.ok || !res.items || res.items.length === 0) return null;
  return res.items;
}

/**
 * Mendengarkan perubahan satu dokumen secara realtime (onSnapshot)
 */
export function subscribeToDoc<T>(
  colName: string,
  docId: string,
  callback: (data: T | null) => void
): Unsubscribe {
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  ensureFirebaseAuth()
    .then(() => {
      if (cancelled) return;
      const ref = doc(db, colName, docId);
      unsub = onSnapshot(
        ref,
        (snap) => {
          notifyStatusListeners('connected');
          callback(snap.exists() ? (snap.data() as T) : null);
        },
        (err) => {
          handleFirestoreFail(`realtime listener ${colName}/${docId}`, err);
        }
      );
    })
    .catch((err) => {
      handleFirestoreFail(`pasang realtime listener ${colName}/${docId}`, err);
    });

  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}

/**
 * Mendengarkan perubahan data koleksi secara realtime (multi-device listener)
 */
export function subscribeToCollection<T>(colName: string, callback: (items: T[]) => void): Unsubscribe {
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  ensureFirebaseAuth()
    .then(() => {
      if (cancelled) return;
      const colRef = collection(db, colName);
      unsub = onSnapshot(
        colRef,
        (snap) => {
          notifyStatusListeners('connected');
          const items = snap.docs.map((d) => d.data() as T);
          callback(items);
        },
        (err) => {
          handleFirestoreFail(`realtime listener ${colName}`, err);
        }
      );
    })
    .catch((err) => {
      handleFirestoreFail(`pasang realtime listener ${colName}`, err);
    });

  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}

/**
 * Menghapus satu dokumen dari Firestore
 */
export async function fsDeleteDoc(colName: string, docId: string): Promise<boolean> {
  dequeuePendingWrite(colName, docId);
  try {
    await ensureFirebaseAuth();
    const ref = doc(db, colName, docId);
    await deleteDoc(ref);
    notifyStatusListeners('connected');
    return true;
  } catch (err) {
    handleFirestoreFail(`menghapus ${colName}/${docId}`, err);
    return false;
  }
}

/**
 * Simpan kumpulan data dokumen secara batch ke Firestore
 */
export async function fsBatchSet(colName: string, items: Array<{ id: string; data: any }>): Promise<boolean> {
  try {
    await ensureFirebaseAuth();
    const batch = writeBatch(db);
    for (const item of items) {
      const cleanData = JSON.parse(JSON.stringify(item.data));
      const ref = doc(db, colName, item.id);
      batch.set(ref, cleanData, { merge: true });
    }
    await batch.commit();
    notifyStatusListeners('connected');
    return true;
  } catch (err) {
    handleFirestoreFail(`batch set koleksi ${colName}`, err);
    return false;
  }
}

/**
 * Cek status konektivitas Firebase Firestore & flush antrean lokal jika online
 */
export async function checkFirebaseConnection(): Promise<boolean> {
  try {
    await ensureFirebaseAuth();
    const colRef = collection(db, 'settings');
    const q = query(colRef, limit(1));
    await getDocs(q);
    notifyStatusListeners('connected');
    permissionWarningLogged = false;
    await flushPendingFirebaseWrites();
    return true;
  } catch (err) {
    handleFirestoreFail('ping Firestore', err);
    return false;
  }
}
