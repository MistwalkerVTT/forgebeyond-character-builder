import React, { useMemo, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ChevronDown, ChevronUp, Search, Sparkles, X } from 'lucide-react';
import type { CharacterSheetData } from '../types/character';
import type { CompendiumCatalog, CompendiumSpell } from '../types/compendium';
import type { ComputedCharacter } from '../engine/characterCalculator';
import { getClassSpellLimits } from '../engine/spellScaling';

interface ManageSpellsDrawerProps {
  open: boolean;
  character: CharacterSheetData;
  computed: ComputedCharacter;
  catalog: CompendiumCatalog;
  onChange: (updated: CharacterSheetData) => void;
  onClose: () => void;
}

function ordinal(lvl: number): string {
  if (lvl === 0) return 'CANTRIP';
  if (lvl === 1) return '1ST';
  if (lvl === 2) return '2ND';
  if (lvl === 3) return '3RD';
  return `${lvl}TH`;
}

export const ManageSpellsDrawer: React.FC<ManageSpellsDrawerProps> = ({
  open,
  character,
  computed,
  catalog,
  onChange,
  onClose
}) => {
  const [search, setSearch] = useState('');
  const [selectedLevels, setSelectedLevels] = useState<number[]>([]);
  const [sourceFilter, setSourceFilter] = useState<'all' | '2024' | '2014'>('all');
  const [classOnly, setClassOnly] = useState(true);
  const [expandedSpellId, setExpandedSpellId] = useState<string | null>(null);
  const [slotsOpen, setSlotsOpen] = useState(false);

  const limits = useMemo(() => getClassSpellLimits(character, computed), [character, computed]);
  const strictRules = character.preferences.usePrerequisites !== false;

  const casterClassNames = useMemo(
    () => character.classes.map((c) => c.className.toLowerCase()),
    [character.classes]
  );

  const availableLevels = useMemo(() => {
    const lvls: number[] = [];
    if (limits.maxCantrips > 0) lvls.push(0);
    for (let l = 1; l <= Math.max(1, limits.maxSpellLevel); l++) lvls.push(l);
    return lvls;
  }, [limits.maxCantrips, limits.maxSpellLevel]);

  const filteredSpells = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.spells
      .filter((sp) => {
        // PHB rule: cannot prepare spells higher than max castable spell level
        if (sp.level > limits.maxSpellLevel) return false;
        if (sp.level === 0 && limits.maxCantrips === 0 && strictRules) return false;
        // Filter by class spell list
        if (classOnly && casterClassNames.length > 0 && sp.classes && sp.classes.length > 0) {
          const matchesClass = sp.classes.some((cn) =>
            casterClassNames.some((myClass) => myClass.includes(cn.toLowerCase()) || cn.toLowerCase().includes(myClass))
          );
          if (!matchesClass) return false;
        }
        if (selectedLevels.length > 0 && !selectedLevels.includes(sp.level)) return false;
        if (sourceFilter !== 'all' && sp.edition !== sourceFilter) return false;
        if (q && !sp.name.toLowerCase().includes(q) && !sp.school.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }, [catalog.spells, limits.maxSpellLevel, limits.maxCantrips, strictRules, classOnly, casterClassNames, selectedLevels, sourceFilter, search]);

  if (!open) return null;

  const toggleLevel = (lvl: number) => {
    setSelectedLevels((prev) =>
      prev.includes(lvl) ? prev.filter((x) => x !== lvl) : [...prev, lvl]
    );
  };

  const handleToggleSpell = (sp: CompendiumSpell) => {
    const existing = character.spells.find((x) => x.name.toLowerCase() === sp.name.toLowerCase());
    if (existing) {
      if (existing.alwaysPrepared) return; // Cannot unprepare domain/circle always-prepared spells
      onChange({
        ...character,
        spells: character.spells.filter((x) => x.id !== existing.id)
      });
      return;
    }

    // Enforce PHB limits
    if (sp.level === 0 && limits.cantripCount >= limits.maxCantrips) return;
    if (sp.level > 0 && limits.preparedCount >= limits.maxPrepared) return;

    onChange({
      ...character,
      spells: [
        ...character.spells,
        {
          id: uuidv4(),
          compendiumId: sp.id,
          name: sp.name,
          level: sp.level,
          school: sp.school,
          castingTime: sp.castingTime,
          range: sp.range,
          components: sp.components,
          duration: sp.duration,
          concentration: sp.concentration,
          ritual: sp.ritual,
          description: sp.description,
          higherLevels: sp.higherLevels,
          damageDice: sp.damageDice,
          damageType: sp.damageType,
          saveAbility: sp.saveAbility,
          isAttack: sp.isAttack,
          prepared: true,
          sourceClass: limits.primaryClassName
        }
      ]
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[430px] max-h-[90vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none bg-[#12171e] text-slate-100 border-t sm:border-t-0 sm:border-l border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Spell Slots Collapsible Bar (Matches Screenshot 2) */}
        <div className="bg-[#1b222c] border-b border-slate-700 px-4 py-3 flex items-center justify-between gap-2">
          <button
            onClick={() => setSlotsOpen((v) => !v)}
            className="flex-1 flex items-center justify-between text-left cursor-pointer"
          >
            <span className="font-bold text-sm text-white">Spell Slots</span>
            <div className="flex items-center gap-3 mr-2">
              {Object.entries(computed.spellcasting.spellSlots).map(([lvl, max]) => (
                <div key={lvl} className="text-center leading-tight">
                  <div className="text-[10px] text-slate-400">{ordinal(Number(lvl)).toLowerCase()}</div>
                  <div className="text-xs font-extrabold text-white">{max}</div>
                </div>
              ))}
              {slotsOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </div>
          </button>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        {slotsOpen && (
          <div className="bg-[#161c24] border-b border-slate-700 px-4 py-2.5 text-xs text-slate-300">
            Max castable spell level: <strong className="text-amber-300">{ordinal(limits.maxSpellLevel)}</strong> •{' '}
            {limits.formulaNote}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-safe space-y-4">
          {/* Class Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-amber-600/20 border border-amber-500/50 flex items-center justify-center text-amber-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-display font-extrabold text-base uppercase tracking-wider text-white">
                {limits.primaryClassName}
              </span>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={classOnly}
                onChange={(e) => setClassOnly(e.target.checked)}
                className="accent-amber-500"
              />
              {limits.primaryClassName} List Only
            </label>
          </div>

          {/* Add Spells Gold-Accented Bar */}
          <div className="border-l-4 border-amber-400 bg-[#1b222c] px-3 py-2 flex items-center justify-between rounded-r">
            <span className="font-bold text-sm text-white">Add Spells</span>
            <span className="text-[11px] text-slate-400">Max Spell Level: {limits.maxSpellLevel}</span>
          </div>

          {/* PHB Spell Preparation & Cantrip Counters */}
          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">
                {limits.limitLabel}:{' '}
                <span className={limits.preparedCount >= limits.maxPrepared ? 'text-amber-400' : 'text-emerald-400'}>
                  {limits.preparedCount} / {limits.maxPrepared}
                </span>
              </span>
              {limits.alwaysPreparedCount > 0 && (
                <span className="text-[11px] text-slate-400">
                  +{limits.alwaysPreparedCount} Always Prepared
                </span>
              )}
            </div>
            {limits.maxCantrips > 0 && (
              <div className="text-[11px] text-slate-300">
                Cantrips Known:{' '}
                <strong className={limits.cantripCount >= limits.maxCantrips ? 'text-amber-400' : 'text-emerald-400'}>
                  {limits.cantripCount} / {limits.maxCantrips}
                </strong>
              </div>
            )}
            <div className="text-[10px] text-slate-400">{limits.formulaNote}</div>
          </div>

          {/* Search Filter */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-200">Filter</div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Enter Spell Name"
                className="w-full pl-9 pr-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Filter By Spell Level Pills */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-200">Filter By Spell Level</div>
            <div className="flex flex-wrap gap-1.5">
              {availableLevels.map((lvl) => {
                const active = selectedLevels.includes(lvl);
                return (
                  <button
                    key={lvl}
                    onClick={() => toggleLevel(lvl)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-bold uppercase cursor-pointer transition ${
                      active
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'border-amber-500/40 text-slate-300 hover:border-amber-400'
                    }`}
                  >
                    {ordinal(lvl)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter By Source Category */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-200">Filter By Source Category</div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'ALL SOURCES'],
                  ['2024', '5.5E CORE RULES'],
                  ['2014', '5E EXPANDED / LEGACY']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSourceFilter(id)}
                  className={`px-2.5 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer transition ${
                    sourceFilter === id
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'border-amber-500/40 text-slate-300 hover:border-amber-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Spell Rows (Matches Screenshot 2 exact list with PREPARE / gold UNPREPARE buttons) */}
          <div className="divide-y divide-slate-800 border-t border-slate-800 pt-1">
            {filteredSpells.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No spells match your filters. Try unchecking &ldquo;{limits.primaryClassName} List Only&rdquo; or clearing search.
              </div>
            ) : (
              filteredSpells.slice(0, 120).map((sp) => {
                const existing = character.spells.find((x) => x.name.toLowerCase() === sp.name.toLowerCase());
                const isPrepared = Boolean(existing);
                const isAlways = Boolean(existing?.alwaysPrepared);
                const isCantrip = sp.level === 0;
                const atLimit = isCantrip
                  ? limits.cantripCount >= limits.maxCantrips
                  : limits.preparedCount >= limits.maxPrepared;
                const disabled = isAlways || (!isPrepared && atLimit);
                const expanded = expandedSpellId === sp.id;

                return (
                  <div key={sp.id} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => setExpandedSpellId(expanded ? null : sp.id)}
                        className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="font-bold italic text-sm text-slate-100 truncate">{sp.name}</span>
                        {sp.concentration && (
                          <span className="text-[9px] font-extrabold px-1 rounded bg-slate-700 text-slate-200 shrink-0" title="Concentration">
                            C
                          </span>
                        )}
                        {sp.ritual && (
                          <span className="text-[9px] font-extrabold px-1 rounded bg-slate-700 text-slate-200 shrink-0" title="Ritual">
                            R
                          </span>
                        )}
                        <span className="text-xs text-slate-400 shrink-0">
                          ({sp.level === 0 ? 'Cantrip' : ordinal(sp.level).toLowerCase()})
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          disabled={disabled}
                          onClick={() => handleToggleSpell(sp)}
                          title={
                            isAlways
                              ? 'Always Prepared by Subclass / Circle'
                              : !isPrepared && atLimit
                                ? isCantrip
                                  ? `Cantrip limit reached (${limits.cantripCount}/${limits.maxCantrips})`
                                  : `${limits.limitLabel} limit reached (${limits.preparedCount}/${limits.maxPrepared})`
                                : undefined
                          }
                          className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase tracking-wider border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isAlways
                              ? 'bg-sky-900/50 border-sky-500/50 text-sky-200'
                              : isPrepared
                                ? 'bg-[#bfa054] border-[#d6b96d] text-[#11161d] hover:bg-[#d2b363]'
                                : 'bg-[#0e1319] border-slate-500 text-slate-200 hover:border-amber-400'
                          }`}
                        >
                          {isAlways ? 'ALWAYS' : isPrepared ? (isCantrip ? 'REMOVE' : 'UNPREPARE') : isCantrip ? 'LEARN' : 'PREPARE'}
                        </button>
                        <button
                          onClick={() => setExpandedSpellId(expanded ? null : sp.id)}
                          className="p-1 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-2 p-2.5 rounded bg-[#0d1218] border border-slate-800 text-xs text-slate-300 space-y-1">
                        <div className="text-[11px] text-slate-400">
                          {sp.school} • {sp.castingTime} • {sp.range} • {sp.components} • {sp.duration}
                        </div>
                        <p className="leading-relaxed whitespace-pre-line">{sp.description}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
