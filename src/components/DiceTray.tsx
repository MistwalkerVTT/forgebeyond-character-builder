import React, { useState } from 'react';
import { Dices, History, Sparkles, Trash2, X } from 'lucide-react';
import type { DiceRollRequest, DiceRollResult, RollMode } from '../types/dice';

interface DiceTrayProps {
  rollMode: RollMode;
  onRollModeChange: (m: RollMode) => void;
  use3dDice: boolean;
  onToggle3dDice: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  campaignRoom?: string;
  onCampaignRoomChange?: (room: string) => void;
  onRoll: (req: DiceRollRequest) => void;
  history: DiceRollResult[];
  onClearHistory: () => void;
  latestRoll: DiceRollResult | null;
  onDismissToast: () => void;
  showGameLog: boolean;
  onToggleGameLog: () => void;
}

const DIE_TYPES = [4, 6, 8, 10, 12, 20, 100];

export const DiceTray: React.FC<DiceTrayProps> = ({
  rollMode,
  onRollModeChange,
  use3dDice,
  onToggle3dDice,
  soundEnabled = true,
  onToggleSound,
  campaignRoom = '',
  onCampaignRoomChange,
  onRoll,
  history,
  onClearHistory,
  latestRoll,
  onDismissToast,
  showGameLog,
  onToggleGameLog
}) => {
  const [trayOpen, setTrayOpen] = useState(false);
  const [customFormula, setCustomFormula] = useState('1d20');

  return (
    <>
      {/* Floating Dice FAB & Game Log Trigger (above mobile bottom nav on < lg, bottom-left on lg+) */}
      <div className="fixed bottom-20 right-3 lg:bottom-4 lg:left-4 lg:right-auto z-40 flex flex-col items-end lg:items-start gap-2">
        {/* Desktop floating tray */}
        {trayOpen && (
          <div
            className="hidden lg:block w-72 rounded-xl border shadow-2xl p-3 space-y-3"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                Dice Tray
              </span>
              <div className="flex items-center gap-1">
                {onToggleSound && (
                  <button
                    onClick={onToggleSound}
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border cursor-pointer ${
                      soundEnabled ? 'bg-sky-500/20 border-sky-500 text-sky-400' : 'border-[var(--ddb-border)] text-[var(--ddb-text-muted)]'
                    }`}
                    title="Toggle Dice Sound Effects"
                  >
                    SFX: {soundEnabled ? 'ON' : 'OFF'}
                  </button>
                )}
                <button
                  onClick={onToggle3dDice}
                  className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border cursor-pointer ${
                    use3dDice ? 'bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-400' : 'border-[var(--ddb-border)] text-[var(--ddb-text-muted)]'
                  }`}
                >
                  3D: {use3dDice ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(['disadvantage', 'normal', 'advantage'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => onRollModeChange(m)}
                  className={`py-1.5 rounded text-[10px] font-bold uppercase cursor-pointer transition ${
                    rollMode === m
                      ? m === 'advantage'
                        ? 'bg-emerald-600 text-white'
                        : m === 'disadvantage'
                          ? 'bg-red-600 text-white'
                          : 'bg-[var(--ddb-header-bg)] text-white'
                      : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                  }`}
                >
                  {m === 'disadvantage' ? 'Disadv' : m === 'advantage' ? 'Adv' : 'Normal'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {DIE_TYPES.map((sides) => (
                <button
                  key={sides}
                  onClick={() =>
                    onRoll({
                      label: `d${sides} Roll`,
                      formula: `1d${sides}`,
                      mode: sides === 20 ? rollMode : 'normal',
                      rollType: 'custom'
                    })
                  }
                  className="py-2 rounded-lg border font-bold text-xs hover:border-[var(--ddb-red)] hover:text-[var(--ddb-red)] transition cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                >
                  d{sides}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customFormula.trim()) return;
                onRoll({
                  label: `Custom (${customFormula})`,
                  formula: customFormula,
                  mode: rollMode,
                  rollType: 'custom'
                });
              }}
              className="flex gap-1.5"
            >
              <input
                value={customFormula}
                onChange={(e) => setCustomFormula(e.target.value)}
                placeholder="e.g. 2d6+4"
                className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono bg-transparent"
                style={{ borderColor: 'var(--ddb-border)' }}
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[var(--ddb-red)] text-white text-xs font-bold uppercase cursor-pointer"
              >
                Roll
              </button>
            </form>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleGameLog}
            className="hidden lg:flex h-11 px-3 rounded-full border shadow-lg items-center gap-1.5 text-xs font-bold cursor-pointer"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            title="Open Game Log"
          >
            <History className="w-4 h-4 text-[var(--ddb-red)]" />
            <span>Game Log</span>
            <span>({history.length})</span>
          </button>
          <button
            onClick={() => setTrayOpen((v) => !v)}
            className="relative w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white shadow-xl flex items-center justify-center transition cursor-pointer"
            title="Open Dice Tray & Game Log"
          >
            <Dices className="w-5 h-5 lg:w-6 lg:h-6" />
            {history.length > 0 && (
              <span className="lg:hidden absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                {history.length > 99 ? '99+' : history.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Full-Width Bottom-Sheet Dice Tray (< lg) */}
      {trayOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
          onClick={() => setTrayOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t shadow-2xl p-4 pb-safe space-y-4"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div className="w-10 h-1 rounded-full bg-black/20 dark:bg-white/20" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                Dice Tray
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setTrayOpen(false);
                    onToggleGameLog();
                  }}
                  className="text-[11px] font-bold uppercase px-2.5 py-1 rounded border border-slate-500/60 flex items-center gap-1 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[var(--ddb-red)]" /> Log ({history.length})
                </button>
                <button
                  onClick={onToggle3dDice}
                  className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded border cursor-pointer ${
                    use3dDice ? 'bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-400' : 'border-[var(--ddb-border)] text-[var(--ddb-text-muted)]'
                  }`}
                >
                  3D: {use3dDice ? 'ON' : 'OFF'}
                </button>
                <button onClick={() => setTrayOpen(false)} className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['disadvantage', 'normal', 'advantage'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => onRollModeChange(m)}
                  className={`py-2.5 rounded-lg text-xs font-bold uppercase cursor-pointer transition ${
                    rollMode === m
                      ? m === 'advantage'
                        ? 'bg-emerald-600 text-white'
                        : m === 'disadvantage'
                          ? 'bg-red-600 text-white'
                          : 'bg-[var(--ddb-header-bg)] text-white'
                      : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                  }`}
                >
                  {m === 'disadvantage' ? 'Disadv' : m === 'advantage' ? 'Adv' : 'Normal'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {DIE_TYPES.map((sides) => (
                <button
                  key={sides}
                  onClick={() => {
                    onRoll({
                      label: `d${sides} Roll`,
                      formula: `1d${sides}`,
                      mode: sides === 20 ? rollMode : 'normal',
                      rollType: 'custom'
                    });
                    setTrayOpen(false);
                  }}
                  className="py-3 rounded-xl border font-extrabold text-sm hover:border-[var(--ddb-red)] hover:text-[var(--ddb-red)] transition cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                >
                  d{sides}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customFormula.trim()) return;
                onRoll({
                  label: `Custom (${customFormula})`,
                  formula: customFormula,
                  mode: rollMode,
                  rollType: 'custom'
                });
                setTrayOpen(false);
              }}
              className="flex gap-2"
            >
              <input
                value={customFormula}
                onChange={(e) => setCustomFormula(e.target.value)}
                placeholder="e.g. 2d6+4"
                className="flex-1 px-3 py-2.5 rounded-xl border text-base font-mono bg-transparent"
                style={{ borderColor: 'var(--ddb-border)' }}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[var(--ddb-red)] text-white text-xs font-bold uppercase cursor-pointer"
              >
                Roll
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Roll Result Toast (Top-right on desktop & mobile so it never blocks bottom drawer buttons or bottom-left Dice FAB) */}
      {latestRoll && (
        <div
          className="fixed top-16 inset-x-3 sm:left-auto sm:right-4 sm:w-80 z-50 rounded-xl border-2 shadow-2xl p-3.5"
          style={{
            backgroundColor: 'var(--ddb-surface)',
            borderColor:
              latestRoll.isNat20 || latestRoll.rollType === 'healing'
                ? '#10b981'
                : latestRoll.isNat1
                  ? '#ef4444'
                  : 'var(--ddb-red)'
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ddb-text-muted)] truncate">
                {latestRoll.characterName || 'Roll Result'} • {latestRoll.rollType}
                {latestRoll.mode !== 'normal' && ` (${latestRoll.mode})`}
              </div>
              <div className="font-bold text-sm truncate">{latestRoll.label}</div>
            </div>
            <button onClick={onDismissToast} className="p-1 hover:opacity-70 cursor-pointer shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-xs font-mono text-[var(--ddb-text-muted)] truncate">
              [{latestRoll.dice
                .map((d) => (d.dropped ? `(${d.value})` : `${d.value}`))
                .join(', ')}]
              {latestRoll.modifier !== 0 && ` ${latestRoll.modifier >= 0 ? '+' : ''}${latestRoll.modifier}`}
            </div>
            <div
              className={`text-3xl font-extrabold shrink-0 ${
                latestRoll.isNat20 || latestRoll.rollType === 'healing'
                  ? 'text-emerald-500'
                  : latestRoll.isNat1
                    ? 'text-red-500'
                    : ''
              }`}
            >
              {latestRoll.total}
            </div>
          </div>

          {(latestRoll.isNat20 || latestRoll.isNat1 || latestRoll.damageType) && (
            <div className="mt-1 flex items-center gap-2 text-[11px] font-bold uppercase">
              {latestRoll.isNat20 && (
                <span className="text-emerald-500 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Natural 20!
                </span>
              )}
              {latestRoll.isNat1 && <span className="text-red-500">Natural 1!</span>}
              {latestRoll.damageType && (
                <span className="text-[var(--ddb-text-muted)]">{latestRoll.damageType}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Game Log (Bottom sheet on mobile, right sidebar on sm+) */}
      {showGameLog && (
        <div
          className="fixed inset-0 sm:inset-auto sm:top-14 sm:right-0 sm:bottom-0 z-50 sm:z-40 bg-black/50 sm:bg-transparent flex items-end sm:block"
          onClick={onToggleGameLog}
        >
          <div
            className="w-full sm:w-80 max-h-[80vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l shadow-2xl flex flex-col"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b space-y-2" style={{ borderColor: 'var(--ddb-border)' }}>
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm">
                  Game Log {campaignRoom ? <span className="text-[10px] text-emerald-400 font-sans ml-1">● LIVE</span> : null}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={onClearHistory}
                    className="p-2 rounded hover:bg-black/5 text-[var(--ddb-text-muted)] cursor-pointer"
                    title="Clear log"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button onClick={onToggleGameLog} className="p-2 rounded hover:bg-black/5 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {onCampaignRoomChange && (
                <div className="flex items-center gap-1.5">
                  <input
                    value={campaignRoom}
                    onChange={(e) => onCampaignRoomChange(e.target.value)}
                    placeholder="Campaign Room (e.g. osmorton)"
                    className="flex-1 px-2 py-1 rounded border text-[11px] bg-transparent"
                    style={{ borderColor: 'var(--ddb-border)' }}
                    title="Enter the same room name as your DM & party to share live rolls"
                  />
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 pb-safe space-y-2">
              {history.length === 0 ? (
                <div className="text-center text-xs text-[var(--ddb-text-muted)] py-10">
                  Tap any ability, save, skill, attack, or spell on the sheet to roll.
                </div>
              ) : (
                history.map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-lg border text-xs"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{r.label}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            onRoll({
                              label: r.label,
                              formula: r.formula,
                              rollType: r.rollType,
                              damageType: r.damageType,
                              characterName: r.characterName
                            })
                          }
                          className="px-1.5 py-0.5 rounded border border-slate-500/50 hover:border-amber-400 text-[9px] font-bold uppercase cursor-pointer"
                          title="Reroll"
                        >
                          Reroll
                        </button>
                        <span
                          className={`text-base font-extrabold ${
                            r.isNat20 ? 'text-emerald-500' : r.isNat1 ? 'text-red-500' : ''
                          }`}
                        >
                          {r.total}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--ddb-text-muted)] flex justify-between mt-0.5">
                      <span>
                        {r.formula} → [{r.dice.map((d) => (d.dropped ? `(${d.value})` : d.value)).join(',')}]
                      </span>
                      {r.damageType && <span>{r.damageType}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
