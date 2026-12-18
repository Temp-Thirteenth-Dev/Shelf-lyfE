import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { DEMO_BOOKS, DEMO_PROFILES } from '../data/demoData';
import type { Book, BookFormData, ShelfProfile, ShelfRack } from '../types/book';
import { pickColorFromTitle } from '../utils/spineUtils';
import { db } from './firebase';

const DEMO_BOOKS_STORAGE_KEY = 'Shelf-Lyfe_demo_books_v1';
const DEMO_PROFILES_STORAGE_KEY = 'Shelf-Lyfe_demo_profiles_v1';

function normalizeDemoBooks(books: Book[]): Book[] {
  return books.map((book, idx) => {
    if (book.rackId && typeof book.sortOrder === 'number') return book;
    let rackId = book.rackId;
    if (!rackId) {
      if (book.ownerId === 'demo-maya') {
        rackId = idx < 6 ? 'rack-maya-1' : 'rack-maya-2';
      } else {
        const ownerProfile = DEMO_PROFILES.find((p) => p.uid === book.ownerId);
        rackId = ownerProfile?.racks?.[0]?.id || 'rack-default';
      }
    }
    return {
      ...book,
      rackId,
      sortOrder: typeof book.sortOrder === 'number' ? book.sortOrder : idx,
    };
  });
}

export function loadDemoBooks(): Book[] {
  try {
    const raw = localStorage.getItem(DEMO_BOOKS_STORAGE_KEY);
    if (!raw) {
      const normalized = normalizeDemoBooks(DEMO_BOOKS);
      localStorage.setItem(DEMO_BOOKS_STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    }
    const parsed = JSON.parse(raw) as Book[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return normalizeDemoBooks(parsed);
    }
    return normalizeDemoBooks(DEMO_BOOKS);
  } catch {
    return normalizeDemoBooks(DEMO_BOOKS);
  }
}

export function saveDemoBooks(books: Book[]): void {
  try {
    localStorage.setItem(DEMO_BOOKS_STORAGE_KEY, JSON.stringify(books));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadDemoProfiles(): ShelfProfile[] {
  try {
    const raw = localStorage.getItem(DEMO_PROFILES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_PROFILES_STORAGE_KEY, JSON.stringify(DEMO_PROFILES));
      return DEMO_PROFILES;
    }
    const parsed = JSON.parse(raw) as ShelfProfile[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEMO_PROFILES;
  } catch {
    return DEMO_PROFILES;
  }
}

export function saveDemoProfiles(profiles: ShelfProfile[]): void {
  try {
    localStorage.setItem(DEMO_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDemoBooks(): { books: Book[]; profiles: ShelfProfile[] } {
  const books = normalizeDemoBooks(DEMO_BOOKS);
  saveDemoBooks(books);
  saveDemoProfiles(DEMO_PROFILES);
  return { books, profiles: DEMO_PROFILES };
}

export function getDemoProfiles(): ShelfProfile[] {
  return loadDemoProfiles();
}

// --- Firestore helpers ---

export async function ensureFirestoreProfile(user: User): Promise<ShelfProfile> {
  if (!db) throw new Error('Firestore not initialized');
  const profileRef = doc(db, 'profiles', user.uid);
  const existing = await getDoc(profileRef);
  if (existing.exists()) {
    return existing.data() as ShelfProfile;
  }

  const displayName = user.displayName || user.email?.split('@')[0] || 'Reader';
  const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'reader'}`;
  const profile: ShelfProfile = {
    uid: user.uid,
    displayName,
    handle,
    bio: 'Building a cozy corner of books.',
    avatarColor: pickColorFromTitle(displayName),
    racks: [{ id: 'rack-default', name: 'Main Shelf', order: 0 }],
  };

  await setDoc(profileRef, profile);
  return profile;
}

export async function fetchFirestoreProfiles(): Promise<ShelfProfile[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, 'profiles'));
  return snap.docs.map((d) => d.data() as ShelfProfile);
}

export async function updateFirestoreProfileRacks(
  uid: string,
  racks: ShelfRack[]
): Promise<void> {
  if (!db) throw new Error('Firestore not initialized');
  await updateDoc(doc(db, 'profiles', uid), { racks });
}

export function subscribeFirestoreBooks(
  ownerId: string,
  isOwner: boolean,
  onData: (books: Book[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => { };
  }

  const booksRef = collection(db, 'books');
  const q = isOwner
    ? query(booksRef, where('ownerId', '==', ownerId))
    : query(booksRef, where('ownerId', '==', ownerId), where('hidden', '==', false));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<Book, 'id'>),
        id: d.id,
      }));
      list.sort((a, b) => {
        const orderA = typeof a.sortOrder === 'number' ? a.sortOrder : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.sortOrder === 'number' ? b.sortOrder : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return b.createdAt - a.createdAt;
      });
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function createFirestoreBook(
  ownerId: string,
  data: BookFormData
): Promise<string> {
  if (!db) throw new Error('Firestore not initialized');
  const now = Date.now();
  const firestoreData = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined)
  );
  const docRef = await addDoc(collection(db, 'books'), {
    ...firestoreData,
    ownerId,
    createdAt: now,
    updatedAt: now,
  });
  return docRef.id;
}

export async function updateFirestoreBook(
  bookId: string,
  data: Partial<BookFormData>
): Promise<void> {
  if (!db) throw new Error('Firestore not initialized');
  const firestoreData = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined)
  );
  await updateDoc(doc(db, 'books', bookId), {
    ...firestoreData,
    updatedAt: Date.now(),
  });
}

export async function batchUpdateFirestoreBookOrder(
  updates: { id: string; rackId?: string; sortOrder: number }[]
): Promise<void> {
  if (!db || updates.length === 0) return;
  const batch = writeBatch(db);
  const now = Date.now();
  for (const item of updates) {
    const ref = doc(db, 'books', item.id);
    batch.update(ref, {
      ...(item.rackId !== undefined ? { rackId: item.rackId } : {}),
      sortOrder: item.sortOrder,
      updatedAt: now,
    });
  }
  await batch.commit();
}

export async function deleteFirestoreBook(bookId: string): Promise<void> {
  if (!db) throw new Error('Firestore not initialized');
  await deleteDoc(doc(db, 'books', bookId));
}
