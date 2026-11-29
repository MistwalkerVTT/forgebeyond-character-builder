import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import { getCachedCatalog, getCobaltStatus, initCompendiumStore, syncCatalogFromDdb } from './cobaltSync';
import {
  deleteCharacterById,
  getCharacterById,
  listAllCharacters,
  upsertCharacter
} from './characterStore';

const app = express();
const PORT = Number(process.env.PORT || 4177);

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ddb-character-builder', timestamp: new Date().toISOString() });
});

// Cobalt & Compendium routes
app.get('/api/cobalt/status', (_req, res) => {
  res.json(getCobaltStatus());
});

app.get('/api/compendium', (_req, res) => {
  res.json(getCachedCatalog());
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

// Character CRUD routes (local/hosted JSON store; frontend also mirrors to Firestore when configured)
app.get('/api/characters', (req, res) => {
  const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : undefined;
  res.json({ characters: listAllCharacters(ownerId) });
});

app.get('/api/characters/:id', (req, res) => {
  const char = getCharacterById(req.params.id);
  if (!char) return res.status(404).json({ error: 'Character not found' });
  res.json({ character: char });
});

app.post('/api/characters', (req, res) => {
  const payload = req.body?.character || req.body;
  if (!payload || !payload.id) {
    return res.status(400).json({ error: 'Character payload with id is required' });
  }
  const saved = upsertCharacter(payload);
  res.json({ character: saved });
});

app.put('/api/characters/:id', (req, res) => {
  const payload = req.body?.character || req.body;
  if (!payload) return res.status(400).json({ error: 'Character payload required' });
  const saved = upsertCharacter({ ...payload, id: req.params.id });
  res.json({ character: saved });
});

app.delete('/api/characters/:id', (req, res) => {
  const removed = deleteCharacterById(req.params.id);
  res.json({ success: removed });
});

// Serve Vite production build if present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

initCompendiumStore()
  .catch((err) => console.warn('[ForgeBeyond] Startup hydration warning:', err))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`[ForgeBeyond] Standalone D&D 5e Character Builder API listening on http://localhost:${PORT}`);
    });
  });
