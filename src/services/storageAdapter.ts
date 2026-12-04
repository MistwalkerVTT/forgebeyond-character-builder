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
import type { CompendiumCatalog, CompendiumMonster } from '../types/compendium';
import {
  idbDeleteCharacter,
  idbGetAllCharacters,
  idbGetAllPendingOps,
  idbGetCharacter,
  idbGetPendingOp,
  idbLoadCompendium,
  idbLoadMonsters,
  idbPutAllCharacters,
  idbPutCharacter,
  idbQueuePendingOp,
  idbRemovePendingOp,
  idbSaveCompendium,
  idbSaveMonsters
} from './offlineDb';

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

// Offline-first + Cloud-synced persistence:
// - IndexedDB caches all characters (with portraits) & the full Cobalt Compendium locally so the app works 100% offline.
// - Any edits made offline are queued in IndexedDB (pendingOps) and automatically synced to Render/Firestore when back online.

export async function syncPendingOperations(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const ops = await idbGetAllPendingOps();
    return { synced: 0, remaining: ops.length };
  }

  const ops = await idbGetAllPendingOps();
  let synced = 0;

  for (const op of ops) {
    try {
      if (op.op === 'upsert' && op.character) {
        const res = await fetch(`/api/characters/${encodeURIComponent(op.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ character: op.character })
        });
        if (res.ok) {
          const json = await res.json();
          const saved = json.character || op.character;
          await idbPutCharacter(saved);
          await idbRemovePendingOp(op.id);
          synced++;
        }
      } else if (op.op === 'delete') {
        const res = await fetch(`/api/characters/${encodeURIComponent(op.id)}`, { method: 'DELETE' });
        if (res.ok || res.status === 404) {
          await idbDeleteCharacter(op.id);
          await idbRemovePendingOp(op.id);
          synced++;
        }
      }
    } catch {
      // Still offline or server unreachable — keep queued
    }
  }

  const left = await idbGetAllPendingOps();
  return { synced, remaining: left.length };
}

export async function listCharacters(ownerId?: string): Promise<CharacterSheetData[]> {
  // Flush any offline edits first so server list reflects them
  await syncPendingOperations();
  const pendingOps = await idbGetAllPendingOps();
  const pendingMap = new Map(pendingOps.map((p) => [p.id, p]));

  try {
    const url = ownerId ? `/api/characters?ownerId=${encodeURIComponent(ownerId)}` : '/api/characters';
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      const serverList: CharacterSheetData[] = json.characters || [];
      // Preserve any still-pending local edits/deletes over stale server copies
      const merged: CharacterSheetData[] = [];
      const seen = new Set<string>();
      for (const c of serverList) {
        seen.add(c.id);
        const pending = pendingMap.get(c.id);
        if (pending?.op === 'delete') continue;
        if (pending?.op === 'upsert' && pending.character) {
          merged.push(pending.character);
        } else {
          merged.push(c);
        }
      }
      for (const p of pendingOps) {
        if (p.op === 'upsert' && p.character && !seen.has(p.id)) {
          merged.unshift(p.character);
        }
      }
      await idbPutAllCharacters(merged);
      writeLocalCache(merged);
      return merged;
    }
  } catch {}

  const idbList = await idbGetAllCharacters();
  if (idbList.length > 0) return idbList;
  return readLocalCache();
}

export async function loadCharacterById(id: string): Promise<CharacterSheetData | null> {
  // If we have an unsynced local edit for this character, prefer it (and try to sync)
  const pending = await idbGetPendingOp(id);
  if (pending?.op === 'delete') return null;
  if (pending?.op === 'upsert' && pending.character) {
    syncPendingOperations().catch(() => {});
    return pending.character;
  }

  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.character) {
        await idbPutCharacter(json.character);
        return json.character;
      }
    }
  } catch {}

  const cached = await idbGetCharacter(id);
  if (cached) return cached;
  return readLocalCache().find((c) => c.id === id) || null;
}

export async function saveCharacter(character: CharacterSheetData): Promise<CharacterSheetData> {
  const stamped: CharacterSheetData = {
    ...character,
    updatedAt: new Date().toISOString()
  };

  // Always persist locally in IndexedDB immediately (survives offline reloads)
  await idbPutCharacter(stamped);
  const local = readLocalCache().filter((c) => c.id !== stamped.id);
  writeLocalCache([stamped, ...local]);

  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(stamped.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ character: stamped })
    });
    if (res.ok) {
      const json = await res.json();
      const saved = json.character || stamped;
      await idbPutCharacter(saved);
      await idbRemovePendingOp(saved.id);
      const updatedLocal = readLocalCache().filter((c) => c.id !== saved.id);
      writeLocalCache([saved, ...updatedLocal]);
      return saved;
    }
  } catch (err) {
    console.warn('[StorageAdapter] Offline or server unreachable — queued for sync:', err);
  }

  await idbQueuePendingOp({
    id: stamped.id,
    op: 'upsert',
    character: stamped,
    queuedAt: new Date().toISOString()
  });
  return stamped;
}

export async function removeCharacter(id: string): Promise<void> {
  await idbDeleteCharacter(id);
  writeLocalCache(readLocalCache().filter((c) => c.id !== id));

  try {
    const res = await fetch(`/api/characters/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok || res.status === 404) {
      await idbRemovePendingOp(id);
      return;
    }
  } catch {}

  await idbQueuePendingOp({
    id,
    op: 'delete',
    queuedAt: new Date().toISOString()
  });
}

export async function loadCachedCompendium(): Promise<CompendiumCatalog | null> {
  const rec = await idbLoadCompendium();
  return rec?.catalog ?? null;
}

export async function fetchAndCacheCompendium(): Promise<CompendiumCatalog | null> {
  try {
    const res = await fetch('/api/compendium');
    if (res.ok) {
      const data: CompendiumCatalog = await res.json();
      await idbSaveCompendium(data);
      return data;
    }
  } catch {}
  return loadCachedCompendium();
}

export async function loadCachedMonsters(): Promise<CompendiumMonster[]> {
  return idbLoadMonsters();
}

export async function fetchAndCacheMonsters(): Promise<CompendiumMonster[]> {
  try {
    const res = await fetch('/api/monsters');
    if (res.ok) {
      const data = await res.json();
      const monsters: CompendiumMonster[] = Array.isArray(data?.monsters) ? data.monsters : [];
      if (monsters.length > 0) {
        await idbSaveMonsters(monsters);
        return monsters;
      }
    }
  } catch {}
  return idbLoadMonsters();
}
