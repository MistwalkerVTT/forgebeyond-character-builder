import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import type { CharacterSheetData } from '../../src/types/character';
import type { CompendiumCatalog } from '../../src/types/compendium';
import { getCachedCatalog, syncCatalogFromDdb } from '../../server/cobaltSync';

const CATALOG_KEY = 'ddb_catalog_v1';
const CHAR_INDEX_KEY = 'characters_all_v1';

function getBlobStore() {
  return getStore('forgebeyond-data');
}

async function readCatalogFromBlobs(): Promise<CompendiumCatalog> {
  try {
    const store = getBlobStore();
    const cached = (await store.get(CATALOG_KEY, { type: 'json' })) as CompendiumCatalog | null;
    if (cached && cached.counts) return cached;
  } catch (err) {
    console.warn('[NetlifyAPI] Blob catalog read fallback:', err);
  }
  return getCachedCatalog();
}

async function writeCatalogToBlobs(catalog: CompendiumCatalog): Promise<void> {
  try {
    const store = getBlobStore();
    await store.setJSON(CATALOG_KEY, catalog);
  } catch (err) {
    console.warn('[NetlifyAPI] Blob catalog write warning:', err);
  }
}

async function readAllCharacters(): Promise<CharacterSheetData[]> {
  try {
    const store = getBlobStore();
    const list = (await store.get(CHAR_INDEX_KEY, { type: 'json' })) as CharacterSheetData[] | null;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function writeAllCharacters(chars: CharacterSheetData[]): Promise<void> {
  const store = getBlobStore();
  await store.setJSON(CHAR_INDEX_KEY, chars);
}

export default async (req: Request, _context: Context) => {
  const url = new URL(req.url);
  // Normalize path whether invoked at /api/... or /.netlify/functions/api/...
  const route = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '') || '/';
  const method = req.method.toUpperCase();

  try {
    // 1. Health check
    if (route === '/health' && method === 'GET') {
      return Response.json({
        ok: true,
        service: 'forgebeyond-netlify',
        timestamp: new Date().toISOString()
      });
    }

    // 2. Cobalt status
    if (route === '/cobalt/status' && method === 'GET') {
      const token = (
        process.env.DND_BEYOND_DM_COBALT_SESSION ||
        process.env.DND_BEYOND_COBALT_SESSION ||
        ''
      ).trim();
      const catalog = await readCatalogFromBlobs();
      return Response.json({
        hasServerCobalt: token.length > 15,
        tokenPreview: token.length > 15 ? `${token.slice(0, 4)}...${token.slice(-4)}` : null,
        cobaltConnected: catalog.cobaltConnected || token.length > 15,
        syncedAt: catalog.syncedAt,
        counts: catalog.counts
      });
    }

    // 3. Compendium catalog
    if (route === '/compendium' && method === 'GET') {
      const catalog = await readCatalogFromBlobs();
      return Response.json(catalog, {
        headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' }
      });
    }

    // 4. Cobalt live sync -> persists to Netlify Blobs
    if (route === '/cobalt/sync' && method === 'POST') {
      const body: any = await req.json().catch(() => ({}));
      const userToken = typeof body?.cobaltToken === 'string' ? body.cobaltToken : undefined;
      const catalog = await syncCatalogFromDdb(userToken);
      await writeCatalogToBlobs(catalog);
      return Response.json({
        success: true,
        cobaltConnected: catalog.cobaltConnected,
        syncedAt: catalog.syncedAt,
        counts: catalog.counts
      });
    }

    // 5. Characters list / create
    if (route === '/characters' && method === 'GET') {
      const ownerId = url.searchParams.get('ownerId');
      const all = await readAllCharacters();
      const filtered = ownerId
        ? all.filter((c) => c.ownerId === ownerId || c.preferences?.privacy === 'public')
        : all;
      return Response.json({ characters: filtered });
    }

    if (route === '/characters' && method === 'POST') {
      const body: any = await req.json().catch(() => ({}));
      const payload = body?.character || body;
      if (!payload?.id) {
        return Response.json({ error: 'Character payload with id is required' }, { status: 400 });
      }
      const all = await readAllCharacters();
      const now = new Date().toISOString();
      const saved: CharacterSheetData = {
        ...payload,
        createdAt: payload.createdAt || now,
        updatedAt: now
      };
      const idx = all.findIndex((c) => c.id === saved.id);
      if (idx >= 0) all[idx] = saved;
      else all.unshift(saved);
      await writeAllCharacters(all);
      return Response.json({ character: saved });
    }

    // 6. Single character GET / PUT / DELETE
    const charMatch = route.match(/^\/characters\/([^/]+)$/);
    if (charMatch) {
      const id = decodeURIComponent(charMatch[1]);
      if (method === 'GET') {
        const all = await readAllCharacters();
        const found = all.find((c) => c.id === id);
        if (!found) return Response.json({ error: 'Character not found' }, { status: 404 });
        return Response.json({ character: found });
      }
      if (method === 'PUT') {
        const body: any = await req.json().catch(() => ({}));
        const payload = body?.character || body;
        if (!payload) return Response.json({ error: 'Character payload required' }, { status: 400 });
        const all = await readAllCharacters();
        const now = new Date().toISOString();
        const saved: CharacterSheetData = {
          ...payload,
          id,
          createdAt: payload.createdAt || now,
          updatedAt: now
        };
        const idx = all.findIndex((c) => c.id === id);
        if (idx >= 0) all[idx] = saved;
        else all.unshift(saved);
        await writeAllCharacters(all);
        return Response.json({ character: saved });
      }
      if (method === 'DELETE') {
        const all = await readAllCharacters();
        const next = all.filter((c) => c.id !== id);
        await writeAllCharacters(next);
        return Response.json({ success: next.length !== all.length });
      }
    }

    return Response.json({ error: `Not found: ${method} ${route}` }, { status: 404 });
  } catch (err: any) {
    console.error('[NetlifyAPI] Error:', err);
    return Response.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
};

export const config: Config = {
  path: '/api/*'
};
