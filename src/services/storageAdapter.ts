import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import type { CharacterSheetData } from '../types/character';

export interface PlayerIdentity {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  isGuest: boolean;
}

const LOCAL_GUEST_KEY = 'forgebeyond_guest_identity';

function getFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
  };
}

const fbConfig = getFirebaseConfig();
const fbApp = fbConfig ? (getApps()[0] || initializeApp(fbConfig)) : null;
const fbDb = fbApp ? getFirestore(fbApp) : null;
const fbAuth = fbApp ? getAuth(fbApp) : null;

export const isFirebaseEnabled = Boolean(fbApp && fbDb);

export function getOrCreateGuestIdentity(): PlayerIdentity {
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const guest: PlayerIdentity = {
    uid: `player-${Math.random().toString(36).slice(2, 10)}`,
    displayName: 'Adventurer',
    isGuest: true
  };
  try {
    localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(guest));
  } catch {}
  return guest;
}

export function subscribeAuth(cb: (user: PlayerIdentity) => void): () => void {
  if (!fbAuth) {
    cb(getOrCreateGuestIdentity());
    return () => {};
  }
  return onAuthStateChanged(fbAuth, (u: any) => {
    if (u) {
      cb({
        uid: u.uid,
        displayName: u.displayName || u.email || 'Player',
        email: u.email || undefined,
        photoURL: u.photoURL || undefined,
        isGuest: false
      });
    } else {
      cb(getOrCreateGuestIdentity());
    }
  });
}

export async function signInWithGoogle(): Promise<PlayerIdentity | null> {
  if (!fbAuth) return null;
  const res = await signInWithPopup(fbAuth, new GoogleAuthProvider());
  return {
    uid: res.user.uid,
    displayName: res.user.displayName || res.user.email || 'Player',
    email: res.user.email || undefined,
    photoURL: res.user.photoURL || undefined,
    isGuest: false
  };
}

export async function signOutPlayer(): Promise<void> {
  if (fbAuth) await signOut(fbAuth);
}

// Pluggable Storage Adapter:
// 1. Firestore (when configured) for permanent cloud persistence across Render redeploys
// 2. Hosted Express API (/api/characters) for standalone server & shareable URLs
// 3. localStorage mirror for instant offline resilience

const COLLECTION_NAME = 'forgebeyond_characters';

export async function listCharacters(ownerId: string): Promise<CharacterSheetData[]> {
  const byId = new Map<string, CharacterSheetData>();

  // Hosted Express API
  try {
    const res = await fetch(`/api/characters?ownerId=${encodeURIComponent(ownerId)}`);
    if (res.ok) {
      const json = await res.json();
      for (const c of json.characters || []) byId.set(c.id, c);
    }
  } catch {}

  // Firestore cloud mirror
  if (fbDb) {
    try {
      const q = query(collection(fbDb, COLLECTION_NAME), where('ownerId', '==', ownerId));
      const snap = await getDocs(q);
      snap.forEach((d: any) => {
        const data = d.data() as CharacterSheetData;
        byId.set(data.id, data);
      });
    } catch (err) {
      console.warn('[StorageAdapter] Firestore list fallback:', err);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function loadCharacterById(id: string): Promise<CharacterSheetData | null> {
  if (fbDb) {
    try {
      const snap = await getDoc(doc(fbDb, COLLECTION_NAME, id));
      if (snap.exists()) return snap.data() as CharacterSheetData;
    } catch {}
  }
  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = await res.json();
      return json.character || null;
    }
  } catch {}
  return null;
}

export async function saveCharacter(character: CharacterSheetData): Promise<CharacterSheetData> {
  const stamped: CharacterSheetData = {
    ...character,
    updatedAt: new Date().toISOString()
  };

  // Save to Express API
  try {
    await fetch(`/api/characters/${encodeURIComponent(stamped.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ character: stamped })
    });
  } catch {}

  // Save to Firestore when configured
  if (fbDb) {
    try {
      await setDoc(doc(fbDb, COLLECTION_NAME, stamped.id), JSON.parse(JSON.stringify(stamped)));
    } catch (err) {
      console.warn('[StorageAdapter] Firestore save warning:', err);
    }
  }

  return stamped;
}

export async function removeCharacter(id: string): Promise<void> {
  try {
    await fetch(`/api/characters/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {}
  if (fbDb) {
    try {
      await deleteDoc(doc(fbDb, COLLECTION_NAME, id));
    } catch {}
  }
}
