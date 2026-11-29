import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createRequire } from 'module';
import type {
  CompendiumBackground,
  CompendiumCatalog,
  CompendiumClass,
  CompendiumFeat,
  CompendiumItem,
  CompendiumSpecies,
  CompendiumSpell,
  CompendiumSubclass
} from '../src/types/compendium';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SQLITE_PATH = path.join(DATA_DIR, 'compendium.sqlite');
const SNAPSHOT_GZ_PATH = path.join(DATA_DIR, 'compendium_snapshot.json.gz');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Dynamically load Node 22.5+/24 built-in node:sqlite if available (works in both ESM and CJS)
let DatabaseSyncCtor: any = null;
try {
  const reqFn = typeof require === 'function' ? require : createRequire(import.meta.url);
  const sqliteMod = reqFn('node:sqlite');
  DatabaseSyncCtor = sqliteMod.DatabaseSync;
} catch {
  DatabaseSyncCtor = null;
}

let dbInstance: any = null;

function getDb(): any | null {
  if (!DatabaseSyncCtor) return null;
  if (dbInstance) return dbInstance;
  ensureDataDir();
  const db = new DatabaseSyncCtor(SQLITE_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS species (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subclasses (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      name TEXT NOT NULL,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS backgrounds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS feats (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS spells (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      level INTEGER,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
  `);
  dbInstance = db;
  return db;
}

export function saveCatalogToOfflineDb(catalog: CompendiumCatalog): void {
  ensureDataDir();

  // 1. Merge-only upsert into SQLite (never wipes previously harvested records)
  const db = getDb();
  if (db) {
    db.exec('BEGIN TRANSACTION');
    try {
      const upsertMeta = db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)');
      upsertMeta.run('syncedAt', catalog.syncedAt || new Date().toISOString());
      upsertMeta.run('cobaltConnected', String(Boolean(catalog.cobaltConnected)));

      const upsertSpecies = db.prepare('INSERT OR REPLACE INTO species (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const s of catalog.species) {
        upsertSpecies.run(s.id, s.name, s.edition || '2024', s.source || '', JSON.stringify(s));
      }

      const upsertClass = db.prepare('INSERT OR REPLACE INTO classes (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      const upsertSub = db.prepare('INSERT OR REPLACE INTO subclasses (id, class_id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?, ?)');
      for (const c of catalog.classes) {
        upsertClass.run(c.id, c.name, c.edition || '2024', c.source || '', JSON.stringify(c));
        for (const sc of c.subclasses || []) {
          upsertSub.run(sc.id, c.id, sc.name, sc.edition || c.edition || '2024', sc.source || '', JSON.stringify(sc));
        }
      }

      const upsertBg = db.prepare('INSERT OR REPLACE INTO backgrounds (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const b of catalog.backgrounds) {
        upsertBg.run(b.id, b.name, b.edition || '2024', b.source || '', JSON.stringify(b));
      }

      const upsertFeat = db.prepare('INSERT OR REPLACE INTO feats (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const f of catalog.feats) {
        upsertFeat.run(f.id, f.name, f.edition || '2024', f.source || '', JSON.stringify(f));
      }

      const upsertSpell = db.prepare('INSERT OR REPLACE INTO spells (id, name, level, edition, source, data_json) VALUES (?, ?, ?, ?, ?, ?)');
      for (const sp of catalog.spells) {
        upsertSpell.run(sp.id, sp.name, sp.level ?? 0, sp.edition || '2024', sp.source || '', JSON.stringify(sp));
      }

      const upsertItem = db.prepare('INSERT OR REPLACE INTO items (id, name, category, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const it of catalog.items) {
        upsertItem.run(it.id, it.name, it.category || 'gear', it.source || '', JSON.stringify(it));
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // 2. Also write compressed gzipped snapshot for fast private cloud backup & fallback
  const merged = loadCatalogFromOfflineDb() || catalog;
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(merged), 'utf-8'));
  fs.writeFileSync(SNAPSHOT_GZ_PATH, gz);
}

export function loadCatalogFromOfflineDb(): CompendiumCatalog | null {
  // 1. Prefer SQLite offline DB
  const db = getDb();
  if (db) {
    try {
      const metaRows = db.prepare('SELECT key, value FROM meta').all() as { key: string; value: string }[];
      const meta = Object.fromEntries(metaRows.map((r) => [r.key, r.value]));

      const species = (db.prepare('SELECT data_json FROM species ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumSpecies
      );
      const classes = (db.prepare('SELECT data_json FROM classes ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumClass
      );
      const subclasses = (db.prepare('SELECT data_json FROM subclasses ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumSubclass
      );
      const backgrounds = (db.prepare('SELECT data_json FROM backgrounds ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumBackground
      );
      const feats = (db.prepare('SELECT data_json FROM feats ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumFeat
      );
      const spells = (db.prepare('SELECT data_json FROM spells ORDER BY level ASC, name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumSpell
      );
      const items = (db.prepare('SELECT data_json FROM items ORDER BY name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumItem
      );

      if (classes.length > 0 || items.length > 0) {
        // Attach harvested subclasses to their parent classes
        const subsByClass = new Map<string, CompendiumSubclass[]>();
        for (const sc of subclasses) {
          const arr = subsByClass.get(sc.classId) || [];
          arr.push(sc);
          subsByClass.set(sc.classId, arr);
        }
        const hydratedClasses = classes.map((c) => {
          const scList = subsByClass.get(c.id);
          if (!scList || scList.length === 0) return c;
          const seen = new Set(scList.map((x) => x.name.toLowerCase()));
          const mergedSubs = [
            ...scList,
            ...(c.subclasses || []).filter((x) => !seen.has(x.name.toLowerCase()))
          ].sort((a, b) => a.name.localeCompare(b.name));
          return { ...c, subclasses: mergedSubs };
        });

        return {
          syncedAt: meta.syncedAt || null,
          cobaltConnected: meta.cobaltConnected === 'true',
          counts: {
            species: species.length,
            classes: hydratedClasses.length,
            backgrounds: backgrounds.length,
            feats: feats.length,
            spells: spells.length,
            items: items.length
          },
          species,
          classes: hydratedClasses,
          backgrounds,
          feats,
          spells,
          items
        };
      }
    } catch (err) {
      console.warn('[CompendiumDB] SQLite read error:', err);
    }
  }

  // 2. Fallback to local gzipped snapshot
  if (fs.existsSync(SNAPSHOT_GZ_PATH)) {
    try {
      const raw = zlib.gunzipSync(fs.readFileSync(SNAPSHOT_GZ_PATH)).toString('utf-8');
      return JSON.parse(raw) as CompendiumCatalog;
    } catch (err) {
      console.warn('[CompendiumDB] Gzip snapshot read error:', err);
    }
  }

  return null;
}

// ============================================================================
// PRIVATE CLOUD STORAGE BACKUP (Zero Copyrighted Content in Public Repo)
// Stores gzipped compendium snapshot in a private GitHub repository using
// PRIVATE_COMPENDIUM_REPO (e.g. "MistwalkerVTT/forgebeyond-private-compendium")
// and PRIVATE_COMPENDIUM_TOKEN (server-only PAT).
// ============================================================================

function getPrivateCloudConfig() {
  const repo = (process.env.PRIVATE_COMPENDIUM_REPO || '').trim();
  const token = (process.env.PRIVATE_COMPENDIUM_TOKEN || '').trim();
  if (!repo || !token) return null;
  return { repo, token };
}

export function hasPrivateCloudStore(): boolean {
  return Boolean(getPrivateCloudConfig());
}

export async function pushSnapshotToPrivateCloud(): Promise<boolean> {
  const cfg = getPrivateCloudConfig();
  if (!cfg || !fs.existsSync(SNAPSHOT_GZ_PATH)) return false;

  const apiUrl = `https://api.github.com/repos/${cfg.repo}/contents/compendium_snapshot.json.gz`;
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'ForgeBeyond-Compendium-Sync'
  };

  try {
    let sha: string | undefined;
    const getRes = await fetch(apiUrl, { headers });
    if (getRes.ok) {
      const existing: any = await getRes.json();
      sha = existing?.sha;
    }

    const contentBase64 = fs.readFileSync(SNAPSHOT_GZ_PATH).toString('base64');
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: `Update private offline compendium snapshot (${new Date().toISOString()})`,
        content: contentBase64,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      console.warn('[PrivateCloudStore] Push failed:', putRes.status, await putRes.text());
      return false;
    }
    console.log('[PrivateCloudStore] Pushed gzipped compendium snapshot to private storage.');
    return true;
  } catch (err) {
    console.warn('[PrivateCloudStore] Push error:', err);
    return false;
  }
}

export async function hydrateFromPrivateCloud(): Promise<CompendiumCatalog | null> {
  const cfg = getPrivateCloudConfig();
  if (!cfg) return null;

  const apiUrl = `https://api.github.com/repos/${cfg.repo}/contents/compendium_snapshot.json.gz`;
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github.raw+json',
    'User-Agent': 'ForgeBeyond-Compendium-Sync'
  };

  try {
    const res = await fetch(apiUrl, { headers });
    if (!res.ok) {
      console.warn('[PrivateCloudStore] Hydrate miss:', res.status);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const jsonText = zlib.gunzipSync(buf).toString('utf-8');
    const catalog = JSON.parse(jsonText) as CompendiumCatalog;
    saveCatalogToOfflineDb(catalog);
    console.log(
      `[PrivateCloudStore] Hydrated offline SQLite DB from private cloud: ${catalog.counts.species} species, ${catalog.counts.classes} classes, ${catalog.counts.backgrounds} backgrounds, ${catalog.counts.feats} feats, ${catalog.counts.spells} spells, ${catalog.counts.items} items.`
    );
    return catalog;
  } catch (err) {
    console.warn('[PrivateCloudStore] Hydrate error:', err);
    return null;
  }
}

export function getOfflineDbDiagnostics() {
  return {
    sqliteSupported: Boolean(DatabaseSyncCtor),
    sqliteExists: fs.existsSync(SQLITE_PATH),
    snapshotExists: fs.existsSync(SNAPSHOT_GZ_PATH),
    privateCloudConfigured: hasPrivateCloudStore(),
    sqliteSizeBytes: fs.existsSync(SQLITE_PATH) ? fs.statSync(SQLITE_PATH).size : 0
  };
}
