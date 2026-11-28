import React, { useMemo, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  ABILITIES,
  SKILLS,
  type AbilityKey,
  type CharacterSheetData,
  type ClassChoiceEntry,
  type SkillKey
} from '../types/character';
import type { CompendiumCatalog, CompendiumClass } from '../types/compendium';
import {
  computeCharacter,
  formatSigned,
  getPointBuySpent,
  POINT_BUY_COSTS
} from '../engine/characterCalculator';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  ExternalLink,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  User,
  Users
} from 'lucide-react';

interface CharacterBuilderProps {
  character: CharacterSheetData;
  catalog: CompendiumCatalog;
  onChange: (updated: CharacterSheetData) => void;
  onViewSheet: () => void;
  onOpenCobaltSync: () => void;
}

const STEPS = [
  { id: 'home', label: '1. Home', icon: Settings },
  { id: 'class', label: '2. Class', icon: Swords },
  { id: 'background', label: '3. Background', icon: BookOpen },
  { id: 'species', label: '4. Species', icon: Users },
  { id: 'abilities', label: '5. Abilities', icon: Dices },
  { id: 'equipment', label: '6. Equipment & Bio', icon: User }
] as const;

type StepId = (typeof STEPS)[number]['id'];

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const FIGHTING_STYLES = ['Archery', 'Defense', 'Dueling', 'Great Weapon Fighting', 'Protection', 'Two-Weapon Fighting', 'Blind Fighting', 'Thrown Weapon Fighting'];

function getAsiLevelsForClass(className: string): number[] {
  const lower = className.toLowerCase();
  if (lower.includes('fighter')) return [4, 6, 8, 12, 14, 16, 19];
  if (lower.includes('rogue')) return [4, 8, 10, 12, 16, 19];
  return [4, 8, 12, 16, 19];
}

