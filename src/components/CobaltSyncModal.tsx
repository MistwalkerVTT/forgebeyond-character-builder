import React, { useState } from 'react';
import { RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { CompendiumCatalog } from '../types/compendium';

interface CobaltSyncModalProps {
  open: boolean;
  catalog: CompendiumCatalog;
  onClose: () => void;
  onSynced: () => Promise<void>;
}

export const CobaltSyncModal: React.FC<CobaltSyncModalProps> = ({
  open,
  catalog,
  onClose,
  onSynced
}) => {
  const [cobaltToken, setCobaltToken] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSync = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setStatusMsg('Connecting to D&D Beyond game-data via Cobalt...');
    try {
      const res = await fetch('/api/cobalt/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cobaltToken: cobaltToken.trim() || undefined })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      await onSynced();
      setStatusMsg(
        `Synced ${data.counts.classes} classes, ${data.counts.species} species, ${data.counts.backgrounds} backgrounds, ${data.counts.feats} feats, ${data.counts.spells} spells, and ${data.counts.items} items!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to sync with D&D Beyond');
      setStatusMsg(null);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
      >
        <div
          className="px-5 py-4 flex items-center justify-between border-b"
          style={{ backgroundColor: 'var(--ddb-header-bg)', color: 'var(--ddb-header-text)', borderColor: 'var(--ddb-border)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--ddb-gold)]" />
            <h2 className="font-display font-bold text-base">D&D Beyond Cobalt Content Sync</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div
            className="p-3.5 rounded-xl border text-xs space-y-1"
            style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
          >
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className={`w-4 h-4 ${catalog.cobaltConnected ? 'text-emerald-500' : 'text-amber-500'}`} />
              {catalog.cobaltConnected
                ? 'Master Cobalt Connection Active'
                : 'Using Built-in 5e SRD + Public DDB Catalog'}
            </div>
            <div className="text-[var(--ddb-text-muted)]">
              Cached: <strong>{catalog.counts.species}</strong> Species • <strong>{catalog.counts.classes}</strong> Classes •{' '}
              <strong>{catalog.counts.backgrounds}</strong> Backgrounds • <strong>{catalog.counts.feats}</strong> Feats •{' '}
              <strong>{catalog.counts.spells}</strong> Spells • <strong>{catalog.counts.items}</strong> Items
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
              Optional Personal CobaltSession Cookie (Leave blank to use Server DM Key)
            </label>
            <input
              type="password"
              value={cobaltToken}
              onChange={(e) => setCobaltToken(e.target.value)}
              placeholder="Paste CobaltSession value (optional)..."
              className="w-full px-3 py-2 rounded-lg border bg-transparent text-xs font-mono"
              style={{ borderColor: 'var(--ddb-border)' }}
            />
            <p className="text-[11px] text-[var(--ddb-text-muted)] mt-1">
              When the server has <code>DND_BEYOND_DM_COBALT_SESSION</code> configured, clicking Sync pulls all DM-owned sourcebooks into the shared catalog for every player.
            </p>
          </div>

          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer"
              style={{ borderColor: 'var(--ddb-border)' }}
            >
              Close
            </button>
            <button
              disabled={syncing}
              onClick={handleSync}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Catalog...' : 'Sync D&D Beyond Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
