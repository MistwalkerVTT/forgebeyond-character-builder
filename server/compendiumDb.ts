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
  CompendiumMonster,
  CompendiumRule,
  CompendiumSpecies,
  CompendiumSpell,
  CompendiumSubclass
} from '../src/types/compendium';

function resolveDataDir(): string {
  const custom = (process.env.OFFLINE_RESERVE_DIR || '').trim();
  if (custom) return path.resolve(custom);
  return path.resolve(process.cwd(), 'data');
}

export function getReservePaths(overrideDir?: string) {
  const dataDir = overrideDir ? path.resolve(overrideDir) : resolveDataDir();
  return {
    dataDir,
    rawDir: path.join(dataDir, 'raw'),
    sqlitePath: path.join(dataDir, 'reserve.sqlite'),
    legacySqlitePath: path.join(dataDir, 'compendium.sqlite'),
    snapshotGzPath: path.join(dataDir, 'compendium_snapshot.json.gz'),
    manifestPath: path.join(dataDir, 'MANIFEST.json')
  };
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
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

const dbCache = new Map<string, any>();

function getDb(overrideDir?: string): any | null {
  if (!DatabaseSyncCtor) return null;
  const paths = getReservePaths(overrideDir);
  const targetPath =
    fs.existsSync(paths.sqlitePath) || !fs.existsSync(paths.legacySqlitePath)
      ? paths.sqlitePath
      : paths.legacySqlitePath;

  if (dbCache.has(targetPath)) return dbCache.get(targetPath);

  ensureDir(paths.dataDir);
  const db = new DatabaseSyncCtor(targetPath);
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
    CREATE TABLE IF NOT EXISTS monsters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cr REAL,
      type TEXT,
      size TEXT,
      edition TEXT,
      source TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rules (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      source TEXT,
      data_json TEXT NOT NULL
    );
  `);
  dbCache.set(targetPath, db);
  return db;
}

/**
 * Save raw unmodified D&D Beyond JSON payloads into <reserveDir>/raw/<category>.json.gz
 * for zero-data-loss archival.
 */
export function saveRawArchive(category: string, payload: unknown, overrideDir?: string): { path: string; bytes: number } {
  const paths = getReservePaths(overrideDir);
  ensureDir(paths.rawDir);
  const safeName = category.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const outPath = path.join(paths.rawDir, `${safeName}.json.gz`);
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(payload), 'utf-8'));
  fs.writeFileSync(outPath, gz);
  return { path: outPath, bytes: gz.length };
}

export function saveCatalogToOfflineDb(catalog: CompendiumCatalog, overrideDir?: string): void {
  const paths = getReservePaths(overrideDir);
  ensureDir(paths.dataDir);

  // 1. Merge-only upsert into SQLite (NEVER deletes previously harvested records)
  const db = getDb(overrideDir);
  if (db) {
    db.exec('BEGIN TRANSACTION');
    try {
      const upsertMeta = db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)');
      upsertMeta.run('syncedAt', catalog.syncedAt || new Date().toISOString());
      upsertMeta.run('cobaltConnected', String(Boolean(catalog.cobaltConnected)));

      const upsertSpecies = db.prepare('INSERT OR REPLACE INTO species (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const s of catalog.species || []) {
        upsertSpecies.run(s.id, s.name, s.edition || '2024', s.source || '', JSON.stringify(s));
      }

      const upsertClass = db.prepare('INSERT OR REPLACE INTO classes (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      const upsertSub = db.prepare('INSERT OR REPLACE INTO subclasses (id, class_id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?, ?)');
      for (const c of catalog.classes || []) {
        upsertClass.run(c.id, c.name, c.edition || '2024', c.source || '', JSON.stringify(c));
        for (const sc of c.subclasses || []) {
          upsertSub.run(sc.id, c.id, sc.name, sc.edition || c.edition || '2024', sc.source || '', JSON.stringify(sc));
        }
      }

      const upsertBg = db.prepare('INSERT OR REPLACE INTO backgrounds (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const b of catalog.backgrounds || []) {
        upsertBg.run(b.id, b.name, b.edition || '2024', b.source || '', JSON.stringify(b));
      }

      const upsertFeat = db.prepare('INSERT OR REPLACE INTO feats (id, name, edition, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const f of catalog.feats || []) {
        upsertFeat.run(f.id, f.name, f.edition || '2024', f.source || '', JSON.stringify(f));
      }

      const upsertSpell = db.prepare('INSERT OR REPLACE INTO spells (id, name, level, edition, source, data_json) VALUES (?, ?, ?, ?, ?, ?)');
      for (const sp of catalog.spells || []) {
        upsertSpell.run(sp.id, sp.name, sp.level ?? 0, sp.edition || '2024', sp.source || '', JSON.stringify(sp));
      }

      const upsertItem = db.prepare('INSERT OR REPLACE INTO items (id, name, category, source, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const it of catalog.items || []) {
        upsertItem.run(it.id, it.name, it.category || 'gear', it.source || '', JSON.stringify(it));
      }

      const upsertMonster = db.prepare(
        'INSERT OR REPLACE INTO monsters (id, name, cr, type, size, edition, source, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const m of catalog.monsters || []) {
        upsertMonster.run(
          m.id,
          m.name,
          typeof m.cr === 'number' ? m.cr : 0,
          m.type || 'Unknown',
          m.size || 'Medium',
          m.edition || '2014',
          m.source || 'D&D Beyond',
          JSON.stringify(m)
        );
      }

      const upsertRule = db.prepare(
        'INSERT OR REPLACE INTO rules (id, category, name, source, data_json) VALUES (?, ?, ?, ?, ?)'
      );
      for (const r of catalog.rules || []) {
        upsertRule.run(r.id, r.category || 'rule', r.name, r.source || 'D&D Beyond', JSON.stringify(r));
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // 2. Write compressed gzipped snapshot (merged state) for fast private cloud backup & fallback
  const merged = loadCatalogFromOfflineDb(overrideDir) || catalog;
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(merged), 'utf-8'));
  fs.writeFileSync(paths.snapshotGzPath, gz);
}

export function loadCatalogFromOfflineDb(overrideDir?: string): CompendiumCatalog | null {
  const paths = getReservePaths(overrideDir);

  // 1. Prefer SQLite offline DB
  const db = getDb(overrideDir);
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
      const monsters = (db.prepare('SELECT data_json FROM monsters ORDER BY cr ASC, name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumMonster
      );
      const rules = (db.prepare('SELECT data_json FROM rules ORDER BY category ASC, name ASC').all() as { data_json: string }[]).map(
        (r) => JSON.parse(r.data_json) as CompendiumRule
      );

      if (classes.length > 0 || items.length > 0 || monsters.length > 0) {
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
            items: items.length,
            monsters: monsters.length,
            rules: rules.length
          },
          species,
          classes: hydratedClasses,
          backgrounds,
          feats,
          spells,
          items,
          monsters,
          rules
        };
      }
    } catch (err) {
      console.warn('[CompendiumDB] SQLite read error:', err);
    }
  }

  // 2. Fallback to local gzipped snapshot
  if (fs.existsSync(paths.snapshotGzPath)) {
    try {
      const raw = zlib.gunzipSync(fs.readFileSync(paths.snapshotGzPath)).toString('utf-8');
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

export async function pushSnapshotToPrivateCloud(overrideDir?: string): Promise<boolean> {
  const cfg = getPrivateCloudConfig();
  const paths = getReservePaths(overrideDir);
  if (!cfg || !fs.existsSync(paths.snapshotGzPath)) return false;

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

    const contentBase64 = fs.readFileSync(paths.snapshotGzPath).toString('base64');
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: `Update private offline compendium reserve (${new Date().toISOString()})`,
        content: contentBase64,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      console.warn('[PrivateCloudStore] Push failed:', putRes.status, await putRes.text());
      return false;
    }
    console.log('[PrivateCloudStore] Pushed gzipped compendium reserve to private storage.');
    return true;
  } catch (err) {
    console.warn('[PrivateCloudStore] Push error:', err);
    return false;
  }
}

export async function hydrateFromPrivateCloud(overrideDir?: string): Promise<CompendiumCatalog | null> {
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
    saveCatalogToOfflineDb(catalog, overrideDir);
    console.log(
      `[PrivateCloudStore] Hydrated offline SQLite DB from private cloud: ${catalog.counts.species} species, ${catalog.counts.classes} classes, ${catalog.counts.backgrounds} backgrounds, ${catalog.counts.feats} feats, ${catalog.counts.spells} spells, ${catalog.counts.items} items, ${catalog.counts.monsters ?? catalog.monsters?.length ?? 0} monsters, ${catalog.counts.rules ?? catalog.rules?.length ?? 0} rules.`
    );
    return catalog;
  } catch (err) {
    console.warn('[PrivateCloudStore] Hydrate error:', err);
    return null;
  }
}

export function getOfflineDbDiagnostics(overrideDir?: string) {
  const paths = getReservePaths(overrideDir);
  const sqliteFile = fs.existsSync(paths.sqlitePath) ? paths.sqlitePath : paths.legacySqlitePath;
  return {
    reserveDir: paths.dataDir,
    sqliteSupported: Boolean(DatabaseSyncCtor),
    sqliteExists: fs.existsSync(sqliteFile),
    snapshotExists: fs.existsSync(paths.snapshotGzPath),
    privateCloudConfigured: hasPrivateCloudStore(),
    sqliteSizeBytes: fs.existsSync(sqliteFile) ? fs.statSync(sqliteFile).size : 0
  };
}
