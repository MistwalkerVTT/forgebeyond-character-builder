import React, { useState } from 'react';
import { Dices, History, Sparkles, Trash2, X } from 'lucide-react';
import type { DiceRollRequest, DiceRollResult, RollMode } from '../types/dice';

interface DiceTrayProps {
  rollMode: RollMode;
  onRollModeChange: (m: RollMode) => void;
  use3dDice: boolean;
  onToggle3dDice: () => void;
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
      {/* Bottom-Left Floating Dice Tray (D&D Beyond Signature Position) */}
      <div className="fixed bottom-4 left-4 z-40 flex flex-col items-start gap-2">
        {trayOpen && (
          <div
            className="w-72 rounded-xl border shadow-2xl p-3 space-y-3"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                Dice Tray
              </span>
              <button
                onClick={onToggle3dDice}
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border cursor-pointer ${
                  use3dDice ? 'bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-400' : 'border-[var(--ddb-border)] text-[var(--ddb-text-muted)]'
                }`}
              >
                3D Dice: {use3dDice ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Advantage / Normal / Disadvantage */}
            <div className="grid grid-cols-3 gap-1">
              {(['disadvantage', 'normal', 'advantage'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => onRollModeChange(m)}
                  className={`py-1 rounded text-[10px] font-bold uppercase cursor-pointer transition ${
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

            {/* Quick Dice Buttons */}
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

            {/* Custom Formula */}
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
            onClick={() => setTrayOpen((v) => !v)}
            className="w-12 h-12 rounded-full bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white shadow-lg flex items-center justify-center transition cursor-pointer"
            title="Open Dice Tray"
          >
            <Dices className="w-6 h-6" />
          </button>
          <button
            onClick={onToggleGameLog}
            className="h-10 px-3 rounded-full border shadow-md flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
          >
            <History className="w-4 h-4 text-[var(--ddb-red)]" />
            Game Log ({history.length})
          </button>
        </div>
      </div>

      {/* Bottom-Right Floating Roll Result Toast */}
      {latestRoll && (
        <div
          className="fixed bottom-4 right-4 z-50 w-72 rounded-xl border-2 shadow-2xl p-3.5 animate-in fade-in slide-in-from-bottom-3"
          style={{
            backgroundColor: 'var(--ddb-surface)',
            borderColor: latestRoll.isNat20
              ? '#10b981'
              : latestRoll.isNat1
                ? '#ef4444'
                : 'var(--ddb-red)'
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ddb-text-muted)]">
                {latestRoll.characterName || 'Roll Result'} • {latestRoll.rollType}
                {latestRoll.mode !== 'normal' && ` (${latestRoll.mode})`}
              </div>
              <div className="font-bold text-sm">{latestRoll.label}</div>
            </div>
            <button onClick={onDismissToast} className="p-0.5 hover:opacity-70 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <div className="text-xs font-mono text-[var(--ddb-text-muted)]">
              [{latestRoll.dice
                .map((d) => (d.dropped ? `(${d.value})` : `${d.value}`))
                .join(', ')}]
              {latestRoll.modifier !== 0 && ` ${latestRoll.modifier >= 0 ? '+' : ''}${latestRoll.modifier}`}
            </div>
            <div
              className={`text-3xl font-extrabold ${
                latestRoll.isNat20 ? 'text-emerald-500' : latestRoll.isNat1 ? 'text-red-500' : ''
              }`}
            >
              {latestRoll.total}
            </div>
          </div>

          {(latestRoll.isNat20 || latestRoll.isNat1 || latestRoll.damageType) && (
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-bold uppercase">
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

      {/* Slide-out Game Log Sidebar */}
      {showGameLog && (
        <div
          className="fixed top-14 right-0 bottom-0 z-40 w-80 border-l shadow-2xl flex flex-col"
          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        >
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--ddb-border)' }}>
            <span className="font-display font-bold text-sm">Game Log</span>
            <div className="flex items-center gap-1">
              <button
                onClick={onClearHistory}
                className="p-1.5 rounded hover:bg-black/5 text-[var(--ddb-text-muted)] cursor-pointer"
                title="Clear log"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button onClick={onToggleGameLog} className="p-1.5 rounded hover:bg-black/5 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {history.length === 0 ? (
              <div className="text-center text-xs text-[var(--ddb-text-muted)] py-10">
                Click any ability, save, skill, attack, or spell on the sheet to roll.
              </div>
            ) : (
              history.map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-lg border text-xs"
                  style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{r.label}</span>
                    <span
                      className={`text-base font-extrabold ${
                        r.isNat20 ? 'text-emerald-500' : r.isNat1 ? 'text-red-500' : ''
                      }`}
                    >
                      {r.total}
                    </span>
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
      )}
    </>
  );
};
