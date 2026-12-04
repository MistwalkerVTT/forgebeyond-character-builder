import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Database,
  Download,
  RefreshCw,
  Smartphone,
  UploadCloud,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';
import { buildOfflineBackupPayload, type OfflineSummary } from '../services/offlineDb';

interface OfflineModalProps {
  open: boolean;
  isOnline: boolean;
  summary: OfflineSummary | null;
  onClose: () => void;
  onRefreshCache: () => Promise<void>;
  onSyncPending: () => Promise<void>;
}

export const OfflineModal: React.FC<OfflineModalProps> = ({
  open,
  isOnline,
  summary,
  onClose,
  onRefreshCache,
  onSyncPending
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const counts = summary?.compendiumCounts;
  const hasCatalog = Boolean(summary?.compendiumCachedAt && (counts?.spells || counts?.items));

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMsg(null);
    try {
      await onRefreshCache();
      setStatusMsg('All characters and full compendium saved for offline use.');
    } catch {
      setStatusMsg('Could not reach server — keeping your existing offline cache.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      await onSyncPending();
      setStatusMsg('Pending offline changes synced to the cloud.');
    } catch {
      setStatusMsg('Sync failed — changes remain safely queued offline.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadBackup = async () => {
    setDownloading(true);
    try {
      const payload = await buildOfflineBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forgebeyond_offline_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Full offline backup (.json) downloaded.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#121820] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/80 bg-[#0d1218]">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Wifi className="w-5 h-5 text-emerald-400" />
            ) : (
              <WifiOff className="w-5 h-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-display font-bold text-lg leading-tight text-white">Offline Mode &amp; Local Cache</h2>
              <p className="text-xs text-slate-400">
                {isOnline
                  ? 'Connected — all synced data is cached on this device.'
                  : 'You are offline — running directly from your local device cache.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Status Banner */}
          <div
            className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
              hasCatalog
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
            }`}
          >
            {hasCatalog ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <CloudOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1">
              <div className="font-bold text-sm">
                {hasCatalog ? 'Ready for 100% Offline Play' : 'Offline Cache Pending'}
              </div>
              <p className="text-slate-300 leading-relaxed">
                {hasCatalog
                  ? 'Your character sheets (including portraits, HP, spells, slots, and inventory) and the full D&D Beyond compendium are stored locally in IndexedDB. Edits made offline auto-sync when you reconnect.'
                  : 'Click "Refresh Offline Cache" while online to store all characters and the full compendium on this device.'}
              </p>
            </div>
          </div>

          {/* Cached Inventory Grid */}
          <div className="rounded-xl border border-slate-700/80 bg-[#0d1218] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-sky-400" /> Stored on This Device
              </span>
              {summary?.compendiumCachedAt && (
                <span className="text-[10px] font-medium normal-case text-slate-400">
                  Cached {new Date(summary.compendiumCachedAt).toLocaleString()}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
              {[
                { label: 'Characters', val: summary?.characterCount ?? 0 },
                { label: 'Spells', val: counts?.spells ?? 0 },
                { label: 'Items', val: counts?.items ?? 0 },
                { label: 'Monsters', val: summary?.monstersCachedCount || counts?.monsters || 0 },
                { label: 'Species', val: counts?.species ?? 0 },
                { label: 'Classes', val: counts?.classes ?? 0 },
                { label: 'Backgrounds', val: counts?.backgrounds ?? 0 },
                { label: 'Feats', val: counts?.feats ?? 0 },
                { label: 'Rules', val: counts?.rules ?? 0 },
                { label: 'Pending Sync', val: summary?.pendingCount ?? 0 }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-slate-700/70 bg-[#151d27] px-1.5 py-2"
                >
                  <div className="text-base font-extrabold text-white">{stat.val.toLocaleString()}</div>
                  <div className="text-[9px] font-bold uppercase tracking-tight text-slate-400 leading-tight truncate">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {statusMsg && (
            <div className="text-xs font-semibold text-sky-300 bg-sky-950/40 border border-sky-500/40 rounded-lg px-3 py-2">
              {statusMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing || !isOnline}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Caching...' : 'Refresh Offline Cache'}
            </button>

            {(summary?.pendingCount ?? 0) > 0 && (
              <button
                onClick={handleSync}
                disabled={syncing || !isOnline}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                {syncing ? 'Syncing...' : `Sync ${summary?.pendingCount} Pending`}
              </button>
            )}

            <button
              onClick={handleDownloadBackup}
              disabled={downloading}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-600 hover:border-slate-400 bg-[#18212c] text-slate-100 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Preparing...' : 'Download Full Backup'}
            </button>
          </div>

          {/* Install Tip */}
          <div className="rounded-xl border border-slate-700/60 bg-[#0d1218]/70 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-slate-400">
            <Smartphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-200">Tip for table play:</strong> Use your browser&apos;s{' '}
              <strong className="text-slate-200">Install App</strong> or{' '}
              <strong className="text-slate-200">Add to Home Screen</strong> option to launch ForgeBeyond directly
              offline like a native app.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
