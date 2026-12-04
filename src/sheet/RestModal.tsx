import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Dices, Flame, Moon, Sparkles, X } from 'lucide-react';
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
  const [recoveryPicks, setRecoveryPicks] = useState<Record<number, number>>({});

  // Detect Natural Recovery (Land Druid) or Arcane Recovery (Wizard)
  const recoveryFeature = useMemo(() => {
    for (const cls of character.classes) {
      const name = cls.className.toLowerCase();
      const sub = (cls.subclassName || '').toLowerCase();
      if (name.includes('druid') && sub.includes('land') && cls.level >= 2) {
        return { label: 'Natural Recovery', budget: Math.ceil(cls.level / 2), maxSlotLevel: 5 };
      }
      if (name.includes('wizard') && cls.level >= 1) {
        return { label: 'Arcane Recovery', budget: Math.ceil(cls.level / 2), maxSlotLevel: 5 };
      }
    }
    return null;
  }, [character.classes]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const recoveryRes = recoveryFeature
    ? character.resources.find((r) => r.name.toLowerCase().includes(recoveryFeature.label.toLowerCase()))
    : null;
  const recoveryAvailable = Boolean(recoveryFeature && (!recoveryRes || recoveryRes.used < recoveryRes.max));

  const pickedBudgetUsed = Object.entries(recoveryPicks).reduce(
    (sum, [lvl, count]) => sum + Number(lvl) * count,
    0
  );

  const toggleRecoverySlot = (lvl: number, delta: 1 | -1) => {
    if (!recoveryFeature) return;
    const usedSlots = character.spellSlotsUsed?.[lvl] || 0;
    const current = recoveryPicks[lvl] || 0;
    const next = current + delta;
    if (next < 0 || next > usedSlots) return;
    if (delta > 0 && pickedBudgetUsed + lvl > recoveryFeature.budget) return;
    setRecoveryPicks({ ...recoveryPicks, [lvl]: next });
  };

  const spendHitDie = (die: number) => {
    const used = character.hitDiceUsed?.[die] || 0;
    const pool = computed.hitDice.find((h) => h.die === die);
    if (!pool || used >= pool.total) return;

    const conMod = computed.abilities.con.modifier;
    const formula = `1d${die}${conMod >= 0 ? `+${conMod}` : conMod}`;
    const healed = Math.max(
      1,
      onRoll({
        label: `Hit Die (d${die})`,
        formula,
        rollType: 'hitDie',
        characterName: character.name
      })
    );

    onChange({
      ...character,
      hpCurrent: Math.min(computed.maxHp.total, character.hpCurrent + healed),
      hitDiceUsed: { ...character.hitDiceUsed, [die]: used + 1 }
    });
  };

  const finishShortRest = () => {
    const nextSlotsUsed = { ...(character.spellSlotsUsed || {}) };
    let usedRecovery = false;
    for (const [lvlStr, count] of Object.entries(recoveryPicks)) {
      if (count > 0) {
        const lvl = Number(lvlStr);
        nextSlotsUsed[lvl] = Math.max(0, (nextSlotsUsed[lvl] || 0) - count);
        usedRecovery = true;
      }
    }

    onChange({
      ...character,
      pactSlotsUsed: 0,
      spellSlotsUsed: nextSlotsUsed,
      resources: character.resources.map((r) => {
        if (r.resetOn === 'short') return { ...r, used: 0 };
        if (usedRecovery && recoveryFeature && r.name.toLowerCase().includes(recoveryFeature.label.toLowerCase())) {
          return { ...r, used: Math.min(r.max, r.used + 1) };
        }
        return r;
      })
    });
    setRecoveryPicks({});
    onClose();
  };

  const finishLongRest = () => {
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

  const shortRestResources = character.resources.filter((r) => r.resetOn === 'short');
  const expendedRecoverableLevels = recoveryFeature
    ? Object.entries(computed.spellcasting.spellSlots)
        .map(([lvl]) => Number(lvl))
        .filter((lvl) => lvl <= recoveryFeature.maxSlotLevel && (character.spellSlotsUsed?.[lvl] || 0) > 0)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-end sm:items-stretch sm:justify-end"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[420px] max-h-[90vh] sm:max-h-none sm:h-full flex flex-col rounded-t-2xl sm:rounded-none bg-[#12171e] text-slate-100 border-t sm:border-t-0 sm:border-l border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-700 bg-[#1b222c]">
          <div className="flex items-center gap-2 font-display font-bold text-base text-white">
            {mode === 'short' ? <Flame className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-indigo-400" />}
            {mode === 'short' ? 'Short Rest' : 'Long Rest'}
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-safe space-y-4 text-sm">
          {mode === 'short' ? (
            <>
              <div className="rounded-xl border border-slate-700 bg-[#18202a] p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Current Hit Points</div>
                  <div className="text-xl font-extrabold text-white">
                    {character.hpCurrent} <span className="text-slate-400 text-sm">/ {computed.maxHp.total}</span>
                  </div>
                </div>
                <span className="text-xs text-amber-300 font-semibold">CON {computed.abilities.con.modifier >= 0 ? `+${computed.abilities.con.modifier}` : computed.abilities.con.modifier}</span>
              </div>

              {/* Spend Hit Dice */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">Spend Hit Dice</div>
                {computed.hitDice.map((hd) => (
                  <div
                    key={hd.die}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-700 bg-[#161d26]"
                  >
                    <div>
                      <div className="font-bold text-white">d{hd.die} Hit Dice</div>
                      <div className="text-xs text-slate-400">
                        {hd.remaining} / {hd.total} remaining
                      </div>
                    </div>
                    <button
                      disabled={hd.remaining <= 0}
                      onClick={() => spendHitDie(hd.die)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ddb-red)] hover:bg-red-700 text-white text-xs font-bold uppercase disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" /> Roll d{hd.die}
                    </button>
                  </div>
                ))}
              </div>

              {/* Natural Recovery / Arcane Recovery Slot Picker */}
              {recoveryFeature && recoveryAvailable && (
                <div className="rounded-xl border border-sky-500/40 bg-sky-950/20 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> {recoveryFeature.label}
                    </span>
                    <span className="text-xs font-bold text-sky-200">
                      {pickedBudgetUsed} / {recoveryFeature.budget} Slot Levels
                    </span>
                  </div>
                  {expendedRecoverableLevels.length === 0 ? (
                    <div className="text-xs text-slate-400">No expended spell slots (Lvl 1–5) to recover.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {expendedRecoverableLevels.map((lvl) => {
                        const used = character.spellSlotsUsed?.[lvl] || 0;
                        const picked = recoveryPicks[lvl] || 0;
                        return (
                          <div key={lvl} className="flex items-center justify-between text-xs bg-[#0d1218] px-3 py-2 rounded-lg border border-slate-800">
                            <span className="font-semibold text-slate-200">
                              Level {lvl} Slot <span className="text-slate-400">({used} expended)</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleRecoverySlot(lvl, -1)}
                                disabled={picked <= 0}
                                className="px-2 py-0.5 rounded border border-slate-600 disabled:opacity-30 cursor-pointer"
                              >
                                −
                              </button>
                              <span className="font-extrabold text-sky-300 w-4 text-center">{picked}</span>
                              <button
                                onClick={() => toggleRecoverySlot(lvl, 1)}
                                disabled={picked >= used || pickedBudgetUsed + lvl > recoveryFeature.budget}
                                className="px-2 py-0.5 rounded border border-sky-500 text-sky-200 disabled:opacity-30 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Short Rest Features Recharged */}
              {shortRestResources.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">Recharges on Short Rest</div>
                  <div className="space-y-1">
                    {shortRestResources.map((r) => (
                      <div key={r.id} className="flex items-center justify-between text-xs px-3 py-1.5 rounded bg-[#0d1218] border border-slate-800">
                        <span className="text-slate-200 font-semibold">{r.name}</span>
                        <span className="text-emerald-400 font-bold">→ {r.max}/{r.max}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                Completing a Long Rest restores your character to full fighting shape:
              </p>
              <div className="space-y-1.5 text-xs">
                {[
                  `Hit Points restored to full (${computed.maxHp.total} / ${computed.maxHp.total})`,
                  'All expended Spell Slots & Pact Magic slots restored',
                  `Recover up to ${Math.max(1, Math.floor(computed.totalLevel / 2))} expended Hit Dice`,
                  'All Short Rest & Long Rest class features recharged',
                  'Temp HP, Death Saves & Concentration cleared',
                  character.exhaustion > 0 ? `Exhaustion reduced (${character.exhaustion} → ${character.exhaustion - 1})` : 'Exhaustion remains 0'
                ].map((line, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1218] border border-slate-800 text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-800 bg-[#0d1218] flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-600 text-slate-300 text-xs font-bold uppercase cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={mode === 'short' ? finishShortRest : finishLongRest}
            className={`px-4 py-2 rounded-lg text-white text-xs font-bold uppercase cursor-pointer ${
              mode === 'short' ? 'bg-amber-600 hover:bg-amber-500' : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            {mode === 'short' ? 'Complete Short Rest' : 'Complete Long Rest'}
          </button>
        </div>
      </div>
    </div>
  );
};