export const CharacterBuilder: React.FC<CharacterBuilderProps> = ({
  character,
  catalog,
  onChange,
  onViewSheet,
  onOpenCobaltSync
}) => {
  const [step, setStep] = useState<StepId>('home');
  const [search, setSearch] = useState('');
  const [editionFilter, setEditionFilter] = useState<'all' | '2024' | '2014'>('all');
  const [showAddClass, setShowAddClass] = useState(character.classes.length === 0);

  const computed = useMemo(() => computeCharacter(character), [character]);

  const filterByEdition = <T extends { edition?: '2024' | '2014'; name: string }>(list: T[]) => {
    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      if (editionFilter !== 'all' && item.edition && item.edition !== editionFilter) return false;
      if (character.preferences.edition !== 'both' && item.edition && item.edition !== character.preferences.edition) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const addClassToCharacter = (cls: CompendiumClass) => {
    const isFirst = character.classes.length === 0;
    const entry: ClassChoiceEntry = {
      id: uuidv4(),
      classId: cls.id,
      className: cls.name,
      edition: cls.edition,
      level: 1,
      hitDie: cls.hitDie,
      isStartingClass: isFirst,
      spellcastingAbility: cls.spellcastingAbility || null,
      casterProgression: cls.casterProgression,
      chosenSkills: [],
      chosenExpertise: [],
      hpPerLevel: {},
      asiChoices: {}
    };

    const nextArmor = Array.from(new Set([...character.armorProficiencies, ...cls.armorProficiencies]));
    const nextWeapons = Array.from(new Set([...character.weaponProficiencies, ...cls.weaponProficiencies]));
    const nextTools = Array.from(new Set([...character.toolProficiencies, ...cls.toolProficiencies]));

    // Auto-seed iconic class resources
    const nextResources = [...character.resources];
    const ensureRes = (name: string, max: number, resetOn: 'short' | 'long', desc: string) => {
      if (!nextResources.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
        nextResources.push({
          id: uuidv4(),
          name,
          source: cls.name,
          max,
          used: 0,
          resetOn,
          activationType: 'bonus',
          description: desc
        });
      }
    };
    const lower = cls.name.toLowerCase();
    if (lower.includes('fighter')) ensureRes('Second Wind', 2, 'short', 'Bonus Action: Regain 1d10 + Fighter level HP.');
    if (lower.includes('barbarian')) ensureRes('Rage', 2, 'long', 'Bonus Action: Enter primal Rage.');
    if (lower.includes('bard')) ensureRes('Bardic Inspiration', Math.max(1, computed.abilities.cha.modifier), 'long', 'Bonus Action: Grant an ally an Inspiration die.');
    if (lower.includes('paladin')) ensureRes('Lay on Hands', 5, 'long', 'Healing pool equal to 5 × Paladin level.');
    if (lower.includes('cleric')) ensureRes('Channel Divinity', 2, 'short', 'Channel divine energy.');
    if (lower.includes('druid')) ensureRes('Wild Shape', 2, 'short', 'Transform into a Beast.');
    if (lower.includes('monk')) ensureRes("Monk's Focus", 2, 'short', 'Spend Focus Points for Flurry of Blows, Patient Defense, Step of the Wind.');
    if (lower.includes('sorcerer')) ensureRes('Sorcery Points', 2, 'long', 'Fuel Metamagic and Font of Magic.');

    const updated: CharacterSheetData = {
      ...character,
      classes: [...character.classes, entry],
      armorProficiencies: nextArmor,
      weaponProficiencies: nextWeapons,
      toolProficiencies: nextTools,
      resources: nextResources
    };
    const nextComp = computeCharacter(updated);
    updated.hpCurrent = nextComp.maxHp.total;
    onChange(updated);
    setShowAddClass(false);
  };

  const updateClassEntry = (entryId: string, patch: Partial<ClassChoiceEntry>) => {
    const updated: CharacterSheetData = {
      ...character,
      classes: character.classes.map((c) => (c.id === entryId ? { ...c, ...patch } : c))
    };
    const nextComp = computeCharacter(updated);
    if (updated.hpCurrent > nextComp.maxHp.total || updated.hpCurrent === computed.maxHp.total) {
      updated.hpCurrent = nextComp.maxHp.total;
    }
    onChange(updated);
  };

  const removeClassEntry = (entryId: string) => {
    const remaining = character.classes.filter((c) => c.id !== entryId);
    if (remaining.length > 0 && !remaining.some((c) => c.isStartingClass)) {
      remaining[0] = { ...remaining[0], isStartingClass: true };
    }
    onChange({ ...character, classes: remaining });
  };

  const roll4d6DropLowest = () => {
    const rolled = {} as Record<AbilityKey, number>;
    for (const ab of ABILITIES) {
      const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1).sort((a, b) => a - b);
      rolled[ab.key] = rolls[1] + rolls[2] + rolls[3];
    }
    onChange({ ...character, abilityMethod: 'manual', baseAbilities: rolled });
  };

  const stepIdx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="min-h-[calc(100vh-56px)] flex flex-col">
      {/* D&D Beyond style Builder Stepper Bar */}
      <div
        className="sticky top-14 z-30 border-b shadow-sm"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar snap-x w-full sm:w-auto pb-0.5 sm:pb-0">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => { setStep(s.id); setSearch(''); }}
                  className={`snap-start flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition whitespace-nowrap cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[var(--ddb-red)] text-white shadow-sm'
                      : 'hover:bg-black/5 dark:hover:bg-white/5 text-[var(--ddb-text-muted)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {s.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--ddb-text-muted)]">
              <span>Lvl <strong className="text-[var(--ddb-text)]">{computed.totalLevel}</strong></span>
              <span>AC <strong className="text-[var(--ddb-text)]">{computed.ac.total}</strong></span>
              <span>HP <strong className="text-[var(--ddb-text)]">{computed.maxHp.total}</strong></span>
              <span>PB <strong className="text-[var(--ddb-text)]">+{computed.proficiencyBonus}</strong></span>
            </div>
            <button
              onClick={onViewSheet}
              className="flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider shadow-sm transition cursor-pointer shrink-0"
            >
              View Sheet <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Builder Body */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {/* STEP 1: HOME / PREFERENCES */}
        {step === 'home' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-display font-bold">Character Preferences</h1>
                <p className="text-sm text-[var(--ddb-text-muted)]">
                  Configure your character name, ruleset edition (2024 / 2014), sourcebooks, and sheet rules.
                </p>
              </div>
              <button
                onClick={onOpenCobaltSync}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-bold transition hover:border-[var(--ddb-red)] cursor-pointer"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <Sparkles className="w-4 h-4 text-[var(--ddb-gold)]" />
                {catalog.cobaltConnected
                  ? `Cobalt Synced (${catalog.counts.classes} Classes, ${catalog.counts.spells} Spells, ${catalog.counts.items} Items)`
                  : 'Sync D&D Beyond via Cobalt'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                className="p-5 rounded-xl border space-y-4"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ddb-red)]">Identity</h2>
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                    Character Name
                  </label>
                  <input
                    type="text"
                    value={character.name}
                    onChange={(e) => onChange({ ...character, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border bg-transparent text-base font-semibold focus:outline-none focus:border-[var(--ddb-red)]"
                    style={{ borderColor: 'var(--ddb-border)' }}
                    placeholder="Enter hero name..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                    Portrait / Avatar URL
                  </label>
                  <input
                    type="url"
                    value={character.avatarUrl || ''}
                    onChange={(e) => onChange({ ...character, avatarUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border bg-transparent text-sm focus:outline-none focus:border-[var(--ddb-red)]"
                    style={{ borderColor: 'var(--ddb-border)' }}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                    Ruleset Edition
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['both', '2024', '2014'] as const).map((ed) => (
                      <button
                        key={ed}
                        onClick={() =>
                          onChange({
                            ...character,
                            preferences: { ...character.preferences, edition: ed }
                          })
                        }
                        className={`py-2 px-3 rounded-lg border text-xs font-bold uppercase transition cursor-pointer ${
                          character.preferences.edition === ed
                            ? 'bg-[var(--ddb-red)] text-white border-[var(--ddb-red)]'
                            : 'border-[var(--ddb-border)] hover:border-[var(--ddb-red)]'
                        }`}
                      >
                        {ed === 'both' ? 'Both (2024 + 2014)' : ed === '2024' ? '2024 Core' : '2014 Legacy'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="p-5 rounded-xl border space-y-4"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                  Sources & Mechanics
                </h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {(
                    [
                      ['core2024', '2024 Core Rules'],
                      ['legacy2014', '2014 Legacy Rules'],
                      ['expanded', 'Expanded Sourcebooks'],
                      ['homebrew', 'Homebrew Content']
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={character.preferences.sources[key]}
                        onChange={(e) =>
                          onChange({
                            ...character,
                            preferences: {
                              ...character.preferences,
                              sources: { ...character.preferences.sources, [key]: e.target.checked }
                            }
                          })
                        }
                        className="accent-[var(--ddb-red)] w-4 h-4"
                      />
                      <span className="font-medium text-xs">{label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                      Hit Point Type
                    </label>
                    <select
                      value={character.preferences.hpType}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          preferences: { ...character.preferences, hpType: e.target.value as 'fixed' | 'manual' }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="fixed">Fixed (Average)</option>
                      <option value="manual">Manual (Rolled)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                      Encumbrance
                    </label>
                    <select
                      value={character.preferences.encumbranceType}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          preferences: {
                            ...character.preferences,
                            encumbranceType: e.target.value as 'none' | 'standard' | 'variant'
                          }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="none">No Encumbrance</option>
                      <option value="standard">Standard (STR × 15)</option>
                      <option value="variant">Variant Encumbrance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                      Advancement
                    </label>
                    <select
                      value={character.preferences.advancementType}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          preferences: { ...character.preferences, advancementType: e.target.value as 'milestone' | 'xp' }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="milestone">Milestone</option>
                      <option value="xp">Experience Points (XP)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                      Sheet Privacy
                    </label>
                    <select
                      value={character.preferences.privacy}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          preferences: { ...character.preferences, privacy: e.target.value as 'public' | 'unlisted' | 'private' }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="public">Public (Shareable Link)</option>
                      <option value="unlisted">Unlisted</option>
                      <option value="private">Private</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: CLASS & MULTICLASSING */}
        {step === 'class' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Class & Multiclassing</h1>
                <p className="text-sm text-[var(--ddb-text-muted)]">
                  Total Character Level: <strong>{computed.totalLevel}</strong> • Proficiency Bonus:{' '}
                  <strong>+{computed.proficiencyBonus}</strong> • Max HP: <strong>{computed.maxHp.total}</strong>
                </p>
              </div>
              <button
                onClick={() => setShowAddClass((v) => !v)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" /> {showAddClass ? 'Hide Class Browser' : 'Add / Multiclass'}
              </button>
            </div>

            {/* Active Classes */}
            {character.classes.map((entry) => {
              const def = catalog.classes.find(
                (c) => c.id === entry.classId || (c.name.toLowerCase() === entry.className.toLowerCase() && c.edition === entry.edition)
              ) || catalog.classes.find((c) => c.name.toLowerCase() === entry.className.toLowerCase());
              const asiLevels = getAsiLevelsForClass(entry.className).filter((l) => l <= entry.level);

              return (
                <div
                  key={entry.id}
                  className="p-5 rounded-xl border space-y-4"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[var(--ddb-red)]/10 text-[var(--ddb-red)] flex items-center justify-center font-display font-bold text-lg">
                        {entry.className[0]}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-display font-bold">{entry.className}</h3>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            {entry.edition}
                          </span>
                          <span className="text-xs text-[var(--ddb-text-muted)]">Hit Die: d{entry.hitDie}</span>
                        </div>
                        {entry.subclassName && (
                          <p className="text-xs font-semibold text-[var(--ddb-red)]">{entry.subclassName}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold uppercase text-[var(--ddb-text-muted)]">Level</label>
                        <select
                          value={entry.level}
                          onChange={(e) => updateClassEntry(entry.id, { level: parseInt(e.target.value, 10) })}
                          className="px-3 py-1.5 rounded-lg border font-bold text-sm"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          {Array.from({ length: 20 }, (_, i) => i + 1).map((lvl) => (
                            <option key={lvl} value={lvl}>
                              Level {lvl}
                            </option>
                          ))}
                        </select>
                      </div>
                      {character.classes.length > 1 && (
                        <button
                          onClick={() => removeClassEntry(entry.id)}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Remove class"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Subclass & Fighting Style */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {entry.level >= (def?.subclassLevel || 3) && (
                      <div>
                        <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                          {def?.subclassTitle || 'Subclass'}
                        </label>
                        <select
                          value={entry.subclassName || ''}
                          onChange={(e) => updateClassEntry(entry.id, { subclassName: e.target.value || undefined })}
                          className="w-full px-3 py-2 rounded-lg border text-sm font-medium"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          <option value="">-- Choose Subclass --</option>
                          {(def?.subclasses || []).map((sc) => (
                            <option key={sc.id} value={sc.name}>
                              {sc.name} ({sc.edition})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {['fighter', 'paladin', 'ranger'].some((n) => entry.className.toLowerCase().includes(n)) && (
                      <div>
                        <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                          Fighting Style
                        </label>
                        <select
                          value={entry.fightingStyle || ''}
                          onChange={(e) => updateClassEntry(entry.id, { fightingStyle: e.target.value || undefined })}
                          className="w-full px-3 py-2 rounded-lg border text-sm font-medium"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          <option value="">-- Choose Fighting Style --</option>
                          {FIGHTING_STYLES.map((fs) => (
                            <option key={fs} value={fs}>
                              {fs}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Class Skill Proficiencies */}
                  <div>
                    <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1.5">
                      Class Skill Proficiencies ({entry.chosenSkills.length} / {def?.skillCount || 2} chosen)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(def?.skillChoices || SKILLS.map((s) => s.key)).map((sk) => {
                        const skDef = SKILLS.find((s) => s.key === sk);
                        const selected = entry.chosenSkills.includes(sk);
                        return (
                          <button
                            key={sk}
                            onClick={() => {
                              const next = selected
                                ? entry.chosenSkills.filter((x) => x !== sk)
                                : [...entry.chosenSkills, sk];
                              updateClassEntry(entry.id, { chosenSkills: next });
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer ${
                              selected
                                ? 'bg-[var(--ddb-red)] text-white border-[var(--ddb-red)]'
                                : 'border-[var(--ddb-border)] hover:border-[var(--ddb-red)]'
                            }`}
                          >
                            {skDef?.label || sk}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Expertise (Rogue / Bard / Ranger) */}
                  {['rogue', 'bard', 'ranger'].some((n) => entry.className.toLowerCase().includes(n)) && (
                    <div>
                      <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1.5">
                        Expertise (Double Proficiency)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {SKILLS.map((sk) => {
                          const selected = entry.chosenExpertise.includes(sk.key);
                          return (
                            <button
                              key={sk.key}
                              onClick={() => {
                                const next = selected
                                  ? entry.chosenExpertise.filter((x) => x !== sk.key)
                                  : [...entry.chosenExpertise, sk.key];
                                updateClassEntry(entry.id, { chosenExpertise: next });
                              }}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition cursor-pointer ${
                                selected
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'border-[var(--ddb-border)] text-[var(--ddb-text-muted)]'
                              }`}
                            >
                              {sk.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ASI / Feat Levels */}
                  {asiLevels.length > 0 && (
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="text-xs font-bold uppercase text-[var(--ddb-red)]">
                        Ability Score Improvements & Feats
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {asiLevels.map((lvl) => {
                          const choice = entry.asiChoices?.[lvl] || { type: 'asi', abilityBonuses: {} };
                          return (
                            <div
                              key={lvl}
                              className="p-3 rounded-lg border space-y-2"
                              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold">Level {lvl} Choice</span>
                                <div className="flex gap-1">
                                  {(['asi', 'feat'] as const).map((t) => (
                                    <button
                                      key={t}
                                      onClick={() =>
                                        updateClassEntry(entry.id, {
                                          asiChoices: {
                                            ...entry.asiChoices,
                                            [lvl]: t === 'asi' ? { type: 'asi', abilityBonuses: {} } : { type: 'feat' }
                                          }
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase cursor-pointer ${
                                        choice.type === t ? 'bg-[var(--ddb-red)] text-white' : 'bg-black/10'
                                      }`}
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              {choice.type === 'asi' ? (
                                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                                  {ABILITIES.map((ab) => (
                                    <div key={ab.key} className="text-center">
                                      <div className="text-[10px] font-bold text-[var(--ddb-text-muted)]">{ab.short}</div>
                                      <select
                                        value={choice.abilityBonuses?.[ab.key] || 0}
                                        onChange={(e) => {
                                          const val = parseInt(e.target.value, 10);
                                          updateClassEntry(entry.id, {
                                            asiChoices: {
                                              ...entry.asiChoices,
                                              [lvl]: {
                                                ...choice,
                                                abilityBonuses: { ...choice.abilityBonuses, [ab.key]: val }
                                              }
                                            }
                                          });
                                        }}
                                        className="w-full text-center text-xs font-bold rounded border py-0.5"
                                        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                                      >
                                        <option value={0}>0</option>
                                        <option value={1}>+1</option>
                                        <option value={2}>+2</option>
                                      </select>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <select
                                  value={choice.featName || ''}
                                  onChange={(e) => {
                                    const feat = catalog.feats.find((f) => f.name === e.target.value);
                                    updateClassEntry(entry.id, {
                                      asiChoices: {
                                        ...entry.asiChoices,
                                        [lvl]: {
                                          type: 'feat',
                                          featId: feat?.id,
                                          featName: feat?.name || e.target.value,
                                          abilityBonuses: feat?.abilityBonuses || {}
                                        }
                                      }
                                    });
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded border text-xs font-semibold"
                                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                                >
                                  <option value="">-- Choose Feat --</option>
                                  {catalog.feats.map((f) => (
                                    <option key={f.id} value={f.name}>
                                      {f.name} ({f.edition})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Class Browser */}
            {showAddClass && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search classes (2024 & 2014)..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
                      style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                    />
                  </div>
                  {(['all', '2024', '2014'] as const).map((ed) => (
                    <button
                      key={ed}
                      onClick={() => setEditionFilter(ed)}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                        editionFilter === ed ? 'bg-[var(--ddb-red)] text-white border-[var(--ddb-red)]' : 'border-[var(--ddb-border)]'
                      }`}
                    >
                      {ed}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filterByEdition(catalog.classes).map((cls) => (
                    <div
                      key={cls.id}
                      className="p-4 rounded-xl border flex flex-col justify-between gap-3 hover:border-[var(--ddb-red)] transition"
                      style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display font-bold text-base">{cls.name}</h4>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            {cls.edition} • d{cls.hitDie}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ddb-text-muted)] mt-1.5 line-clamp-3">
                          {cls.description}
                        </p>
                      </div>
                      <button
                        onClick={() => addClassToCharacter(cls)}
                        className="w-full py-2 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                      >
                        Add {cls.name}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: BACKGROUND */}
        {step === 'background' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-display font-bold">Choose Background</h1>
              <p className="text-sm text-[var(--ddb-text-muted)]">
                Selected: <strong>{character.backgroundName || 'None'}</strong>
                {character.backgroundOriginFeatName && <> • Origin Feat: <strong>{character.backgroundOriginFeatName}</strong></>}
              </p>
            </div>

            {/* 2024 Background Ability Score Bonuses */}
            <div
              className="p-4 rounded-xl border"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <div className="text-xs font-bold uppercase text-[var(--ddb-red)] mb-2">
                Background Ability Score Increases (+2/+1 or +1/+1/+1)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {ABILITIES.map((ab) => (
                  <div key={ab.key} className="text-center">
                    <label className="block text-[11px] font-bold text-[var(--ddb-text-muted)] mb-1">{ab.short}</label>
                    <select
                      value={character.backgroundAbilityBonuses?.[ab.key] || 0}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          backgroundAbilityBonuses: {
                            ...character.backgroundAbilityBonuses,
                            [ab.key]: parseInt(e.target.value, 10)
                          }
                        })
                      }
                      className="w-full py-1.5 rounded-lg border text-center text-sm font-bold"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value={0}>0</option>
                      <option value={1}>+1</option>
                      <option value={2}>+2</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search backgrounds..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filterByEdition(catalog.backgrounds).map((bg) => {
                const selected = character.backgroundName === bg.name;
                return (
                  <div
                    key={bg.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition ${
                      selected ? 'ring-2 ring-[var(--ddb-red)] border-[var(--ddb-red)]' : ''
                    }`}
                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: selected ? undefined : 'var(--ddb-border)' }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display font-bold text-base">{bg.name}</h4>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          {bg.edition}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ddb-text-muted)] mt-1 line-clamp-3">{bg.description}</p>
                      <div className="mt-2 space-y-1 text-[11px]">
                        {bg.skills.length > 0 && (
                          <div><strong>Skills:</strong> {bg.skills.join(', ')}</div>
                        )}
                        {bg.originFeatName && (
                          <div><strong>Origin Feat:</strong> {bg.originFeatName}</div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onChange({
                          ...character,
                          backgroundId: bg.id,
                          backgroundName: bg.name,
                          backgroundEdition: bg.edition,
                          backgroundSkills: bg.skills,
                          backgroundTools: bg.tools,
                          backgroundOriginFeatName: bg.originFeatName,
                          backgroundFeature: bg.featureName
                            ? { name: bg.featureName, description: bg.featureDescription || '' }
                            : undefined,
                          toolProficiencies: Array.from(new Set([...character.toolProficiencies, ...bg.tools]))
                        })
                      }
                      className={`w-full py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white'
                      }`}
                    >
                      {selected ? 'Selected' : `Choose ${bg.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: SPECIES / RACE */}
        {step === 'species' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-display font-bold">Choose Species / Race</h1>
              <p className="text-sm text-[var(--ddb-text-muted)]">
                Selected: <strong>{character.speciesName}</strong> • Size: <strong>{character.speciesSize}</strong> • Speed:{' '}
                <strong>{character.speciesSpeed} ft.</strong>
                {character.speciesDarkvision > 0 && <> • Darkvision: <strong>{character.speciesDarkvision} ft.</strong></>}
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search species & races (2024 & 2014)..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filterByEdition(catalog.species).map((sp) => {
                const selected = character.speciesName === sp.name;
                return (
                  <div
                    key={sp.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition ${
                      selected ? 'ring-2 ring-[var(--ddb-red)] border-[var(--ddb-red)]' : ''
                    }`}
                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: selected ? undefined : 'var(--ddb-border)' }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display font-bold text-base">{sp.name}</h4>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          {sp.edition}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--ddb-text-muted)] mt-0.5">
                        {sp.size} • {sp.speed} ft.{sp.darkvision ? ` • Darkvision ${sp.darkvision} ft.` : ''}
                      </div>
                      <p className="text-xs text-[var(--ddb-text-muted)] mt-1.5 line-clamp-3">{sp.description}</p>
                      {sp.traits.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {sp.traits.slice(0, 4).map((t) => (
                            <span
                              key={t.name}
                              className="text-[10px] px-1.5 py-0.5 rounded border"
                              style={{ borderColor: 'var(--ddb-border)' }}
                            >
                              {t.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() =>
                        onChange({
                          ...character,
                          speciesId: sp.id,
                          speciesName: sp.name,
                          speciesEdition: sp.edition,
                          speciesSize: sp.size,
                          speciesSpeed: sp.speed,
                          speciesDarkvision: sp.darkvision,
                          speciesAbilityBonuses: sp.abilityBonuses || {},
                          speciesLanguages: sp.languages,
                          languages: Array.from(new Set([...character.languages, ...sp.languages])),
                          speciesTraits: sp.traits.map((t, i) => ({
                            id: `sp-trait-${i}-${t.name}`,
                            name: t.name,
                            sourceType: 'species',
                            sourceName: sp.name,
                            snippet: t.snippet,
                            description: t.description
                          }))
                        })
                      }
                      className={`w-full py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white'
                      }`}
                    >
                      {selected ? 'Selected' : `Choose ${sp.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5: ABILITY SCORES */}
        {step === 'abilities' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Ability Scores</h1>
                <p className="text-sm text-[var(--ddb-text-muted)]">
                  Choose Standard Array, 27-Point Buy, or Manual / Rolled 4d6 drop lowest.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['standard', 'pointBuy', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      if (m === 'pointBuy') {
                        onChange({
                          ...character,
                          abilityMethod: 'pointBuy',
                          baseAbilities: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }
                        });
                      } else if (m === 'standard') {
                        onChange({
                          ...character,
                          abilityMethod: 'standard',
                          baseAbilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }
                        });
                      } else {
                        onChange({ ...character, abilityMethod: 'manual' });
                      }
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                      character.abilityMethod === m
                        ? 'bg-[var(--ddb-red)] text-white border-[var(--ddb-red)]'
                        : 'border-[var(--ddb-border)]'
                    }`}
                  >
                    {m === 'standard' ? 'Standard Array' : m === 'pointBuy' ? 'Point Buy' : 'Manual / Rolled'}
                  </button>
                ))}
                {character.abilityMethod === 'manual' && (
                  <button
                    onClick={roll4d6DropLowest}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase cursor-pointer"
                  >
                    <Dices className="w-4 h-4" /> Roll 4d6 Drop Lowest
                  </button>
                )}
              </div>
            </div>

            {character.abilityMethod === 'pointBuy' && (
              <div
                className="p-3 rounded-lg border flex items-center justify-between text-sm font-bold"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <span>Point Buy Budget</span>
                <span className={27 - getPointBuySpent(character.baseAbilities) < 0 ? 'text-red-500' : 'text-emerald-600'}>
                  {27 - getPointBuySpent(character.baseAbilities)} / 27 points remaining
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {ABILITIES.map((ab) => {
                const comp = computed.abilities[ab.key];
                const base = character.baseAbilities[ab.key];
                return (
                  <div
                    key={ab.key}
                    className="p-4 rounded-xl border flex flex-col items-center gap-2 text-center"
                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                  >
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                      {ab.label}
                    </div>
                    <div className="text-3xl font-extrabold">{formatSigned(comp.modifier)}</div>
                    <div className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10">
                      Total: {comp.total}
                    </div>

                    <div className="w-full pt-2 border-t space-y-1.5 text-xs" style={{ borderColor: 'var(--ddb-border)' }}>
                      <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">Base</label>
                      {character.abilityMethod === 'standard' ? (
                        <select
                          value={base}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              baseAbilities: { ...character.baseAbilities, [ab.key]: parseInt(e.target.value, 10) }
                            })
                          }
                          className="w-full py-1 px-2 rounded border text-center font-bold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          {STANDARD_ARRAY.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      ) : character.abilityMethod === 'pointBuy' ? (
                        <select
                          value={Math.min(15, Math.max(8, base))}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              baseAbilities: { ...character.baseAbilities, [ab.key]: parseInt(e.target.value, 10) }
                            })
                          }
                          className="w-full py-1 px-2 rounded border text-center font-bold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          {Object.entries(POINT_BUY_COSTS).map(([score, cost]) => (
                            <option key={score} value={score}>
                              {score} ({cost} pts)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="number"
                          min={3}
                          max={20}
                          value={base}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              baseAbilities: {
                                ...character.baseAbilities,
                                [ab.key]: parseInt(e.target.value, 10) || 10
                              }
                            })
                          }
                          className="w-full py-1 px-2 rounded border text-center font-bold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        />
                      )}

                      <div className="text-[11px] text-[var(--ddb-text-muted)] space-y-0.5 pt-1 text-left">
                        {comp.breakdown.slice(1).map((b, i) => (
                          <div key={i} className="flex justify-between">
                            <span className="truncate pr-1">{b.label}</span>
                            <span className="font-bold">{formatSigned(b.value)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 6: EQUIPMENT & DESCRIPTION */}
        {step === 'equipment' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              className="p-5 rounded-xl border space-y-4"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <h2 className="text-lg font-display font-bold flex items-center gap-2">
                <Shield className="w-5 h-5 text-[var(--ddb-red)]" /> Starting Equipment & Gear
              </h2>
              <div className="text-xs text-[var(--ddb-text-muted)]">
                Quickly add weapons, armor, shields, or magic items from your synced D&D Beyond / SRD catalog.
              </div>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search 1,900+ weapons, armor, magic items..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                />
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {catalog.items
                  .filter((it) => !search.trim() || it.name.toLowerCase().includes(search.toLowerCase()))
                  .slice(0, 35)
                  .map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border text-xs"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    >
                      <div>
                        <div className="font-bold">
                          {it.name} {it.isMagical && <span className="text-purple-500">✦</span>}
                        </div>
                        <div className="text-[11px] text-[var(--ddb-text-muted)]">
                          {it.category} • {it.weight} lb
                          {it.damageDice ? ` • ${it.damageDice} ${it.damageType || ''}` : ''}
                          {it.baseAc ? ` • AC ${it.baseAc}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          onChange({
                            ...character,
                            inventory: [
                              ...character.inventory,
                              {
                                id: uuidv4(),
                                compendiumId: it.id,
                                name: it.name,
                                category: it.category,
                                quantity: 1,
                                weight: it.weight,
                                cost: it.cost,
                                equipped: it.category === 'weapon' || it.category === 'armor' || it.category === 'shield',
                                requiresAttunement: it.requiresAttunement,
                                attuned: false,
                                containerId: 'equipment',
                                isMagical: it.isMagical,
                                rarity: it.rarity,
                                description: it.description,
                                damageDice: it.damageDice,
                                damageType: it.damageType,
                                versatileDice: it.versatileDice,
                                weaponRange: it.weaponRange,
                                properties: it.properties,
                                attackBonus: it.attackBonus,
                                damageBonus: it.damageBonus,
                                armorType: it.armorType,
                                baseAc: it.baseAc,
                                maxDexBonus: it.maxDexBonus,
                                stealthDisadvantage: it.stealthDisadvantage,
                                strRequirement: it.strRequirement,
                                proficient: true
                              }
                            ]
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[var(--ddb-red)] text-white font-bold uppercase cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  ))}
              </div>

              <div className="pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                <div className="text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-2">
                  Current Inventory ({character.inventory.length} items)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {character.inventory.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      {item.name}
                      <button
                        onClick={() =>
                          onChange({
                            ...character,
                            inventory: character.inventory.filter((x) => x.id !== item.id)
                          })
                        }
                        className="text-red-500 hover:text-red-700 ml-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="p-5 rounded-xl border space-y-3"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <h2 className="text-lg font-display font-bold">Character Details & Backstory</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {(
                  [
                    ['alignment', 'Alignment'],
                    ['faith', 'Faith / Deity'],
                    ['lifestyle', 'Lifestyle'],
                    ['age', 'Age'],
                    ['height', 'Height'],
                    ['weight', 'Weight'],
                    ['eyes', 'Eyes'],
                    ['hair', 'Hair']
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{label}</label>
                    <input
                      value={character.description[field]}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          description: { ...character.description, [field]: e.target.value }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                  </div>
                ))}
              </div>

              {(
                [
                  ['personalityTraits', 'Personality Traits'],
                  ['ideals', 'Ideals'],
                  ['bonds', 'Bonds'],
                  ['flaws', 'Flaws'],
                  ['backstory', 'Backstory']
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{label}</label>
                  <textarea
                    rows={field === 'backstory' ? 3 : 2}
                    value={character.description[field]}
                    onChange={(e) =>
                      onChange({
                        ...character,
                        description: { ...character.description, [field]: e.target.value }
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent text-xs"
                    style={{ borderColor: 'var(--ddb-border)' }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sticky Mobile-Friendly Bottom Prev / Next Bar */}
        <div
          className="sticky bottom-0 z-30 mt-8 -mx-4 px-4 py-3 pb-safe border-t flex items-center justify-between gap-2 shadow-lg sm:static sm:mx-0 sm:px-0 sm:pt-4 sm:pb-0 sm:shadow-none sm:bg-transparent"
          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        >
          <button
            disabled={stepIdx === 0}
            onClick={() => setStep(STEPS[stepIdx - 1].id)}
            className="flex items-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-lg border text-xs font-bold uppercase disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>

          {stepIdx < STEPS.length - 1 ? (
            <button
              onClick={() => setStep(STEPS[stepIdx + 1].id)}
              className="flex items-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase cursor-pointer"
            >
              Next: {STEPS[stepIdx + 1].label} <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onViewSheet}
              className="flex items-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase cursor-pointer"
            >
              <Check className="w-4 h-4" /> Open Sheet
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
