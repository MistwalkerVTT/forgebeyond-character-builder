import React from 'react';
import { X } from 'lucide-react';
import type { BreakdownItem } from '../engine/characterCalculator';
import { formatSigned } from '../engine/characterCalculator';

export interface DrawerPayload {
  title: string;
  subtitle?: string;
  description?: string;
  breakdown?: BreakdownItem[];
  totalLabel?: string;
  totalValue?: string | number;
  overrideValue?: number | null;
  onOverrideChange?: (val: number | null) => void;
  tags?: string[];
}

interface DetailDrawerProps {
  drawer: DrawerPayload | null;
  onClose: () => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({ drawer, onClose }) => {
  if (!drawer) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="w-full max-w-md h-full border-l shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-start justify-between gap-3"
          style={{ backgroundColor: 'var(--ddb-header-bg)', color: 'var(--ddb-header-text)', borderColor: 'var(--ddb-border)' }}
        >
          <div>
            <h3 className="font-display font-bold text-lg leading-tight">{drawer.title}</h3>
            {drawer.subtitle && <p className="text-xs text-slate-300 mt-0.5">{drawer.subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {drawer.tags && drawer.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {drawer.tags.map((t) => (
                <span
                  key={t}
                  className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--ddb-red)]/10 text-[var(--ddb-red)]"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {drawer.breakdown && drawer.breakdown.length > 0 && (
            <div
              className="rounded-xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                Calculation Breakdown
              </div>
              {drawer.breakdown.map((b, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ddb-text-muted)]">{b.label}</span>
                  <span className="font-bold font-mono">{i === 0 ? b.value : formatSigned(b.value)}</span>
                </div>
              ))}
              {drawer.totalValue !== undefined && (
                <div
                  className="pt-2 mt-2 border-t flex items-center justify-between text-sm font-extrabold"
                  style={{ borderColor: 'var(--ddb-border)' }}
                >
                  <span>{drawer.totalLabel || 'Total'}</span>
                  <span className="text-[var(--ddb-red)]">{drawer.totalValue}</span>
                </div>
              )}
            </div>
          )}

          {drawer.onOverrideChange && (
            <div
              className="rounded-xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
            >
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ddb-text-muted)]">
                Manual Override (Leave blank to auto-calculate)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={drawer.overrideValue ?? ''}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    drawer.onOverrideChange?.(v === '' ? null : parseInt(v, 10));
                  }}
                  placeholder="Auto"
                  className="flex-1 px-3 py-1.5 rounded-lg border bg-transparent text-sm font-bold"
                  style={{ borderColor: 'var(--ddb-border)' }}
                />
                {drawer.overrideValue !== null && drawer.overrideValue !== undefined && (
                  <button
                    onClick={() => drawer.onOverrideChange?.(null)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer"
                    style={{ borderColor: 'var(--ddb-border)' }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}

          {drawer.description && (
            <div className="whitespace-pre-line leading-relaxed text-xs sm:text-sm text-[var(--ddb-text)]">
              {drawer.description}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
