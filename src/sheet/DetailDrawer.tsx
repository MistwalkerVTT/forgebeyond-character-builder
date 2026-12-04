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
  higherLevelsNote?: string;
  actions?: { label: string; sublabel?: string; disabled?: boolean; onClick: () => void }[];
}

interface DetailDrawerProps {
  drawer: DrawerPayload | null;
  onClose: () => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({ drawer, onClose }) => {
  if (!drawer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[85vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag-handle indicator */}
        <div
          className="sm:hidden flex justify-center pt-2 pb-1"
          style={{ backgroundColor: 'var(--ddb-header-bg)' }}
        >
          <div className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        <div
          className="px-5 py-3.5 sm:py-4 border-b flex items-start justify-between gap-3"
          style={{ backgroundColor: 'var(--ddb-header-bg)', color: 'var(--ddb-header-text)', borderColor: 'var(--ddb-border)' }}
        >
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base sm:text-lg leading-tight truncate">{drawer.title}</h3>
            {drawer.subtitle && <p className="text-xs text-slate-300 mt-0.5">{drawer.subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-safe space-y-5 text-sm">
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
                  className="flex-1 px-3 py-2 rounded-lg border bg-transparent text-sm font-bold"
                  style={{ borderColor: 'var(--ddb-border)' }}
                />
                {drawer.overrideValue !== null && drawer.overrideValue !== undefined && (
                  <button
                    onClick={() => drawer.onOverrideChange?.(null)}
                    className="px-3 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer"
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

          {drawer.higherLevelsNote && (
            <div
              className="rounded-xl border p-3.5 space-y-1"
              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-500">
                At Higher Levels
              </div>
              <div className="text-xs text-[var(--ddb-text)]">{drawer.higherLevelsNote}</div>
            </div>
          )}

          {drawer.actions && drawer.actions.length > 0 && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ddb-text-muted)]">
                Cast Spell
              </div>
              <div className="flex flex-wrap gap-2">
                {drawer.actions.map((act, i) => (
                  <button
                    key={i}
                    disabled={act.disabled}
                    onClick={act.onClick}
                    className="px-3 py-2 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase disabled:opacity-40 cursor-pointer flex flex-col items-center"
                  >
                    <span>{act.label}</span>
                    {act.sublabel && <span className="text-[10px] font-normal opacity-90">{act.sublabel}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
