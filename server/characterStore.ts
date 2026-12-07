import fs from 'fs';
import path from 'path';
import type { CharacterSheetData } from '../src/types/character';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CHARACTERS_FILE = path.join(DATA_DIR, 'characters.json');

const FB_PROJECT = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0800395076';
const FB_DATABASE =
  process.env.FIREBASE_DATABASE_ID || 'ai-studio-mistwalker20-0d1b066f-0f5c-4269-bdde-98898ca59b88';
const FIRESTORE_DOCS_ROOT = FB_PROJECT
  ? `https://firestore.googleapis.com/v1/projects/${FB_PROJECT}/databases/${FB_DATABASE}/documents`
  : '';
const FIRESTORE_BASE = FIRESTORE_DOCS_ROOT ? `${FIRESTORE_DOCS_ROOT}/characters` : '';

const DOC_PREFIX = 'fb_';

function toSafeDocId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110);
  return clean.startsWith(DOC_PREFIX) ? clean : `${DOC_PREFIX}${clean}`;
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalFile(): CharacterSheetData[] {
  ensureDir();
  try {
    if (!fs.existsSync(CHARACTERS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(CHARACTERS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFile(list: CharacterSheetData[]) {
  try {
    ensureDir();
    fs.writeFileSync(CHARACTERS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch {}
}

let cache: Map<string, CharacterSheetData> | null = null;
let lastCloudSyncAt = 0;
const CLOUD_TTL_MS = 15_000;

async function hydrateFromCloud(force = false): Promise<Map<string, CharacterSheetData>> {
  if (cache && !force && Date.now() - lastCloudSyncAt < CLOUD_TTL_MS) {
    return cache;
  }

  const map = new Map<string, CharacterSheetData>();
  // Seed from local disk first
  for (const c of readLocalFile()) {
    if (c?.id) map.set(c.id, c);
  }

  // Query ONLY ForgeBeyond documents directly via Firestore runQuery (_app == 'forgebeyond')
  // Fast single-request fetch that never gets truncated by MistWalker documents in the shared collection.
  if (FIRESTORE_DOCS_ROOT) {
    try {
      const res = await fetch(`${FIRESTORE_DOCS_ROOT}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'characters' }],
            where: {
              fieldFilter: {
                field: { fieldPath: '_app' },
                op: 'EQUAL',
                value: { stringValue: 'forgebeyond' }
              }
            }
          }
        })
      });
      if (res.ok) {
        const rows: any[] = await res.json();
        for (const row of Array.isArray(rows) ? rows : []) {
          const fields = row?.document?.fields || {};
          if (fields._app?.stringValue !== 'forgebeyond') continue;
          const raw = fields.payloadJson?.stringValue;
          if (!raw) continue;
          try {
            const parsed: CharacterSheetData = JSON.parse(raw);
            if (parsed?.id) {
              const existing = map.get(parsed.id);
              if (
                !existing ||
                new Date(parsed.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime()
              ) {
                map.set(parsed.id, parsed);
              }
            }
          } catch {}
        }
        lastCloudSyncAt = Date.now();
      }
    } catch (err) {
      console.warn('[CharacterStore] Cloud hydration fallback to local cache:', err);
    }
  }

  cache = map;
  writeLocalFile(Array.from(map.values()));
  return map;
}

export async function listAllCharacters(ownerId?: string): Promise<CharacterSheetData[]> {
  const map = await hydrateFromCloud();
  const all = Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );
  if (!ownerId) return all;
  return all.filter((c) => c.ownerId === ownerId || c.preferences?.privacy !== 'private');
}

export async function getCharacterById(id: string): Promise<CharacterSheetData | null> {
  const map = await hydrateFromCloud();
  const cached = map.get(id);
  if (cached) return cached;

  // Direct point-lookup in Firestore in case it was just created
  if (FIRESTORE_BASE) {
    try {
      const res = await fetch(`${FIRESTORE_BASE}/${toSafeDocId(id)}`);
      if (res.ok) {
        const doc: any = await res.json();
        const raw = doc?.fields?.payloadJson?.stringValue;
        if (raw) {
          const parsed: CharacterSheetData = JSON.parse(raw);
          map.set(parsed.id, parsed);
          writeLocalFile(Array.from(map.values()));
          return parsed;
        }
      }
    } catch {}
  }
  return null;
}

export async function upsertCharacter(character: CharacterSheetData): Promise<CharacterSheetData> {
  const map = await hydrateFromCloud();
  const now = new Date().toISOString();
  const updated: CharacterSheetData = {
    ...character,
    createdAt: character.createdAt || now,
    updatedAt: now
  };

  map.set(updated.id, updated);
  writeLocalFile(Array.from(map.values()));

  if (FIRESTORE_BASE) {
    try {
      const docId = toSafeDocId(updated.id);
      const res = await fetch(`${FIRESTORE_BASE}/${docId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            _app: { stringValue: 'forgebeyond' },
            id: { stringValue: updated.id },
            name: { stringValue: updated.name || 'Unnamed Hero' },
            ownerId: { stringValue: updated.ownerId || '' },
            ownerName: { stringValue: updated.ownerName || '' },
            updatedAt: { stringValue: updated.updatedAt },
            payloadJson: { stringValue: JSON.stringify(updated) }
          }
        })
      });
      if (!res.ok) {
        console.warn('[CharacterStore] Firestore save HTTP', res.status);
      }
    } catch (err) {
      console.warn('[CharacterStore] Firestore save error:', err);
    }
  }

  return updated;
}

export async function deleteCharacterById(id: string): Promise<boolean> {
  const map = await hydrateFromCloud();
  const existed = map.delete(id);
  writeLocalFile(Array.from(map.values()));

  if (FIRESTORE_BASE) {
    try {
      await fetch(`${FIRESTORE_BASE}/${toSafeDocId(id)}`, { method: 'DELETE' });
    } catch (err) {
      console.warn('[CharacterStore] Firestore delete error:', err);
    }
  }
  return existed;
}

export function isCloudPersistenceEnabled(): boolean {
  return Boolean(FIRESTORE_BASE);
}
