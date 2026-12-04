import type { CharacterSheetData } from '../types/character';
import type { CompendiumCatalog, CompendiumMonster } from '../types/compendium';

const DB_NAME = 'forgebeyond_offline_v1';
const DB_VERSION = 1;
const STORE_CHARACTERS = 'characters';
const STORE_COMPENDIUM = 'compendium';
const STORE_PENDING = 'pendingOps';

export interface PendingOp {
  id: string; // character id
  op: 'upsert' | 'delete';
  character?: CharacterSheetData;
  queuedAt: string;
}

export interface StoredCompendiumRecord {
  key: 'catalog';
  catalog: CompendiumCatalog;
  cachedAt: string;
}

export interface OfflineSummary {
  supported: boolean;
  characterCount: number;
  pendingCount: number;
  compendiumCachedAt: string | null;
  compendiumCounts: CompendiumCatalog['counts'];
  monstersCachedCount: number;
}

const EMPTY_COUNTS: CompendiumCatalog['counts'] = {
  species: 0,
  classes: 0,
  backgrounds: 0,
  feats: 0,
  spells: 0,
  items: 0,
  monsters: 0,
  rules: 0
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHARACTERS)) {
          db.createObjectStore(STORE_CHARACTERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_COMPENDIUM)) {
          db.createObjectStore(STORE_COMPENDIUM, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_PENDING)) {
          db.createObjectStore(STORE_PENDING, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        console.warn('[OfflineDB] Failed to open IndexedDB:', req.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('[OfflineDB] IndexedDB unavailable:', err);
      resolve(null);
    }
  });
  return dbPromise;
}

function txPromise<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = run(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetAllCharacters(): Promise<CharacterSheetData[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const rows = await txPromise<CharacterSheetData[]>(db, STORE_CHARACTERS, 'readonly', (s) => s.getAll());
    return rows.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  } catch {
    return [];
  }
}

export async function idbGetCharacter(id: string): Promise<CharacterSheetData | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const row = await txPromise<CharacterSheetData | undefined>(db, STORE_CHARACTERS, 'readonly', (s) => s.get(id));
    return row ?? null;
  } catch {
    return null;
  }
}

export async function idbPutCharacter(character: CharacterSheetData): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await txPromise(db, STORE_CHARACTERS, 'readwrite', (s) => s.put(character));
  } catch (err) {
    console.warn('[OfflineDB] Failed to cache character:', err);
  }
}

export async function idbPutAllCharacters(characters: CharacterSheetData[]): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
      const store = tx.objectStore(STORE_CHARACTERS);
      for (const c of characters) {
        store.put(c);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbDeleteCharacter(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await txPromise(db, STORE_CHARACTERS, 'readwrite', (s) => s.delete(id));
  } catch {}
}

export async function idbSaveCompendium(catalog: CompendiumCatalog): Promise<string> {
  const cachedAt = new Date().toISOString();
  const db = await openDb();
  if (!db) return cachedAt;
  try {
    const rec: StoredCompendiumRecord = { key: 'catalog', catalog, cachedAt };
    await txPromise(db, STORE_COMPENDIUM, 'readwrite', (s) => s.put(rec));
  } catch (err) {
    console.warn('[OfflineDB] Failed to cache compendium:', err);
  }
  return cachedAt;
}

export async function idbLoadCompendium(): Promise<StoredCompendiumRecord | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const rec = await txPromise<StoredCompendiumRecord | undefined>(db, STORE_COMPENDIUM, 'readonly', (s) =>
      s.get('catalog')
    );
    return rec ?? null;
  } catch {
    return null;
  }
}

export async function idbQueuePendingOp(op: PendingOp): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await txPromise(db, STORE_PENDING, 'readwrite', (s) => s.put(op));
  } catch {}
}

export async function idbGetPendingOp(id: string): Promise<PendingOp | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const op = await txPromise<PendingOp | undefined>(db, STORE_PENDING, 'readonly', (s) => s.get(id));
    return op ?? null;
  } catch {
    return null;
  }
}

export async function idbGetAllPendingOps(): Promise<PendingOp[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    return await txPromise<PendingOp[]>(db, STORE_PENDING, 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function idbRemovePendingOp(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await txPromise(db, STORE_PENDING, 'readwrite', (s) => s.delete(id));
  } catch {}
}

export async function idbSaveMonsters(monsters: CompendiumMonster[]): Promise<string> {
  const cachedAt = new Date().toISOString();
  const db = await openDb();
  if (!db) return cachedAt;
  try {
    await txPromise(db, STORE_COMPENDIUM, 'readwrite', (s) =>
      s.put({ key: 'monsters', monsters, cachedAt })
    );
  } catch (err) {
    console.warn('[OfflineDB] Failed to cache monsters:', err);
  }
  return cachedAt;
}

export async function idbLoadMonsters(): Promise<CompendiumMonster[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const rec = await txPromise<{ key: string; monsters?: CompendiumMonster[] } | undefined>(
      db,
      STORE_COMPENDIUM,
      'readonly',
      (s) => s.get('monsters')
    );
    return rec?.monsters ?? [];
  } catch {
    return [];
  }
}

export async function getOfflineSummary(): Promise<OfflineSummary> {
  const db = await openDb();
  if (!db) {
    return {
      supported: false,
      characterCount: 0,
      pendingCount: 0,
      compendiumCachedAt: null,
      compendiumCounts: { ...EMPTY_COUNTS },
      monstersCachedCount: 0
    };
  }
  const [chars, pending, comp, monsters] = await Promise.all([
    idbGetAllCharacters(),
    idbGetAllPendingOps(),
    idbLoadCompendium(),
    idbLoadMonsters()
  ]);
  const counts = comp?.catalog?.counts ?? { ...EMPTY_COUNTS };
  return {
    supported: true,
    characterCount: chars.length,
    pendingCount: pending.length,
    compendiumCachedAt: comp?.cachedAt ?? null,
    compendiumCounts: {
      ...counts,
      monsters: monsters.length || counts.monsters || 0,
      rules: comp?.catalog?.rules?.length ?? counts.rules ?? 0
    },
    monstersCachedCount: monsters.length
  };
}

export async function buildOfflineBackupPayload(): Promise<{
  exportedAt: string;
  app: string;
  characters: CharacterSheetData[];
  compendium: CompendiumCatalog | null;
  monsters: CompendiumMonster[];
}> {
  const [characters, comp, monsters] = await Promise.all([
    idbGetAllCharacters(),
    idbLoadCompendium(),
    idbLoadMonsters()
  ]);
  return {
    exportedAt: new Date().toISOString(),
    app: 'forgebeyond',
    characters,
    compendium: comp?.catalog ?? null,
    monsters
  };
}
