import React from 'react';
import { Dices, Flame, Moon, X } from 'lucide-react';
import type { CharacterSheetData } from '../types/character';
import type { ComputedCharacter } from '../engine/characterCalculator';
import type { DiceRollRequest } from '../types/dice';

interface RestModalProps {
  mode: 'short' | 'long' | null;
  character: CharacterSheetData;
  computed: ComputedCharacter;
  onClose: () => void;
  onChange: (updated: CharacterSheetData) => void;
  onRoll: (req: DiceRollRequest) => number;
}

export const RestModal: React.FC<RestModalProps> = ({
  mode,
  character,
  computed,
  onClose,
  onChange,
  onRoll
}) => {
  if (!mode) return null;

  const spendHitDie = (die: number) => {
    const used = character.hitDiceUsed?.[die] || 0;
    const pool = computed.hitDice.find((h) => h.die === die);
    if (!pool || used >= pool.total) return;

    const conMod = computed.abilities.con.modifier;
    const formula = `1d${die}${conMod >= 0 ? `+${conMod}` : conMod}`;
    const healed = Math.max(1, onRoll({
      label: `Hit Die (d${die})`,
      formula,
      rollType: 'hitDie',
      characterName: character.name
    }));

    onChange({
      ...character,
      hpCurrent: Math.min(computed.maxHp.total, character.hpCurrent + healed),
      hitDiceUsed: { ...character.hitDiceUsed, [die]: used + 1 }
    });
  };

  const finishShortRest = () => {
    onChange({
      ...character,
      pactSlotsUsed: 0,
      resources: character.resources.map((r) => (r.resetOn === 'short' ? { ...r, used: 0 } : r))
    });
    onClose();
  };

  const finishLongRest = () => {
    // Regain all HP, all spell slots, all Pact slots, half total hit dice (min 1), reset SR/LR resources, clear death saves, reduce exhaustion by 1
    const nextHitDiceUsed: Record<number, number> = { ...character.hitDiceUsed };
    let toRecover = Math.max(1, Math.floor(computed.totalLevel / 2));
    for (const hd of computed.hitDice) {
      if (toRecover <= 0) break;
      const used = nextHitDiceUsed[hd.die] || 0;
      const rec = Math.min(used, toRecover);
      nextHitDiceUsed[hd.die] = used - rec;
      toRecover -= rec;
    }

    onChange({
      ...character,
      hpCurrent: computed.maxHp.total,
      hpTemp: 0,
      deathSaves: { successes: 0, failures: 0 },
      spellSlotsUsed: {},
      pactSlotsUsed: 0,
      hitDiceUsed: nextHitDiceUsed,
      exhaustion: Math.max(0, character.exhaustion - 1),
      concentratingOn: null,
      resources: character.resources.map((r) =>
        r.resetOn === 'short' || r.resetOn === 'long' || r.resetOn === 'dawn' ? { ...r, used: 0 } : r
      )
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
      >
        <div
          className="px-5 py-4 flex items-center justify-between border-b"
          style={{ backgroundColor: 'var(--ddb-header-bg)', color: 'var(--ddb-header-text)', borderColor: 'var(--ddb-border)' }}
        >
          <div className="flex items-center gap-2 font-display font-bold">
            {mode === 'short' ? <Flame className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-indigo-400" />}
            {mode === 'short' ? 'Short Rest' : 'Long Rest'}
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          {mode === 'short' ? (
            <>
              <p className="text-xs text-[var(--ddb-text-muted)]">
                Spend Hit Dice to recover HP ({character.hpCurrent} / {computed.maxHp.total} HP). Completing a Short Rest also recharges Short Rest features and Warlock Pact Magic slots.
              </p>
              <div className="space-y-2">
                {computed.hitDice.map((hd) => (
                  <div
                    key={hd.die}
                    className="flex items-center justify-between p-3 rounded-lg border"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <div>
                      <div className="font-bold">d{hd.die} Hit Dice</div>
                      <div className="text-xs text-[var(--ddb-text-muted)]">
                        {hd.remaining} / {hd.total} remaining
                      </div>
                    </div>
                    <button
                      disabled={hd.remaining <= 0}
                      onClick={() => spendHitDie(hd.die)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ddb-red)] text-white text-xs font-bold uppercase disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" /> Roll d{hd.die}
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={onClose} className="px-4 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer" style={{ borderColor: 'var(--ddb-border)' }}>
                  Cancel
                </button>
                <button onClick={finishShortRest} className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase cursor-pointer">
                  Complete Short Rest
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-[var(--ddb-text-muted)]">
                Completing a Long Rest restores full Hit Points ({computed.maxHp.total}), all expended Spell Slots & Pact Magic slots, half your total Hit Dice, all Short & Long Rest resources, clears Death Saves & Temporary HP, and reduces Exhaustion by 1.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={onClose} className="px-4 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer" style={{ borderColor: 'var(--ddb-border)' }}>
                  Cancel
                </button>
                <button onClick={finishLongRest} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase cursor-pointer">
                  Complete Long Rest
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
