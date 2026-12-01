import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import type { CharacterSheetData } from '../types/character';

export interface PlayerIdentity {
  uid: string;
  username?: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  isGuest: boolean;
}

const LOCAL_GUEST_KEY = 'forgebeyond_guest_identity';
const LOCAL_CHARS_KEY = 'forgebeyond_cached_characters';
const LOCAL_SESSION_TOKEN_KEY = 'forgebeyond_session_token';
const LOCAL_SESSION_USER_KEY = 'forgebeyond_session_user';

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
const fbAuth = fbApp ? getAuth(fbApp) : null;

export const isFirebaseEnabled = Boolean(fbApp && fbAuth);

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

export function updateGuestDisplayName(displayName: string): PlayerIdentity {
  const current = getOrCreateGuestIdentity();
  const updated: PlayerIdentity = {
    ...current,
    displayName: displayName.trim() || 'Adventurer'
  };
  try {
    localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function getSavedAccountSession(): PlayerIdentity | null {
  try {
    const token = localStorage.getItem(LOCAL_SESSION_TOKEN_KEY);
    const rawUser = localStorage.getItem(LOCAL_SESSION_USER_KEY);
    if (token && rawUser) return JSON.parse(rawUser);
  } catch {}
  return null;
}

export async function registerNewAccount(
  username: string,
  password: string,
  displayName?: string
): Promise<PlayerIdentity> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, displayName })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create account');
  const identity: PlayerIdentity = {
    uid: data.user.uid,
    username: data.user.username,
    displayName: data.user.displayName,
    isGuest: false
  };
  localStorage.setItem(LOCAL_SESSION_TOKEN_KEY, data.token);
  localStorage.setItem(LOCAL_SESSION_USER_KEY, JSON.stringify(identity));
  return identity;
}

export async function loginWithAccount(username: string, password: string): Promise<PlayerIdentity> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Invalid username or password');
  const identity: PlayerIdentity = {
    uid: data.user.uid,
    username: data.user.username,
    displayName: data.user.displayName,
    isGuest: false
  };
  localStorage.setItem(LOCAL_SESSION_TOKEN_KEY, data.token);
  localStorage.setItem(LOCAL_SESSION_USER_KEY, JSON.stringify(identity));
  return identity;
}

export function subscribeAuth(cb: (user: PlayerIdentity) => void): () => void {
  const saved = getSavedAccountSession();
  if (saved) {
    cb(saved);
    // Verify token in background
    const token = localStorage.getItem(LOCAL_SESSION_TOKEN_KEY);
    if (token) {
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.user) {
            const fresh: PlayerIdentity = {
              uid: data.user.uid,
              username: data.user.username,
              displayName: data.user.displayName,
              isGuest: false
            };
            localStorage.setItem(LOCAL_SESSION_USER_KEY, JSON.stringify(fresh));
            cb(fresh);
          }
        })
        .catch(() => {});
    }
    return () => {};
  }

  if (!fbAuth) {
    cb(getOrCreateGuestIdentity());
    return () => {};
  }
  return onAuthStateChanged(fbAuth, (u: any) => {
    const acct = getSavedAccountSession();
    if (acct) {
      cb(acct);
      return;
    }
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
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const res = await signInWithPopup(fbAuth, provider);
    localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
    localStorage.removeItem(LOCAL_SESSION_USER_KEY);
    return {
      uid: res.user.uid,
      displayName: res.user.displayName || res.user.email || 'Player',
      email: res.user.email || undefined,
      photoURL: res.user.photoURL || undefined,
      isGuest: false
    };
  } catch (err: any) {
    if (err?.code === 'auth/popup-blocked') {
      await signInWithRedirect(fbAuth, provider);
      return null;
    }
    throw err;
  }
}

export async function completeGoogleRedirectIfNeeded(): Promise<PlayerIdentity | null> {
  if (!fbAuth) return null;
  try {
    const res = await getRedirectResult(fbAuth);
    if (res?.user) {
      return {
        uid: res.user.uid,
        displayName: res.user.displayName || res.user.email || 'Player',
        email: res.user.email || undefined,
        photoURL: res.user.photoURL || undefined,
        isGuest: false
      };
    }
  } catch {}
  return null;
}

export async function signOutPlayer(): Promise<PlayerIdentity> {
  localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
  localStorage.removeItem(LOCAL_SESSION_USER_KEY);
  if (fbAuth) {
    try {
      await signOut(fbAuth);
    } catch {}
  }
  return getOrCreateGuestIdentity();
}

function readLocalCache(): CharacterSheetData[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHARS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalCache(list: CharacterSheetData[]) {
  try {
    localStorage.setItem(LOCAL_CHARS_KEY, JSON.stringify(list));
  } catch {}
}

// Server-first persistence:
// The Render Express server (/api/characters) is permanently backed by Google Cloud Firestore,
// so every player creation survives Render restarts & is accessible from any device.

export async function listCharacters(ownerId?: string): Promise<CharacterSheetData[]> {
  try {
    const url = ownerId ? `/api/characters?ownerId=${encodeURIComponent(ownerId)}` : '/api/characters';
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      const serverList: CharacterSheetData[] = json.characters || [];
      writeLocalCache(serverList);
      return serverList;
    }
  } catch {}
  return readLocalCache();
}

export async function loadCharacterById(id: string): Promise<CharacterSheetData | null> {
  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.character) return json.character;
    }
  } catch {}
  return readLocalCache().find((c) => c.id === id) || null;
}

export async function saveCharacter(character: CharacterSheetData): Promise<CharacterSheetData> {
  const stamped: CharacterSheetData = {
    ...character,
    updatedAt: new Date().toISOString()
  };

  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(stamped.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ character: stamped })
    });
    if (res.ok) {
      const json = await res.json();
      const saved = json.character || stamped;
      const local = readLocalCache().filter((c) => c.id !== saved.id);
      writeLocalCache([saved, ...local]);
      return saved;
    }
  } catch (err) {
    console.warn('[StorageAdapter] Server save failed, cached locally:', err);
  }

  const local = readLocalCache().filter((c) => c.id !== stamped.id);
  writeLocalCache([stamped, ...local]);
  return stamped;
}

export async function removeCharacter(id: string): Promise<void> {
  try {
    await fetch(`/api/characters/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {}
  writeLocalCache(readLocalCache().filter((c) => c.id !== id));
}
