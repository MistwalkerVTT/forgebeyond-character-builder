import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { syncCatalogFromDdb } from '../server/cobaltSync';
import { getReservePaths, pushSnapshotToPrivateCloud } from '../server/compendiumDb';

const DEFAULT_RESERVE_DIR = 'g:\\Scott\\dnd\\ddb-offline-reserve';

async function main() {
  const reserveDir = (process.env.OFFLINE_RESERVE_DIR || DEFAULT_RESERVE_DIR).trim();
  const paths = getReservePaths(reserveDir);

  console.log('====================================================================');
  console.log(' ForgeBeyond — Full D&D Beyond Offline Reserve Archiver');
  console.log('====================================================================');
  console.log(`Target Reserve Directory : ${paths.dataDir}`);
  console.log(`SQLite Database          : ${paths.sqlitePath}`);
  console.log(`Raw JSON Archive Dir     : ${paths.rawDir}`);
  console.log(`Compressed Snapshot      : ${paths.snapshotGzPath}`);
  console.log('--------------------------------------------------------------------');

  const startedAt = Date.now();
  const catalog = await syncCatalogFromDdb(undefined, {
    includeMonsters: true,
    saveRaw: true,
    reserveDir,
    skipPrivateCloudPush: true,
    onProgress: (msg) => console.log(`[Archive] ${msg}`)
  });

  const totalSubclasses = catalog.classes.reduce((sum, c) => sum + (c.subclasses?.length || 0), 0);
  const rawFiles = fs.existsSync(paths.rawDir)
    ? fs.readdirSync(paths.rawDir).map((name) => {
        const st = fs.statSync(path.join(paths.rawDir, name));
        return { file: name, bytes: st.size };
      })
    : [];

  const sqliteBytes = fs.existsSync(paths.sqlitePath) ? fs.statSync(paths.sqlitePath).size : 0;
  const snapshotBytes = fs.existsSync(paths.snapshotGzPath) ? fs.statSync(paths.snapshotGzPath).size : 0;

  const manifest = {
    archivedAt: new Date().toISOString(),
    durationSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
    cobaltConnected: catalog.cobaltConnected,
    mergeMode: 'append-merge-only (never deletes existing records)',
    counts: {
      species: catalog.counts.species,
      classes: catalog.counts.classes,
      subclasses: totalSubclasses,
      backgrounds: catalog.counts.backgrounds,
      feats: catalog.counts.feats,
      spells: catalog.counts.spells,
      items: catalog.counts.items,
      monsters: catalog.counts.monsters ?? catalog.monsters?.length ?? 0,
      rules: catalog.counts.rules ?? catalog.rules?.length ?? 0
    },
    files: {
      sqlite: { path: paths.sqlitePath, bytes: sqliteBytes },
      snapshotGz: { path: paths.snapshotGzPath, bytes: snapshotBytes },
      raw: rawFiles
    }
  };

  fs.writeFileSync(paths.manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  console.log('--------------------------------------------------------------------');
  console.log('ARCHIVE COMPLETE! Summary:');
  console.log(JSON.stringify(manifest.counts, null, 2));
  console.log(`SQLite size   : ${(sqliteBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Snapshot size : ${(snapshotBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Manifest      : ${paths.manifestPath}`);

  if (process.env.PRIVATE_COMPENDIUM_REPO && process.env.PRIVATE_COMPENDIUM_TOKEN) {
    console.log('Pushing compressed reserve snapshot to private cloud mirror...');
    const pushed = await pushSnapshotToPrivateCloud(reserveDir);
    console.log(`Private cloud mirror push: ${pushed ? 'SUCCESS' : 'FAILED'}`);
  } else {
    console.log('Private cloud mirror env vars not set in this shell — skipped cloud push.');
  }
}

main().catch((err) => {
  console.error('[Archive] Fatal error:', err);
  process.exit(1);
});
