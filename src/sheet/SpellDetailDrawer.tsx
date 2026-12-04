import React, { useEffect, useState } from 'react';
import { Minus, Plus, Sparkles, X } from 'lucide-react';
import type { CharacterSpell } from '../types/character';
import type { ComputedSpellcasting } from '../engine/characterCalculator';
import { formatSigned } from '../engine/characterCalculator';
import { computeUpcastEffect, getAvailableCastSlotOptions, isHealingSpell } from '../engine/spellScaling';

interface SpellDetailDrawerProps {
  spell: CharacterSpell | null;
  spellcasting: ComputedSpellcasting;
  spellcastingMod?: number;
  edition?: '2024' | '2014' | 'both';
  agonizingBlastMod?: number;
  spellSlotsUsed: Record<number, number>;
  pactSlotsUsed: number;
  characterLevel?: number;
  onCast: (spell: CharacterSpell, castLevel: number) => void;
  onCastRitual?: (spell: CharacterSpell) => void;
  onRollDamage?: (spell: CharacterSpell, castLevel: number, formula: string) => void;
  onClose: () => void;
}

function ordinal(lvl: number): string {
  if (lvl === 0) return 'Cantrip';
  if (lvl === 1) return '1st';
  if (lvl === 2) return '2nd';
  if (lvl === 3) return '3rd';
  return `${lvl}th`;
}

export const SpellDetailDrawer: React.FC<SpellDetailDrawerProps> = ({
  spell,
  spellcasting,
  spellcastingMod,
  edition = '2024',
  agonizingBlastMod = 0,
  spellSlotsUsed,
  pactSlotsUsed,
  characterLevel = 1,
  onCast,
  onCastRitual,
  onRollDamage,
  onClose
}) => {
  const [castLevel, setCastLevel] = useState<number>(spell?.level || 0);

  useEffect(() => {
    if (spell) setCastLevel(spell.level);
  }, [spell?.id]);

  useEffect(() => {
    if (!spell) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spell, onClose]);

  if (!spell) return null;

  const slotOptions = getAvailableCastSlotOptions(
    spell.level,
    spellcasting,
    spellSlotsUsed,
    pactSlotsUsed
  );
  const minLvl = spell.level;
  const maxLvl = slotOptions.length > 0 ? slotOptions[slotOptions.length - 1].level : spell.level;
  const currentSlot = slotOptions.find((o) => o.level === castLevel);
  const upcast = computeUpcastEffect(
    spell,
    castLevel,
    characterLevel,
    spellcastingMod,
    edition,
    agonizingBlastMod
  );
  const healing = isHealingSpell(spell);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[400px] max-h-[88vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none bg-[#12171e] text-slate-100 border-t sm:border-t-0 sm:border-l border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#19202a] border-b border-slate-700 flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {spell.sourceClass || 'Spell'}
            </div>
            <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              {spell.name}
            </h3>
            <p className="text-xs italic text-slate-400">
              {spell.level === 0 ? `${spell.school} Cantrip` : `${ordinal(spell.level)} Level ${spell.school}`}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        {/* Exact D&D Beyond Cast + LEVEL [ - ] 1st [ + ] Bar (Matches Screenshot 1) */}
        <div className="px-5 py-3 bg-[#161c24] border-b border-slate-700 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              disabled={spell.level > 0 && currentSlot && currentSlot.remaining <= 0}
              onClick={() => onCast(spell, castLevel)}
              className="px-3.5 py-1.5 rounded bg-[#bfa054] hover:bg-[#d2b363] text-[#11161d] font-extrabold text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
            >
              {spell.level === 0 ? 'Cast' : `Cast (${currentSlot?.remaining ?? 0} left)`}
            </button>
            {spell.ritual && spell.level > 0 && onCastRitual && (
              <button
                onClick={() => onCastRitual(spell)}
                className="px-2.5 py-1.5 rounded border border-sky-500/70 bg-sky-950/60 hover:bg-sky-600 text-sky-200 hover:text-white font-extrabold text-[10px] uppercase tracking-wider cursor-pointer"
                title="Cast as a Ritual (+10 min casting time, consumes ZERO spell slots)"
              >
                Ritual (Free)
              </button>
            )}
          </div>

          {spell.level > 0 && maxLvl > minLvl && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase text-slate-400">LEVEL</span>
              <button
                disabled={castLevel <= minLvl}
                onClick={() => setCastLevel((l) => Math.max(minLvl, l - 1))}
                className="w-6 h-6 rounded bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-extrabold w-8 text-center text-amber-300">
                {ordinal(castLevel)}
              </span>
              <button
                disabled={castLevel >= maxLvl}
                onClick={() => setCastLevel((l) => Math.min(maxLvl, l + 1))}
                className="w-6 h-6 rounded bg-[#bfa054] hover:bg-[#d2b363] text-[#11161d] flex items-center justify-center disabled:opacity-35 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 pb-safe space-y-4 text-xs">
          {/* Interactive Scaled Roll Pills */}
          {(upcast.scaledDice || spell.isAttack || spell.saveAbility) && (
            <div className="p-3 rounded-lg bg-[#1a222c] border border-slate-700 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {spell.isAttack && (
                  <button
                    onClick={() => onCast(spell, castLevel)}
                    className="ddb-roll-pill px-3 py-1.5 text-xs border-amber-400/70"
                  >
                    Attack {formatSigned(spellcasting.spellAttackBonus)}
                  </button>
                )}
                {spell.saveAbility && (
                  <span className="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 font-bold text-slate-200">
                    {spell.saveAbility.toUpperCase()} Save DC {spellcasting.spellSaveDc}
                  </span>
                )}
                {upcast.scaledDice && (
                  <button
                    onClick={() => onRollDamage?.(spell, castLevel, upcast.scaledDice!)}
                    className={`ddb-roll-pill px-3 py-1.5 text-xs ${
                      healing ? 'border-emerald-400/70 text-emerald-300' : 'border-amber-400/70 text-amber-200'
                    }`}
                  >
                    {healing ? `Heal ${upcast.scaledDice}` : `Roll ${upcast.scaledDice} ${spell.damageType || ''}`}
                  </button>
                )}
              </div>
              {upcast.bonusSummary && (
                <div className="text-[11px] font-semibold text-sky-300">{upcast.bonusSummary}</div>
              )}
            </div>
          )}

          {/* Metadata Table */}
          <div className="grid grid-cols-2 gap-2 py-2 border-y border-slate-800 text-xs">
            <div><strong className="text-slate-400">Casting Time:</strong> {spell.castingTime}</div>
            <div><strong className="text-slate-400">Range/Area:</strong> {spell.range}</div>
            <div><strong className="text-slate-400">Components:</strong> {spell.components}</div>
            <div><strong className="text-slate-400">Duration:</strong> {spell.duration}</div>
          </div>

          {/* Description */}
          <div className="leading-relaxed whitespace-pre-line text-slate-200">
            {spell.description}
          </div>

          {/* At Higher Levels */}
          {(upcast.ruleSummary || spell.higherLevels) && (
            <div className="p-3 rounded-lg bg-[#1a222c] border border-slate-700 space-y-1">
              <div className="font-bold italic text-amber-300">At Higher Levels.</div>
              <div className="text-slate-200">{upcast.ruleSummary || spell.higherLevels}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
