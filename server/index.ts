import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import { getCachedCatalog, getCobaltStatus, initCompendiumStore, syncCatalogFromDdb } from './cobaltSync';
import { importDdbCharacterByUrl } from './ddbImporter';
import { broadcastToChannel, recordAndBroadcastCampaignRoll, registerSseClient } from './liveHub';
import {
  deleteCharacterById,
  getCharacterById,
  isCloudPersistenceEnabled,
  listAllCharacters,
  upsertCharacter
} from './characterStore';
import { loginAccount, registerAccount, verifySessionToken } from './authStore';

const app = express();
const PORT = Number(process.env.PORT || 4177);

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ddb-character-builder',
    cloudPersistence: isCloudPersistenceEnabled(),
    timestamp: new Date().toISOString()
  });
});

// Player Account Auth routes (cloud-backed in Firestore)
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, displayName } = req.body || {};
    const result = await registerAccount(String(username || ''), String(password || ''), displayName ? String(displayName) : undefined);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const result = await loginAccount(String(username || ''), String(password || ''));
    res.json(result);
  } catch (err: any) {
    res.status(401).json({ error: err?.message || 'Invalid credentials' });
  }
});

app.get('/api/auth/me', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const user = verifySessionToken(token);
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  res.json({ user });
});

// Cobalt & Compendium routes
app.get('/api/cobalt/status', (_req, res) => {
  res.json(getCobaltStatus());
});

app.get('/api/compendium', (_req, res) => {
  const cat = getCachedCatalog();
  // Serve core character-builder catalog cleanly while exposing monsters/rules counts;
  // full Bestiary is served via /api/monsters so initial boot stays fast.
  res.json({
    ...cat,
    monsters: undefined,
    counts: {
      ...cat.counts,
      monsters: cat.monsters?.length ?? cat.counts.monsters ?? 0,
      rules: cat.rules?.length ?? cat.counts.rules ?? 0
    }
  });
});

app.get('/api/monsters', (req, res) => {
  const cat = getCachedCatalog();
  let list = cat.monsters || [];
  const typeQ = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : '';
  const searchQ = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const maxCrRaw = typeof req.query.maxCr === 'string' ? parseFloat(req.query.maxCr) : NaN;

  if (typeQ && typeQ !== 'all') {
    list = list.filter((m) => m.type.toLowerCase().includes(typeQ));
  }
  if (!Number.isNaN(maxCrRaw)) {
    list = list.filter((m) => m.cr <= maxCrRaw);
  }
  if (searchQ) {
    list = list.filter((m) => m.name.toLowerCase().includes(searchQ) || m.type.toLowerCase().includes(searchQ));
  }
  res.json({ total: list.length, monsters: list });
});

app.get('/api/rules', (_req, res) => {
  const cat = getCachedCatalog();
  res.json({ total: cat.rules?.length ?? 0, rules: cat.rules || [] });
});

app.post('/api/cobalt/sync', async (req, res) => {
  try {
    const userToken = typeof req.body?.cobaltToken === 'string' ? req.body.cobaltToken : undefined;
    const catalog = await syncCatalogFromDdb(userToken);
    res.json({
      success: true,
      cobaltConnected: catalog.cobaltConnected,
      syncedAt: catalog.syncedAt,
      counts: catalog.counts
    });
  } catch (err: any) {
    console.error('[Server] Cobalt sync failed:', err);
    res.status(500).json({ error: err?.message || 'Cobalt sync failed' });
  }
});

app.post('/api/cobalt/import-character', async (req, res) => {
  try {
    const { urlOrId, ownerId, ownerName, cobaltToken } = req.body || {};
    if (!urlOrId) return res.status(400).json({ error: 'D&D Beyond character URL or ID is required.' });
    const imported = await importDdbCharacterByUrl(
      String(urlOrId),
      String(ownerId || 'guest'),
      String(ownerName || 'Adventurer'),
      typeof cobaltToken === 'string' ? cobaltToken : undefined
    );
    const saved = await upsertCharacter(imported);
    res.json({ success: true, character: saved });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Failed to import character from D&D Beyond.' });
  }
});

// Character CRUD routes (permanently backed by Firestore cloud storage + local cache)
app.get('/api/characters', async (req, res) => {
  try {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : undefined;
    const characters = await listAllCharacters(ownerId);
    res.json({ characters });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load characters' });
  }
});

app.get('/api/characters/:id', async (req, res) => {
  try {
    const char = await getCharacterById(req.params.id);
    if (!char) return res.status(404).json({ error: 'Character not found' });
    res.json({ character: char });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load character' });
  }
});

app.post('/api/characters', async (req, res) => {
  try {
    const payload = req.body?.character || req.body;
    if (!payload || !payload.id) {
      return res.status(400).json({ error: 'Character payload with id is required' });
    }
    const saved = await upsertCharacter(payload);
    res.json({ character: saved });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to save character' });
  }
});

app.put('/api/characters/:id', async (req, res) => {
  try {
    const payload = req.body?.character || req.body;
    if (!payload) return res.status(400).json({ error: 'Character payload required' });
    const saved = await upsertCharacter({ ...payload, id: req.params.id });
    // Push live update to every connected device & ?view=dm tab immediately
    broadcastToChannel(`char:${req.params.id}`, { type: 'character-updated', character: saved });
    res.json({ character: saved });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to save character' });
  }
});

// Real-Time SSE Streams (Live Character Sync & Shared Campaign Game Log)
app.get('/api/live/character/:id', (req, res) => {
  registerSseClient(`char:${req.params.id}`, res);
});

app.get('/api/live/campaign/:roomId', (req, res) => {
  const cleanRoom = String(req.params.roomId || '').trim().toLowerCase();
  registerSseClient(`campaign:${cleanRoom}`, res);
});

app.post('/api/live/campaign/:roomId/roll', (req, res) => {
  const cleanRoom = String(req.params.roomId || '').trim().toLowerCase();
  const roll = req.body?.roll;
  if (!cleanRoom || !roll) return res.status(400).json({ error: 'roomId and roll are required' });
  recordAndBroadcastCampaignRoll(cleanRoom, roll);
  res.json({ ok: true });
});

app.delete('/api/characters/:id', async (req, res) => {
  try {
    const removed = await deleteCharacterById(req.params.id);
    res.json({ success: removed });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete character' });
  }
});

// Serve Vite production build if present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.get('/sw.js', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(path.join(distDir, 'sw.js'));
  });
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[ForgeBeyond] Standalone D&D 5e Character Builder API listening on http://localhost:${PORT}`);
  // Automatically hydrate offline DB / private cloud, and auto-sync Cobalt on boot so full 800+ spells are always ready
  initCompendiumStore()
    .then(async (cat) => {
      const status = getCobaltStatus();
      if (cat.counts.spells < 100 && status.hasServerCobalt) {
        console.log('[ForgeBeyond] Boot catalog has only SRD fallback — auto-syncing full Cobalt compendium...');
        const synced = await syncCatalogFromDdb();
        console.log(
          `[ForgeBeyond] Auto-sync complete: ${synced.counts.spells} spells, ${synced.counts.items} items, ${synced.counts.species} species, ${synced.counts.classes} classes.`
        );
      }
    })
    .catch((err) => {
      console.warn('[ForgeBeyond] Startup compendium init/sync warning:', err?.message || err);
    });
});
