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
import { db } from '../lib/firebase';

export type FirestoreSyncStatus = 'unknown' | 'connected' | 'permission_denied' | 'offline';

let syncStatus: FirestoreSyncStatus = 'unknown';
let permissionWarningLogged = false;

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
    syncStatus = 'permission_denied';
    if (!permissionWarningLogged) {
      permissionWarningLogged = true;
      console.warn(
        `[Firebase] Akses Firestore (${context}) ditolak oleh Security Rules project "fixlolosptn". Aplikasi berjalan dalam mode penyimpanan lokal. Publikasikan firestore.rules di Firebase Console untuk mengaktifkan sinkronisasi cloud.`
      );
    }
    return;
  }
  syncStatus = 'offline';
  console.warn(`[Firebase] ${context} gagal atau offline:`, err);
}

export function getFirestoreSyncStatus(): FirestoreSyncStatus {
  return syncStatus;
}

export function resetFirestoreSyncStatus(): void {
  syncStatus = 'unknown';
  permissionWarningLogged = false;
}

/**
 * Menyimpan atau memperbarui dokumen di Firestore
 */
export async function fsSetDoc(colName: string, docId: string, data: any): Promise<boolean> {
  try {
    // Sanitasi data agar tidak ada undefined yang ditolak Firestore
    const cleanData = JSON.parse(JSON.stringify(data));
    const ref = doc(db, colName, docId);
    await setDoc(ref, cleanData, { merge: true });
    syncStatus = 'connected';
    return true;
  } catch (err) {
    handleFirestoreFail(`menyimpan ke ${colName}/${docId}`, err);
    return false;
  }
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
    const ref = doc(db, colName, docId);
    const snap = await getDoc(ref);
    syncStatus = 'connected';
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
    const colRef = collection(db, colName);
    const snap = await getDocs(colRef);
    syncStatus = 'connected';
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
 * Mendengarkan perubahan data secara realtime (multi-device listener)
 */
export function subscribeToCollection<T>(colName: string, callback: (items: T[]) => void): Unsubscribe {
  try {
    const colRef = collection(db, colName);
    return onSnapshot(
      colRef,
      (snap) => {
        syncStatus = 'connected';
        const items = snap.docs.map((d) => d.data() as T);
        callback(items);
      },
      (err) => {
        handleFirestoreFail(`realtime listener ${colName}`, err);
      }
    );
  } catch (err) {
    handleFirestoreFail(`pasang realtime listener ${colName}`, err);
    return () => {};
  }
}

/**
 * Menghapus satu dokumen dari Firestore
 */
export async function fsDeleteDoc(colName: string, docId: string): Promise<boolean> {
  try {
    const ref = doc(db, colName, docId);
    await deleteDoc(ref);
    syncStatus = 'connected';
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
    const batch = writeBatch(db);
    for (const item of items) {
      const cleanData = JSON.parse(JSON.stringify(item.data));
      const ref = doc(db, colName, item.id);
      batch.set(ref, cleanData, { merge: true });
    }
    await batch.commit();
    syncStatus = 'connected';
    return true;
  } catch (err) {
    handleFirestoreFail(`batch set koleksi ${colName}`, err);
    return false;
  }
}

/**
 * Cek status konektivitas Firebase Firestore
 */
export async function checkFirebaseConnection(): Promise<boolean> {
  try {
    const colRef = collection(db, 'settings');
    const q = query(colRef, limit(1));
    await getDocs(q);
    syncStatus = 'connected';
    permissionWarningLogged = false;
    return true;
  } catch (err) {
    handleFirestoreFail('ping Firestore', err);
    return false;
  }
}
