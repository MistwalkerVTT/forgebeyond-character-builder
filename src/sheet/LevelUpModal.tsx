import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpCircle, CheckCircle2, Dices, Sparkles, X } from 'lucide-react';
import type { CharacterSheetData } from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';
import { computeCharacter, formatSigned } from '../engine/characterCalculator';
import { getAutoResourcesForCharacter, mergeAutoResources } from '../engine/classFeatureRules';
import { syncSubclassAlwaysPreparedSpells } from '../engine/subclassSpells';
import type { DiceRollRequest } from '../types/dice';

interface LevelUpModalProps {
  open: boolean;
  character: CharacterSheetData;
  catalog: CompendiumCatalog;
  onChange: (updated: CharacterSheetData) => void;
  onRoll: (req: DiceRollRequest) => number;
  onClose: () => void;
}

const ASI_LEVELS = new Set([4, 8, 12, 16, 19]);

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  open,
  character,
  catalog,
  onChange,
  onRoll,
  onClose
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(character.classes[0]?.id || '');
  const [hpMode, setHpMode] = useState<'fixed' | 'roll'>('fixed');
  const [rolledHp, setRolledHp] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const computed = useMemo(() => computeCharacter(character), [character]);
  const targetClass = character.classes.find((c) => c.id === selectedClassId) || character.classes[0];

  const nextLevel = targetClass ? targetClass.level + 1 : 1;
  const canLevelUp = Boolean(targetClass && computed.totalLevel < 20);
  const hitDie = targetClass?.hitDie || 8;
  const fixedGain = Math.floor(hitDie / 2) + 1;
  const conMod = computed.abilities.con.modifier;

  const classDef = useMemo(() => {
    if (!targetClass) return null;
    return (
      catalog.classes.find(
        (c) => c.id === targetClass.classId || (c.name.toLowerCase() === targetClass.className.toLowerCase() && c.edition === targetClass.edition)
      ) || catalog.classes.find((c) => c.name.toLowerCase() === targetClass.className.toLowerCase()) || null
    );
  }, [catalog.classes, targetClass]);

  const unlockedFeatures = useMemo(() => {
    if (!classDef || !targetClass) return [];
    const list: { name: string; source: string; snippet?: string }[] = [];
    for (const f of classDef.features || []) {
      if (f.level === nextLevel) list.push({ name: f.name, source: targetClass.className, snippet: f.snippet });
    }
    const sub = classDef.subclasses?.find((s) => s.name === targetClass.subclassName);
    if (sub) {
      for (const f of sub.features || []) {
        if (f.level === nextLevel) list.push({ name: f.name, source: sub.name, snippet: f.snippet });
      }
    }
    return list;
  }, [classDef, targetClass, nextLevel]);

  if (!open || !targetClass) return null;

  const isAsiLevel = ASI_LEVELS.has(nextLevel);
  const rawRollValue = hpMode === 'roll' && rolledHp !== null ? rolledHp : fixedGain;
  const totalHpIncrease = Math.max(1, rawRollValue + conMod);

  const handleRollHitDie = () => {
    const res = onRoll({
      label: `Level ${nextLevel} HP Roll (1d${hitDie})`,
      formula: `1d${hitDie}`,
      rollType: 'hitDie',
      characterName: character.name
    });
    setRolledHp(Math.max(1, res));
    setHpMode('roll');
  };

  const handleApplyLevelUp = () => {
    if (!canLevelUp) return;
    const updatedClasses = character.classes.map((c) => {
      if (c.id !== targetClass.id) return c;
      const nextHpPerLevel = { ...(c.hpPerLevel || {}) };
      if (hpMode === 'roll' && rolledHp !== null) {
        nextHpPerLevel[nextLevel] = rolledHp;
      }
      return {
        ...c,
        level: nextLevel,
        hpPerLevel: nextHpPerLevel
      };
    });

    const nextChar: CharacterSheetData = {
      ...character,
      preferences: {
        ...character.preferences,
        hpType: hpMode === 'roll' ? 'manual' : character.preferences.hpType
      },
      classes: updatedClasses
    };

    const nextComp = computeCharacter(nextChar);
    nextChar.hpCurrent = Math.min(nextComp.maxHp.total, character.hpCurrent + totalHpIncrease);
    nextChar.resources = mergeAutoResources(nextChar.resources, getAutoResourcesForCharacter(nextChar, nextComp));
    nextChar.spells = syncSubclassAlwaysPreparedSpells(nextChar, catalog);

    onChange(nextChar);
    setRolledHp(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#121820] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-700 bg-[#0d1218] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowUpCircle className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-white leading-tight">
                Guided Level Up (Level {computed.totalLevel} → {Math.min(20, computed.totalLevel + 1)})
              </h2>
              <p className="text-xs text-slate-400">{character.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {!canLevelUp ? (
            <div className="text-sm text-amber-300 font-semibold text-center py-6">
              {character.name} is already at maximum Level 20!
            </div>
          ) : (
            <>
              {/* Step 1: Class to advance */}
              {character.classes.length > 1 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-slate-400">Select Class to Advance</label>
                  <select
                    value={targetClass.id}
                    onChange={(e) => {
                      setSelectedClassId(e.target.value);
                      setRolledHp(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-600 bg-[#0d1218] text-sm font-bold text-white"
                  >
                    {character.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.className} (Lvl {c.level} → {c.level + 1})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Step 2: Hit Points Gain */}
              <div className="rounded-xl border border-slate-700 bg-[#17202b] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Hit Points (d{hitDie} + {formatSigned(conMod)} CON)
                  </span>
                  <span className="text-sm font-extrabold text-white">+{totalHpIncrease} Max HP</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setHpMode('fixed')}
                    className={`p-2.5 rounded-lg border text-xs font-bold text-left cursor-pointer ${
                      hpMode === 'fixed'
                        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                        : 'bg-[#0d1218] border-slate-700 text-slate-300'
                    }`}
                  >
                    <div>Fixed Average</div>
                    <div className="text-[11px] font-normal text-slate-400">
                      {fixedGain} + {conMod} CON = +{Math.max(1, fixedGain + conMod)} HP
                    </div>
                  </button>
                  <button
                    onClick={handleRollHitDie}
                    className={`p-2.5 rounded-lg border text-xs font-bold text-left cursor-pointer flex items-center justify-between ${
                      hpMode === 'roll'
                        ? 'bg-amber-950/60 border-amber-400 text-amber-200'
                        : 'bg-[#0d1218] border-slate-700 text-slate-300 hover:border-amber-400'
                    }`}
                  >
                    <div>
                      <div>Roll 1d{hitDie}</div>
                      <div className="text-[11px] font-normal text-slate-400">
                        {rolledHp !== null ? `Rolled ${rolledHp} (+${totalHpIncrease} HP)` : 'Click to roll'}
                      </div>
                    </div>
                    <Dices className="w-4 h-4 text-amber-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Step 3: Newly Unlocked Features */}
              <div className="rounded-xl border border-slate-700 bg-[#0d1218] p-3.5 space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Unlocked at {targetClass.className} Level {nextLevel}
                </div>
                {unlockedFeatures.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    Spell slot progression, Hit Dice (+1d{hitDie}), and class resources update automatically.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {unlockedFeatures.map((f, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-white">{f.name}</span>{' '}
                          <span className="text-[10px] text-slate-400">({f.source})</span>
                          {f.snippet && <div className="text-[11px] text-slate-400">{f.snippet}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {isAsiLevel && (
                  <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
                    <strong>ASI / Feat Unlocked!</strong> After confirming Level {nextLevel}, open the <strong>Builder</strong> to assign your +2 ASI or Feat.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0d1218] flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-600 text-slate-300 text-xs font-bold uppercase cursor-pointer"
          >
            Cancel
          </button>
          {canLevelUp && (
            <button
              onClick={handleApplyLevelUp}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase cursor-pointer"
            >
              Confirm Level {nextLevel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
