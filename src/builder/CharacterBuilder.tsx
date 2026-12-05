import React, { useMemo, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  ABILITIES,
  SKILLS,
  type AbilityKey,
  type CharacterSheetData,
  type ClassChoiceEntry
} from '../types/character';
import type { CompendiumCatalog, CompendiumClass } from '../types/compendium';
import {
  computeCharacter,
  formatSigned,
  getPointBuySpent,
  POINT_BUY_COSTS
} from '../engine/characterCalculator';
import { getAutoResourcesForCharacter, mergeAutoResources } from '../engine/classFeatureRules';
import { syncSubclassAlwaysPreparedSpells } from '../engine/subclassSpells';
import { getBuilderChoicesForClass } from '../engine/builderChoices';
import {
  assignStandardArrayScore,
  checkCanAddClass,
  getAllowedAsiBonusValues,
  getAllowedBackgroundBonusValues,
  getAllowedPointBuyScores,
  getBackgroundBonusTotal,
  getMaxLevelForClass,
  validateCharacterPhbRules
} from '../engine/rulesValidator';
import { getRandomFantasyName, PortraitUploader } from '../components/PortraitUploader';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Dices,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2
} from 'lucide-react';

interface CharacterBuilderProps {
  character: CharacterSheetData;
  catalog: CompendiumCatalog;
  onChange: (updated: CharacterSheetData) => void;
  onViewSheet: () => void;
  onOpenCobaltSync: () => void;
}

type BuilderTab = 'settings' | 'class' | 'background' | 'species' | 'abilities' | 'equipment' | 'whatsNext';

const BUILDER_TABS: { id: BuilderTab; label: string; isSettings?: boolean }[] = [
  { id: 'settings', label: 'SETTINGS', isSettings: true },
  { id: 'class', label: '1. CLASS' },
  { id: 'background', label: '2. BACKGROUND' },
  { id: 'species', label: '3. SPECIES' },
  { id: 'abilities', label: '4. ABILITIES' },
  { id: 'equipment', label: '5. EQUIPMENT' },
  { id: 'whatsNext', label: "WHAT'S NEXT ▸" }
];

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

const CLASS_COLORS: Record<string, string> = {
  barbarian: '#b45309',
  bard: '#9333ea',
  cleric: '#475569',
  druid: '#4d7c0f',
  fighter: '#7c2d12',
  monk: '#0284c7',
  paladin: '#ca8a04',
  ranger: '#15803d',
  rogue: '#334155',
  sorcerer: '#be123c',
  warlock: '#6d28d9',
  wizard: '#1d4ed8',
  artificer: '#b45309',
  'blood hunter': '#991b1b'
};

function getClassColor(name: string): string {
  return CLASS_COLORS[name.toLowerCase()] || '#475569';
}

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
  const [tab, setTab] = useState<BuilderTab>('class');
  const [classSearch, setClassSearch] = useState('');
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [speciesSourceFilter, setSpeciesSourceFilter] = useState('all');
  const [showLegacySpecies, setShowLegacySpecies] = useState(true);
  const [itemSearch, setItemSearch] = useState('');
  const [showAddClassBrowser, setShowAddClassBrowser] = useState(character.classes.length === 0);

  // Collapsible groups
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    class2024: true,
    classLegacy: true,
    species2024: true,
    speciesLegacy: true,
    bgDetails: false,
    bgPhysical: false,
    bgPersonal: false,
    bgNotes: false,
    eqStarting: true,
    eqInventory: false,
    eqOther: false,
    eqAddItems: false,
    eqCurrency: false
  });
  const [startingEqMode, setStartingEqMode] = useState<'none' | 'equipment' | 'gold'>('none');

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const computed = useMemo(() => computeCharacter(character), [character]);
  const phbIssues = useMemo(() => validateCharacterPhbRules(character, catalog), [character, catalog]);
  const strictRules = character.preferences.usePrerequisites !== false;
  const tabIdx = BUILDER_TABS.findIndex((t) => t.id === tab);

  const goPrev = () => {
    if (tabIdx > 0) setTab(BUILDER_TABS[tabIdx - 1].id);
  };
  const goNext = () => {
    if (tabIdx < BUILDER_TABS.length - 1) setTab(BUILDER_TABS[tabIdx + 1].id);
  };

  const addClassToCharacter = (cls: CompendiumClass) => {
    const check = checkCanAddClass(character, cls.name);
    if (!check.allowed) return;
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
    updated.resources = mergeAutoResources(updated.resources, getAutoResourcesForCharacter(updated, nextComp));
    updated.spells = syncSubclassAlwaysPreparedSpells(updated, catalog);
    onChange(updated);
    setShowAddClassBrowser(false);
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
    // Phase 3 & 4: Auto-sync class limited-use resources & Always-Prepared subclass spells
    updated.resources = mergeAutoResources(updated.resources, getAutoResourcesForCharacter(updated, nextComp));
    updated.spells = syncSubclassAlwaysPreparedSpells(updated, catalog);
    // Auto-grant Protector (Heavy Armor + Martial Weapons) & Warden (Medium Armor + Martial Weapons) proficiencies
    const hasProtector = updated.classes.some(
      (c) =>
        typeof c.featureChoices?.['divine-order'] === 'string' &&
        c.featureChoices['divine-order'].toLowerCase().includes('protector')
    );
    const hasWarden = updated.classes.some(
      (c) =>
        typeof c.featureChoices?.['primal-order'] === 'string' &&
        c.featureChoices['primal-order'].toLowerCase().includes('warden')
    );
    if (hasProtector) {
      updated.armorProficiencies = Array.from(new Set([...updated.armorProficiencies, 'Heavy Armor']));
      updated.weaponProficiencies = Array.from(new Set([...updated.weaponProficiencies, 'Martial Weapons']));
    }
    if (hasWarden) {
      updated.armorProficiencies = Array.from(new Set([...updated.armorProficiencies, 'Medium Armor']));
      updated.weaponProficiencies = Array.from(new Set([...updated.weaponProficiencies, 'Martial Weapons']));
    }
    onChange(updated);
  };

  const removeClassEntry = (entryId: string) => {
    const removed = character.classes.find((c) => c.id === entryId);
    const remaining = character.classes.filter((c) => c.id !== entryId);
    if (remaining.length > 0 && !remaining.some((c) => c.isStartingClass)) {
      remaining[0] = { ...remaining[0], isStartingClass: true };
    }

    // Recompute class proficiencies cleanly from remaining classes + background tools
    const remArmor = new Set<string>();
    const remWeapons = new Set<string>();
    const remTools = new Set<string>(character.backgroundTools || []);
    for (const c of remaining) {
      const def =
        catalog.classes.find((x) => x.id === c.classId) ||
        catalog.classes.find((x) => x.name.toLowerCase() === c.className.toLowerCase());
      if (def) {
        def.armorProficiencies.forEach((p) => remArmor.add(p));
        def.weaponProficiencies.forEach((p) => remWeapons.add(p));
        def.toolProficiencies.forEach((p) => remTools.add(p));
      }
    }

    // Remove class-sourced resources (e.g. Second Wind when removing Fighter)
    const removedNameLower = (removed?.className || '').toLowerCase();
    const cleanedResources = character.resources.filter(
      (r) => !removedNameLower || (r.source || '').toLowerCase() !== removedNameLower
    );

    // If removing the default starter Fighter leaves 0 classes, clear untouched default Fighter starter gear
    const DEFAULT_FIGHTER_STARTER = new Set(['Chain Mail', 'Longsword', 'Shield']);
    const cleanedInventory =
      remaining.length === 0 && removedNameLower === 'fighter'
        ? character.inventory.filter((it) => it.compendiumId || !DEFAULT_FIGHTER_STARTER.has(it.name))
        : character.inventory;

    const updated: CharacterSheetData = {
      ...character,
      classes: remaining,
      armorProficiencies: Array.from(remArmor),
      weaponProficiencies: Array.from(remWeapons),
      toolProficiencies: Array.from(remTools),
      resources: cleanedResources,
      inventory: cleanedInventory
    };
    const nextComp = computeCharacter(updated);
    if (remaining.length > 0) {
      updated.hpCurrent = nextComp.maxHp.total;
    }
    updated.resources = mergeAutoResources(updated.resources, getAutoResourcesForCharacter(updated, nextComp));
    updated.spells = syncSubclassAlwaysPreparedSpells(updated, catalog);
    onChange(updated);
    if (remaining.length === 0) setShowAddClassBrowser(true);
  };

  const roll4d6DropLowest = () => {
    const rolled = {} as Record<AbilityKey, number>;
    for (const ab of ABILITIES) {
      const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1).sort((a, b) => a - b);
      rolled[ab.key] = rolls[1] + rolls[2] + rolls[3];
    }
    onChange({ ...character, abilityMethod: 'manual', baseAbilities: rolled });
  };

  const applyStartingEquipment = () => {
    setStartingEqMode('equipment');
    const primary = character.classes[0];
    const clsDef = primary
      ? catalog.classes.find((c) => c.id === primary.classId || c.name.toLowerCase() === primary.className.toLowerCase())
      : null;
    const itemNames = clsDef?.startingEquipmentOptions?.[0]?.items || ['Longsword', 'Chain Mail', 'Shield', "Explorer's Pack"];
    const toAdd = itemNames
      .map((name) => catalog.items.find((it) => it.name.toLowerCase() === name.toLowerCase()))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .map((it) => ({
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
      }));
    if (toAdd.length > 0) {
      const DEFAULT_FIGHTER_STARTER = new Set(['Chain Mail', 'Longsword', 'Shield']);
      const keptExisting = character.inventory.filter(
        (it) => it.compendiumId || !DEFAULT_FIGHTER_STARTER.has(it.name)
      );
      const existingIds = new Set(keptExisting.map((it) => it.compendiumId).filter(Boolean));
      const dedupedNew = toAdd.filter((it) => !it.compendiumId || !existingIds.has(it.compendiumId));
      onChange({ ...character, inventory: [...keptExisting, ...dedupedNew] });
      setOpenGroups((prev) => ({ ...prev, eqInventory: true }));
    }
  };

  const selectSpecies = (sp: CompendiumCatalog['species'][number]) => {
    // Replace old species languages with new species languages (keep background/manual languages)
    const oldSpeciesLangs = new Set((character.speciesLanguages || []).map((l) => l.toLowerCase()));
    const bgLangs = new Set((character.backgroundLanguages || []).map((l) => l.toLowerCase()));
    const keptLangs = (character.languages || []).filter(
      (l) => !oldSpeciesLangs.has(l.toLowerCase()) || bgLangs.has(l.toLowerCase())
    );
    const nextLanguages = Array.from(new Set([...keptLangs, ...(sp.languages || [])]));
    const updated: CharacterSheetData = {
      ...character,
      speciesId: sp.id,
      speciesName: sp.name,
      speciesEdition: sp.edition,
      speciesSize: sp.size,
      speciesSpeed: sp.speed,
      speciesDarkvision: sp.darkvision,
      speciesAbilityBonuses: sp.abilityBonuses || {},
      speciesLanguages: sp.languages,
      languages: nextLanguages,
      speciesTraits: sp.traits.map((t, i) => ({
        id: `sp-trait-${i}-${t.name}`,
        name: t.name,
        sourceType: 'species',
        sourceName: sp.name,
        snippet: t.snippet,
        description: t.description
      }))
    };
    const nextComp = computeCharacter(updated);
    if (updated.hpCurrent > nextComp.maxHp.total || updated.hpCurrent === computed.maxHp.total) {
      updated.hpCurrent = nextComp.maxHp.total;
    }
    onChange(updated);
  };

  const applyStartingGold = () => {
    setStartingEqMode('gold');
    onChange({
      ...character,
      currency: { ...character.currency, gp: (character.currency.gp || 0) + 125 }
    });
    setOpenGroups((prev) => ({ ...prev, eqCurrency: true }));
  };

  // Filtered classes & species
  const classes2024 = useMemo(
    () =>
      catalog.classes
        .filter((c) => c.edition === '2024' && (!classSearch.trim() || c.name.toLowerCase().includes(classSearch.toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [catalog.classes, classSearch]
  );
  const classesLegacy = useMemo(
    () =>
      catalog.classes
        .filter((c) => c.edition !== '2024' && (!classSearch.trim() || c.name.toLowerCase().includes(classSearch.toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [catalog.classes, classSearch]
  );

  const speciesSources = useMemo(
    () => Array.from(new Set(catalog.species.map((s) => s.source))).sort(),
    [catalog.species]
  );
  const species2024 = useMemo(
    () =>
      catalog.species
        .filter(
          (s) =>
            s.edition === '2024' &&
            (speciesSourceFilter === 'all' || s.source === speciesSourceFilter) &&
            (!speciesSearch.trim() || s.name.toLowerCase().includes(speciesSearch.toLowerCase()))
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [catalog.species, speciesSearch, speciesSourceFilter]
  );
  const speciesLegacy = useMemo(
    () =>
      catalog.species
        .filter(
          (s) =>
            s.edition !== '2024' &&
            (speciesSourceFilter === 'all' || s.source === speciesSourceFilter) &&
            (!speciesSearch.trim() || s.name.toLowerCase().includes(speciesSearch.toLowerCase()))
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [catalog.species, speciesSearch, speciesSourceFilter]
  );

  const totalGpValue = useMemo(() => {
    const c = character.currency;
    return +(c.pp * 10 + c.gp + c.ep * 0.5 + c.sp * 0.1 + c.cp * 0.01).toFixed(2);
  }, [character.currency]);

  const selectedBgObj = useMemo(
    () => catalog.backgrounds.find((b) => b.name === character.backgroundName),
    [catalog.backgrounds, character.backgroundName]
  );

  return (
    <div className="min-h-[calc(100vh-56px)] flex flex-col bg-[#f4f1ea] dark:bg-[#0f1419]">
      {/* EXACT D&D BEYOND DARK SUB-HEADER */}
      <div className="sticky top-14 z-30 bg-[#12181c] text-white border-b border-white/10 shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Left Identity */}
          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-slate-800 border border-slate-600 overflow-hidden flex items-center justify-center shrink-0">
              {character.avatarUrl ? (
                <img src={character.avatarUrl} alt={character.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-bold text-slate-300">{character.name?.[0]?.toUpperCase() || '?'}</span>
              )}
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-display font-bold text-sm tracking-wide">Character Builder</div>
              <div className="text-[11px] text-slate-400 truncate max-w-[160px]">{character.name}</div>
            </div>
          </div>

          {/* Center Exact 5-Step Tabs (+ Settings & What's Next) */}
          <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar snap-x flex-1 md:flex-initial justify-start md:justify-center">
            {BUILDER_TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`snap-start px-2.5 sm:px-3 py-2 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border-b-2 transition cursor-pointer flex items-center gap-1 shrink-0 ${
                    active
                      ? 'border-sky-400 text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {t.isSettings && <Settings className="w-3.5 h-3.5" />}
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Right View Sheet Icon Button */}
          <button
            onClick={onViewSheet}
            title="View Character Sheet"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-600 hover:border-sky-400 text-slate-200 hover:text-white text-[11px] font-bold uppercase cursor-pointer shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Sheet</span>
          </button>
        </div>
      </div>

      {/* CENTERED D&D BEYOND BUILDER COLUMN WITH FLANKING BLUE CHEVRONS */}
      <div className="flex-1 w-full max-w-[780px] mx-auto px-3 sm:px-6 py-6 pb-24 sm:pb-12 relative">
        {/* Desktop Flanking Blue Step Chevrons */}
        {tabIdx > 0 && (
          <button
            onClick={goPrev}
            title={`Previous: ${BUILDER_TABS[tabIdx - 1].label}`}
            className="hidden lg:flex fixed left-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded bg-sky-400/90 hover:bg-sky-500 text-white items-center justify-center shadow-md cursor-pointer transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {tabIdx < BUILDER_TABS.length - 1 && (
          <button
            onClick={goNext}
            title={`Next: ${BUILDER_TABS[tabIdx + 1].label}`}
            className="hidden lg:flex fixed right-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded bg-sky-400/90 hover:bg-sky-500 text-white items-center justify-center shadow-md cursor-pointer transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* PERSISTENT PORTRAIT UPLOAD + CHARACTER NAME BAR (Matches all 5 screenshots) */}
        <div
          className="flex items-center gap-4 pb-5 mb-6 border-b"
          style={{ borderColor: 'var(--ddb-border)' }}
        >
          <PortraitUploader
            avatarUrl={character.avatarUrl}
            name={character.name}
            variant="builder"
            onChange={(dataUrl) => onChange({ ...character, avatarUrl: dataUrl })}
          />
          <div className="flex-1 min-w-0 space-y-1">
            <label className="block text-xs font-bold text-[var(--ddb-text)]">Character Name</label>
            <input
              type="text"
              value={character.name}
              onChange={(e) => onChange({ ...character, name: e.target.value })}
              className="w-full max-w-sm px-3 py-1.5 rounded border text-sm font-medium focus:outline-none focus:border-sky-500"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              placeholder="Enter character name..."
            />
            <div>
              <button
                type="button"
                onClick={() => onChange({ ...character, name: getRandomFantasyName(character.name) })}
                className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                SHOW SUGGESTIONS
              </button>
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end text-xs text-[var(--ddb-text-muted)] shrink-0">
            <span className="font-bold text-[var(--ddb-text)]">Level {computed.totalLevel}</span>
            <span>AC {computed.ac.total} • HP {computed.maxHp.total}</span>
          </div>
        </div>

        {/* ============================================================ */}
        {/* SETTINGS TAB */}
        {/* ============================================================ */}
        {tab === 'settings' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Character Preferences</h1>
                <p className="text-xs text-[var(--ddb-text-muted)]">
                  Configure sourcebooks, ruleset edition (5.5e 2024 + 2014 Legacy), advancement, and encumbrance.
                </p>
              </div>
              <button
                onClick={onOpenCobaltSync}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-bold hover:border-sky-500 cursor-pointer"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <Sparkles className="w-4 h-4 text-[var(--ddb-gold)]" />
                {catalog.cobaltConnected
                  ? `Cobalt Active (${catalog.counts.classes} Classes • ${catalog.counts.species} Species • ${catalog.counts.items} Items)`
                  : 'Sync Cobalt Compendium'}
              </button>
            </div>

            <div
              className="p-5 rounded-xl border space-y-4"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">Sources</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {(
                  [
                    ['core2024', '2024 Core Rules (5.5e)'],
                    ['legacy2014', '2014 Legacy Content'],
                    ['expanded', 'Expanded Sourcebooks'],
                    ['homebrew', 'Homebrew Content']
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between p-2.5 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--ddb-border)' }}>
                    <span className="text-xs font-semibold">{label}</span>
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
                  </label>
                ))}
                <label className="flex items-center justify-between p-2.5 rounded-lg border cursor-pointer sm:col-span-2" style={{ borderColor: 'var(--ddb-border)' }}>
                  <div>
                    <div className="text-xs font-bold">Enforce PHB Rules &amp; Prerequisites</div>
                    <div className="text-[11px] text-[var(--ddb-text-muted)]">
                      Enforces +2/+1 background cap, Standard Array uniqueness, 27-Point Buy, ASI +2 / 20 cap, skill caps, and multiclass prerequisites.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={strictRules}
                    onChange={(e) =>
                      onChange({
                        ...character,
                        preferences: { ...character.preferences, usePrerequisites: e.target.checked }
                      })
                    }
                    className="accent-[var(--ddb-red)] w-4 h-4 shrink-0 ml-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">Advancement Type</label>
                  <select
                    value={character.preferences.advancementType}
                    onChange={(e) =>
                      onChange({ ...character, preferences: { ...character.preferences, advancementType: e.target.value as 'milestone' | 'xp' } })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <option value="milestone">Milestone</option>
                    <option value="xp">XP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">Hit Point Type</label>
                  <select
                    value={character.preferences.hpType}
                    onChange={(e) =>
                      onChange({ ...character, preferences: { ...character.preferences, hpType: e.target.value as 'fixed' | 'manual' } })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <option value="fixed">Fixed</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">Encumbrance Type</label>
                  <select
                    value={character.preferences.encumbranceType}
                    onChange={(e) =>
                      onChange({ ...character, preferences: { ...character.preferences, encumbranceType: e.target.value as 'none' | 'standard' | 'variant' } })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <option value="none">No Encumbrance</option>
                    <option value="standard">Use Encumbrance</option>
                    <option value="variant">Variant Encumbrance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">Character Privacy</label>
                  <select
                    value={character.preferences.privacy}
                    onChange={(e) =>
                      onChange({ ...character, preferences: { ...character.preferences, privacy: e.target.value as 'public' | 'unlisted' | 'private' } })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Campaign / Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 1. CLASS (Matches Screenshot 1) */}
        {/* ============================================================ */}
        {tab === 'class' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl font-display font-bold">Choose a Class</h1>
              {character.classes.length > 0 && (
                <button
                  onClick={() => setShowAddClassBrowser((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold uppercase cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {showAddClassBrowser ? 'Hide Class List' : 'Add Another Class'}
                </button>
              )}
            </div>

            {/* Active Selected Classes */}
            {character.classes.map((entry) => {
              const def =
                catalog.classes.find((c) => c.id === entry.classId || (c.name.toLowerCase() === entry.className.toLowerCase() && c.edition === entry.edition)) ||
                catalog.classes.find((c) => c.name.toLowerCase() === entry.className.toLowerCase());
              const asiLevels = getAsiLevelsForClass(entry.className).filter((l) => l <= entry.level);

              return (
                <div
                  key={entry.id}
                  className="rounded-xl border p-4 space-y-4 shadow-sm"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-md text-white flex items-center justify-center font-display font-bold text-lg shadow-sm"
                        style={{ backgroundColor: getClassColor(entry.className) }}
                      >
                        {entry.className[0]}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold uppercase text-sm tracking-wide">{entry.className}</span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400">
                            {entry.edition === '2024' ? '5.5e' : '2014'} • d{entry.hitDie}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ddb-text-muted)]">
                          {entry.subclassName || def?.source || "Player's Handbook"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={entry.level}
                        onChange={(e) => updateClassEntry(entry.id, { level: parseInt(e.target.value, 10) })}
                        className="px-2.5 py-1.5 rounded border text-xs font-bold"
                        style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                      >
                        {Array.from({ length: getMaxLevelForClass(character, entry.id) }, (_, i) => i + 1).map((lvl) => (
                          <option key={lvl} value={lvl}>Level {lvl}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => removeClassEntry(entry.id)}
                        className="p-1.5 rounded text-red-500 hover:bg-red-500/10 cursor-pointer"
                        title="Remove class"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Subclass */}
                  {entry.level >= (def?.subclassLevel || 3) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                          {def?.subclassTitle || 'Subclass'}
                        </label>
                        <select
                          value={entry.subclassName || ''}
                          onChange={(e) => updateClassEntry(entry.id, { subclassName: e.target.value || undefined })}
                          className="w-full px-2.5 py-1.5 rounded border text-xs font-semibold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          <option value="">-- Choose Subclass --</option>
                          {(def?.subclasses || []).map((sc) => (
                            <option key={sc.id} value={sc.name}>{sc.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Class Skills */}
                  <div>
                    <div className="text-[11px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1.5">
                      Proficiencies ({entry.chosenSkills.length} / {def?.skillCount || 2})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(def?.skillChoices || SKILLS.map((s) => s.key)).map((sk) => {
                        const skDef = SKILLS.find((s) => s.key === sk);
                        const selected = entry.chosenSkills.includes(sk);
                        const fromBg = character.backgroundSkills.includes(sk);
                        const atLimit = strictRules && !selected && entry.chosenSkills.length >= (def?.skillCount || 2);
                        return (
                          <button
                            key={sk}
                            disabled={atLimit}
                            onClick={() => {
                              if (atLimit) return;
                              const next = selected
                                ? entry.chosenSkills.filter((x) => x !== sk)
                                : [...entry.chosenSkills, sk];
                              updateClassEntry(entry.id, { chosenSkills: next });
                            }}
                            className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              selected ? 'bg-sky-600 text-white border-sky-600' : 'border-[var(--ddb-border)]'
                            }`}
                          >
                            {skDef?.label || sk}{fromBg ? ' (BG)' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Phase 5: Data-Driven Class Feature Choices (Fighting Style, Land Terrain, Invocations, Metamagic) */}
                  {(() => {
                    const choices = getBuilderChoicesForClass(entry);
                    if (choices.length === 0) return null;
                    return (
                      <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                        <div className="text-[11px] font-bold uppercase text-sky-600 dark:text-sky-400">
                          Class Feature Options
                        </div>
                        <div className="space-y-2">
                          {choices.map((ch) => {
                            const rawVal = entry.featureChoices?.[ch.id];
                            if (ch.maxSelections === 1) {
                              const selected = typeof rawVal === 'string' ? rawVal : '';
                              return (
                                <div
                                  key={ch.id}
                                  className={`p-2.5 rounded-lg border-l-4 space-y-1.5 ${
                                    selected ? 'border-l-emerald-500' : 'border-l-sky-500'
                                  }`}
                                  style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                                >
                                  <div className="flex items-center justify-between text-xs font-bold">
                                    <span>{ch.label}</span>
                                    {!selected && (
                                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-500">
                                        Choose an Option
                                      </span>
                                    )}
                                  </div>
                                  <select
                                    value={selected}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const nextPatch: Partial<ClassChoiceEntry> = {
                                        featureChoices: { ...(entry.featureChoices || {}), [ch.id]: val }
                                      };
                                      if (ch.id === 'fighting-style') nextPatch.fightingStyle = val;
                                      updateClassEntry(entry.id, nextPatch);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded border text-xs font-semibold"
                                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                                  >
                                    <option value="">— Choose an Option —</option>
                                    {ch.options.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                  {ch.hint && <div className="text-[10px] text-[var(--ddb-text-muted)]">{ch.hint}</div>}
                                </div>
                              );
                            }

                            const selectedList = Array.isArray(rawVal) ? rawVal : [];
                            return (
                              <div
                                key={ch.id}
                                className={`p-2.5 rounded-lg border-l-4 space-y-2 ${
                                  selectedList.length >= ch.maxSelections ? 'border-l-emerald-500' : 'border-l-sky-500'
                                }`}
                                style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                              >
                                <div className="flex items-center justify-between text-xs font-bold">
                                  <span>{ch.label}</span>
                                  <span className="text-[10px] text-sky-500">
                                    {selectedList.length} / {ch.maxSelections} selected
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {ch.options.map((opt) => {
                                    const active = selectedList.includes(opt);
                                    const atMax = !active && selectedList.length >= ch.maxSelections;
                                    return (
                                      <button
                                        key={opt}
                                        disabled={atMax}
                                        onClick={() => {
                                          const next = active
                                            ? selectedList.filter((x) => x !== opt)
                                            : [...selectedList, opt];
                                          updateClassEntry(entry.id, {
                                            featureChoices: { ...(entry.featureChoices || {}), [ch.id]: next }
                                          });
                                        }}
                                        className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                                          active
                                            ? 'bg-sky-600 border-sky-500 text-white'
                                            : 'border-[var(--ddb-border)] hover:border-sky-400'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* ASI / Feats */}
                  {asiLevels.length > 0 && (
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="text-[11px] font-bold uppercase text-sky-600 dark:text-sky-400">
                        Ability Score Improvements & Feats
                      </div>
                      <div className="space-y-2">
                        {asiLevels.map((lvl) => {
                          const choice = entry.asiChoices?.[lvl] || { type: 'asi', abilityBonuses: {} };
                          return (
                            <div
                              key={lvl}
                              className="p-2.5 rounded-lg border space-y-2"
                              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold">Level {lvl}</span>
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
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer ${
                                        choice.type === t ? 'bg-sky-600 text-white' : 'bg-black/10'
                                      }`}
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              {choice.type === 'asi' ? (
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold text-[var(--ddb-text-muted)]">
                                    PHB ASI Budget: {ABILITIES.reduce((s, ab) => s + (choice.abilityBonuses?.[ab.key] || 0), 0)} / 2 pts (Max Score 20)
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                                    {ABILITIES.map((ab) => {
                                      const currentVal = choice.abilityBonuses?.[ab.key] || 0;
                                      const totalWithoutThisAsi = computed.abilities[ab.key].total - currentVal;
                                      const allowedVals = getAllowedAsiBonusValues(
                                        choice.abilityBonuses,
                                        ab.key,
                                        totalWithoutThisAsi,
                                        strictRules
                                      );
                                      return (
                                        <div key={ab.key} className="text-center">
                                          <div className="text-[10px] font-bold text-[var(--ddb-text-muted)]">{ab.short}</div>
                                          <select
                                            value={currentVal}
                                            onChange={(e) =>
                                              updateClassEntry(entry.id, {
                                                asiChoices: {
                                                  ...entry.asiChoices,
                                                  [lvl]: {
                                                    ...choice,
                                                    abilityBonuses: { ...choice.abilityBonuses, [ab.key]: parseInt(e.target.value, 10) }
                                                  }
                                                }
                                              })
                                            }
                                            className="w-full text-center text-xs font-bold rounded border py-0.5"
                                            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                                          >
                                            {[0, 1, 2].map((v) => (
                                              <option key={v} value={v} disabled={!allowedVals.includes(v)}>
                                                {v === 0 ? '0' : `+${v}`}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      );
                                    })}
                                  </div>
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
                                  <option value="">-- Choose Feat ({catalog.feats.length} available) --</option>
                                  {catalog.feats.map((f) => (
                                    <option key={f.id} value={f.name}>{f.name} ({f.edition})</option>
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

            {/* D&D Beyond Vertical Row Class Selector */}
            {(showAddClassBrowser || character.classes.length === 0) && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
                  <input
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-9 pr-3 py-2 rounded border text-sm"
                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                  />
                </div>
                <div className="flex justify-end gap-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ddb-text-muted)]">
                  <button
                    onClick={() => setOpenGroups((p) => ({ ...p, class2024: false, classLegacy: false }))}
                    className="hover:text-[var(--ddb-text)] cursor-pointer"
                  >
                    COLLAPSE ALL
                  </button>
                  <button
                    onClick={() => setOpenGroups((p) => ({ ...p, class2024: true, classLegacy: true }))}
                    className="hover:text-[var(--ddb-text)] cursor-pointer"
                  >
                    EXPAND ALL
                  </button>
                </div>

                {/* 5.5e Core Rules Group */}
                <div className="space-y-2">
                  <button
                    onClick={() => toggleGroup('class2024')}
                    className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                  >
                    <div>
                      <div className="font-bold text-base">5.5e Core Rules</div>
                      <div className="text-xs text-[var(--ddb-text-muted)]">
                        Character options from the 5.5e Player&apos;s Handbook, Dungeon Master&apos;s Guide, and D&amp;D Beyond Basic Rules.
                      </div>
                    </div>
                    {openGroups.class2024 ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                  </button>
                  {openGroups.class2024 && (
                    <div className="space-y-2">
                      {classes2024.map((cls) => {
                        const prereq = checkCanAddClass(character, cls.name);
                        return (
                          <button
                            key={cls.id}
                            disabled={!prereq.allowed}
                            onClick={() => addClassToCharacter(cls)}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border hover:border-sky-500 transition text-left cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {cls.iconUrl ? (
                                <img src={cls.iconUrl} alt={cls.name} className="w-9 h-9 rounded object-cover shrink-0" />
                              ) : (
                                <div
                                  className="w-9 h-9 rounded text-white flex items-center justify-center font-display font-bold text-base shrink-0"
                                  style={{ backgroundColor: getClassColor(cls.name) }}
                                >
                                  {cls.name[0]}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-extrabold uppercase text-xs sm:text-sm tracking-wide truncate">
                                  {cls.name}
                                </div>
                                <div className="text-[11px] text-[var(--ddb-text-muted)]">
                                  {prereq.allowed ? `Player's Handbook (2024) • d${cls.hitDie}` : prereq.reason}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-5 h-5 text-sky-500 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2014 Legacy / Expanded Group */}
                {classesLegacy.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <button
                      onClick={() => toggleGroup('classLegacy')}
                      className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                    >
                      <div>
                        <div className="font-bold text-base">2014 Legacy &amp; Expanded Rules</div>
                        <div className="text-xs text-[var(--ddb-text-muted)]">
                          Classic 5e classes, Artificer, Blood Hunter, and synced D&amp;D Beyond sourcebooks.
                        </div>
                      </div>
                      {openGroups.classLegacy ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                    </button>
                    {openGroups.classLegacy && (
                      <div className="space-y-2">
                        {classesLegacy.map((cls) => {
                          const prereq = checkCanAddClass(character, cls.name);
                          return (
                            <button
                              key={cls.id}
                              disabled={!prereq.allowed}
                              onClick={() => addClassToCharacter(cls)}
                              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border hover:border-sky-500 transition text-left cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {cls.iconUrl ? (
                                  <img src={cls.iconUrl} alt={cls.name} className="w-9 h-9 rounded object-cover shrink-0" />
                                ) : (
                                  <div
                                    className="w-9 h-9 rounded text-white flex items-center justify-center font-display font-bold text-base shrink-0"
                                    style={{ backgroundColor: getClassColor(cls.name) }}
                                  >
                                    {cls.name[0]}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-extrabold uppercase text-xs sm:text-sm tracking-wide truncate">
                                    {cls.name}
                                  </div>
                                  <div className="text-[11px] text-[var(--ddb-text-muted)]">
                                    {prereq.allowed ? `${cls.source} • d${cls.hitDie}` : prereq.reason}
                                  </div>
                                </div>
                              </div>
                              <ChevronRight className="w-5 h-5 text-sky-500 shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. BACKGROUND (Matches Screenshot 2) */}
        {/* ============================================================ */}
        {tab === 'background' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-display font-bold">Choose Origin: Background</h1>
              <p className="text-xs text-[var(--ddb-text-muted)] mt-1">
                Choose from {catalog.backgrounds.length} synced backgrounds or sync more via Cobalt in Settings.
              </p>
            </div>

            <div className="space-y-3">
              <select
                value={character.backgroundName || ''}
                onChange={(e) => {
                  const bg = catalog.backgrounds.find((b) => b.name === e.target.value);
                  if (!bg) return;
                  onChange({
                    ...character,
                    backgroundId: bg.id,
                    backgroundName: bg.name,
                    backgroundEdition: bg.edition,
                    backgroundAbilityBonuses: {},
                    backgroundSkills: bg.skills,
                    backgroundTools: bg.tools,
                    backgroundOriginFeatName: bg.originFeatName,
                    backgroundFeature: bg.featureName
                      ? { name: bg.featureName, description: bg.featureDescription || '' }
                      : undefined,
                    toolProficiencies: Array.from(new Set([...character.toolProficiencies, ...bg.tools]))
                  });
                }}
                className="w-full max-w-md px-3 py-2 rounded border text-sm font-medium"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <option value="">-- Choose an Option --</option>
                {catalog.backgrounds
                  .slice()
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((bg) => (
                    <option key={bg.id} value={bg.name}>
                      {bg.name} ({bg.edition === '2024' ? '5.5e' : 'Legacy'})
                    </option>
                  ))}
              </select>

              {selectedBgObj && (
                <div
                  className="p-4 rounded-lg border space-y-3 text-xs"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <div className="font-bold text-sm">{selectedBgObj.name}</div>
                  <p className="text-[var(--ddb-text-muted)] leading-relaxed">{selectedBgObj.description}</p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {selectedBgObj.skills.length > 0 && (
                      <span><strong>Skills:</strong> {selectedBgObj.skills.join(', ')}</span>
                    )}
                    {selectedBgObj.originFeatName && (
                      <span><strong>Origin Feat:</strong> {selectedBgObj.originFeatName}</span>
                    )}
                  </div>
                  <div className="pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="text-[11px] font-bold uppercase text-sky-600 dark:text-sky-400">
                        Background Ability Score Bonuses (+2/+1 or +1/+1/+1)
                        {selectedBgObj.abilityOptions && selectedBgObj.abilityOptions.length > 0 && (
                          <span className="ml-1.5 text-[var(--ddb-text-muted)] font-semibold">
                            — Eligible: {selectedBgObj.abilityOptions.map((a) => a.toUpperCase()).join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            getBackgroundBonusTotal(character.backgroundAbilityBonuses) === 3
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : getBackgroundBonusTotal(character.backgroundAbilityBonuses) > 3
                                ? 'bg-red-500/15 text-red-500'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {getBackgroundBonusTotal(character.backgroundAbilityBonuses)} / 3 pts
                        </span>
                        <button
                          type="button"
                          onClick={() => onChange({ ...character, backgroundAbilityBonuses: {} })}
                          className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] hover:text-[var(--ddb-red)] cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {ABILITIES.map((ab) => {
                        const currentVal = character.backgroundAbilityBonuses?.[ab.key] || 0;
                        const totalWithoutBg = computed.abilities[ab.key].total - currentVal;
                        const allowedVals = getAllowedBackgroundBonusValues(
                          character.backgroundAbilityBonuses || {},
                          ab.key,
                          totalWithoutBg,
                          selectedBgObj.abilityOptions,
                          strictRules
                        );
                        const lockedOut = strictRules && allowedVals.length === 1 && currentVal === 0;
                        return (
                          <div key={ab.key} className="text-center">
                            <label className={`block text-[10px] font-bold ${lockedOut ? 'opacity-40' : 'text-[var(--ddb-text-muted)]'}`}>
                              {ab.short}
                            </label>
                            <select
                              disabled={lockedOut}
                              value={currentVal}
                              onChange={(e) =>
                                onChange({
                                  ...character,
                                  backgroundAbilityBonuses: {
                                    ...character.backgroundAbilityBonuses,
                                    [ab.key]: parseInt(e.target.value, 10)
                                  }
                                })
                              }
                              className="w-full py-1 rounded border text-center font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                            >
                              {[0, 1, 2].map((v) => (
                                <option key={v} value={v} disabled={!allowedVals.includes(v)}>
                                  {v === 0 ? '0' : `+${v}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Exact 4 Collapsible Accordions from Screenshot 2 */}
            <div className="space-y-2.5 pt-2">
              {/* 1. Character Details */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('bgDetails')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-sm">Character Details</div>
                    <div className="text-[11px] text-[var(--ddb-text-muted)]">Alignment · Faith · Lifestyle</div>
                  </div>
                  {openGroups.bgDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.bgDetails && (
                  <div className="px-4 pb-4 pt-2 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs" style={{ borderColor: 'var(--ddb-border)' }}>
                    {(['alignment', 'faith', 'lifestyle'] as const).map((field) => (
                      <div key={field}>
                        <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{field}</label>
                        <input
                          value={character.description[field]}
                          onChange={(e) => onChange({ ...character, description: { ...character.description, [field]: e.target.value } })}
                          className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Physical Characteristics */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('bgPhysical')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-sm">Physical Characteristics</div>
                    <div className="text-[11px] text-[var(--ddb-text-muted)]">Hair · Skin · Eyes · Height · Weight · Age · Gender</div>
                  </div>
                  {openGroups.bgPhysical ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.bgPhysical && (
                  <div className="px-4 pb-4 pt-2 border-t grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs" style={{ borderColor: 'var(--ddb-border)' }}>
                    {(['hair', 'skin', 'eyes', 'height', 'weight', 'age', 'gender'] as const).map((field) => (
                      <div key={field}>
                        <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{field}</label>
                        <input
                          value={character.description[field]}
                          onChange={(e) => onChange({ ...character, description: { ...character.description, [field]: e.target.value } })}
                          className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Personal Characteristics */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('bgPersonal')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-sm">Personal Characteristics</div>
                    <div className="text-[11px] text-[var(--ddb-text-muted)]">Personality · Ideals · Bonds · Flaws</div>
                  </div>
                  {openGroups.bgPersonal ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.bgPersonal && (
                  <div className="px-4 pb-4 pt-2 border-t space-y-2.5 text-xs" style={{ borderColor: 'var(--ddb-border)' }}>
                    {(
                      [
                        ['personalityTraits', 'Personality Traits'],
                        ['ideals', 'Ideals'],
                        ['bonds', 'Bonds'],
                        ['flaws', 'Flaws']
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{label}</label>
                        <textarea
                          rows={2}
                          value={character.description[field]}
                          onChange={(e) => onChange({ ...character, description: { ...character.description, [field]: e.target.value } })}
                          className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Notes */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('bgNotes')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-sm">Notes</div>
                    <div className="text-[11px] text-[var(--ddb-text-muted)]">Organizations · Allies · Enemies · Backstory · Other</div>
                  </div>
                  {openGroups.bgNotes ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.bgNotes && (
                  <div className="px-4 pb-4 pt-2 border-t space-y-2.5 text-xs" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">Backstory</label>
                      <textarea
                        rows={3}
                        value={character.description.backstory}
                        onChange={(e) => onChange({ ...character, description: { ...character.description, backstory: e.target.value } })}
                        className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                        style={{ borderColor: 'var(--ddb-border)' }}
                      />
                    </div>
                    {(['organizations', 'allies', 'enemies', 'other'] as const).map((field) => (
                      <div key={field}>
                        <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{field}</label>
                        <textarea
                          rows={2}
                          value={character.notes[field]}
                          onChange={(e) => onChange({ ...character, notes: { ...character.notes, [field]: e.target.value } })}
                          className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 3. SPECIES (Matches Screenshot 3) */}
        {/* ============================================================ */}
        {tab === 'species' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-display font-bold">Choose Origin: Species</h1>
              <p className="text-xs text-[var(--ddb-text-muted)] mt-0.5">
                Selected: <strong className="text-[var(--ddb-text)]">{character.speciesName}</strong> ({character.speciesSize}, {character.speciesSpeed} ft.
                {character.speciesDarkvision > 0 ? `, Darkvision ${character.speciesDarkvision} ft.` : ''})
              </p>
            </div>

            {/* Filter Species Source(s) + Show Legacy Content Switch */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-bold mb-1">Filter Species Source(s)</label>
                <select
                  value={speciesSourceFilter}
                  onChange={(e) => setSpeciesSourceFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded border text-xs font-medium"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <option value="all">-- All Sources --</option>
                  {speciesSources.map((src) => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={showLegacySpecies}
                  onChange={(e) => setShowLegacySpecies(e.target.checked)}
                  className="accent-[var(--ddb-red)] w-4 h-4"
                />
                Show Legacy Content
              </label>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
              <input
                value={speciesSearch}
                onChange={(e) => setSpeciesSearch(e.target.value)}
                placeholder="Search..."
                className="w-full pl-9 pr-3 py-2 rounded border text-sm"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              />
            </div>

            <div className="flex justify-end gap-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ddb-text-muted)]">
              <button
                onClick={() => setOpenGroups((p) => ({ ...p, species2024: false, speciesLegacy: false }))}
                className="hover:text-[var(--ddb-text)] cursor-pointer"
              >
                COLLAPSE ALL
              </button>
              <button
                onClick={() => setOpenGroups((p) => ({ ...p, species2024: true, speciesLegacy: true }))}
                className="hover:text-[var(--ddb-text)] cursor-pointer"
              >
                EXPAND ALL
              </button>
            </div>

            {/* 5.5e Core Rules Species */}
            <div className="space-y-2">
              <button
                onClick={() => toggleGroup('species2024')}
                className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
              >
                <div>
                  <div className="font-bold text-base">5.5e Core Rules</div>
                  <div className="text-xs text-[var(--ddb-text-muted)]">
                    Species from the 5.5e Player&apos;s Handbook and synced 2024 rules ({species2024.length}).
                  </div>
                </div>
                {openGroups.species2024 ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {openGroups.species2024 && (
                <div className="space-y-2">
                  {species2024.map((sp) => {
                    const selected = character.speciesName === sp.name;
                    return (
                      <button
                        key={sp.id}
                        onClick={() => selectSpecies(sp)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border transition text-left cursor-pointer ${
                          selected ? 'ring-2 ring-sky-500 border-sky-500' : 'hover:border-sky-500'
                        }`}
                        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: selected ? undefined : 'var(--ddb-border)' }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {sp.avatarUrl ? (
                            <img src={sp.avatarUrl} alt={sp.name} className="w-9 h-9 rounded object-cover shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded bg-slate-700 text-white flex items-center justify-center font-display font-bold shrink-0">
                              {sp.name[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-extrabold uppercase text-xs sm:text-sm tracking-wide truncate">
                              {sp.name}
                            </div>
                            <div className="text-[11px] text-[var(--ddb-text-muted)]">
                              {sp.source} • {sp.size} • {sp.speed} ft.
                            </div>
                          </div>
                        </div>
                        {selected ? (
                          <Check className="w-5 h-5 text-emerald-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-sky-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Legacy / Expanded Species */}
            {showLegacySpecies && speciesLegacy.length > 0 && (
              <div className="space-y-2 pt-2">
                <button
                  onClick={() => toggleGroup('speciesLegacy')}
                  className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-base">Legacy &amp; Expanded Species / Races</div>
                    <div className="text-xs text-[var(--ddb-text-muted)]">
                      All Cobalt-synced 2014 &amp; expansion races ({speciesLegacy.length}).
                    </div>
                  </div>
                  {openGroups.speciesLegacy ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.speciesLegacy && (
                  <div className="space-y-2">
                    {speciesLegacy.map((sp) => {
                      const selected = character.speciesName === sp.name;
                      return (
                        <button
                          key={sp.id}
                          onClick={() => selectSpecies(sp)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border transition text-left cursor-pointer ${
                            selected ? 'ring-2 ring-sky-500 border-sky-500' : 'hover:border-sky-500'
                          }`}
                          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: selected ? undefined : 'var(--ddb-border)' }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {sp.avatarUrl ? (
                              <img src={sp.avatarUrl} alt={sp.name} className="w-9 h-9 rounded object-cover shrink-0" />
                            ) : (
                              <div className="w-9 h-9 rounded bg-amber-800 text-white flex items-center justify-center font-display font-bold shrink-0">
                                {sp.name[0]}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-extrabold uppercase text-xs sm:text-sm tracking-wide truncate">
                                {sp.name}
                              </div>
                              <div className="text-[11px] text-[var(--ddb-text-muted)]">
                                {sp.source} • {sp.size} • {sp.speed} ft.
                              </div>
                            </div>
                          </div>
                          {selected ? (
                            <Check className="w-5 h-5 text-emerald-500 shrink-0" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-sky-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 4. ABILITIES (Matches Screenshot 4 — Exact 3×2 Score Calculations Grid) */}
        {/* ============================================================ */}
        {tab === 'abilities' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h1 className="text-2xl font-display font-bold">Ability Scores</h1>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={character.abilityMethod}
                  onChange={(e) => {
                    const m = e.target.value as 'standard' | 'pointBuy' | 'manual';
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
                  className="px-3 py-2 rounded border text-sm font-medium min-w-[240px]"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <option value="standard">Standard Array (15, 14, 13, 12, 10, 8)</option>
                  <option value="pointBuy">Point Buy (27 Points)</option>
                  <option value="manual">Manual / Rolled</option>
                </select>

                {character.abilityMethod === 'manual' && (
                  <button
                    onClick={roll4d6DropLowest}
                    className="flex items-center gap-1.5 px-3 py-2 rounded bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold uppercase cursor-pointer"
                  >
                    <Dices className="w-4 h-4" /> Roll 4d6 Drop Lowest
                  </button>
                )}

                {character.abilityMethod === 'pointBuy' && (
                  <span
                    className={`text-xs font-bold px-3 py-1.5 rounded border ${
                      27 - getPointBuySpent(character.baseAbilities) < 0 ? 'text-red-500 border-red-400' : 'text-emerald-600 border-emerald-400'
                    }`}
                  >
                    Points Remaining: {27 - getPointBuySpent(character.baseAbilities)} / 27
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold">Score Calculations</h2>
              <p className="text-xs text-[var(--ddb-text-muted)] mt-0.5">
                Calculations, including the base scores you set above and any modifiers, are found below. You can also override any automatic calculations or modify them under each ability summary.
              </p>
            </div>

            {/* EXACT 3x2 D&D BEYOND SCORE CALCULATIONS GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {ABILITIES.map((ab) => {
                const comp = computed.abilities[ab.key];
                const base = character.baseAbilities[ab.key];
                const autoBonus =
                  (character.speciesAbilityBonuses?.[ab.key] || 0) +
                  (character.backgroundAbilityBonuses?.[ab.key] || 0);
                const stackingBonus = comp.breakdown
                  .slice(1)
                  .reduce((s, b) => s + b.value, 0) - autoBonus - (character.abilityBonusesManual?.[ab.key] || 0);

                return (
                  <div
                    key={ab.key}
                    className="rounded-md border overflow-hidden shadow-xs text-xs"
                    style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                  >
                    {/* Dark Header Bar */}
                    <div className="bg-[#1b2228] text-white px-3 py-2 font-extrabold uppercase tracking-wider text-xs">
                      {ab.label}
                    </div>

                    {/* Blue-tinted Total Score & Modifier rows */}
                    <div className="grid grid-cols-2 border-b" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="px-3 py-1.5 font-bold bg-sky-500/20 text-[var(--ddb-text)]">Total Score</div>
                      <div className="px-3 py-1.5 font-extrabold text-center bg-sky-500/15">{comp.total}</div>
                    </div>
                    <div className="grid grid-cols-2 border-b" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="px-3 py-1.5 font-bold bg-sky-500/20 text-[var(--ddb-text)]">Modifier</div>
                      <div className="px-3 py-1.5 font-extrabold text-center bg-sky-500/15">{formatSigned(comp.modifier)}</div>
                    </div>

                    {/* Base Score selector */}
                    <div className="grid grid-cols-2 items-center border-b px-3 py-1.5" style={{ borderColor: 'var(--ddb-border)' }}>
                      <span className="font-semibold">Base Score</span>
                      {character.abilityMethod === 'standard' ? (
                        <select
                          value={base}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const nextBase = strictRules
                              ? assignStandardArrayScore(character.baseAbilities, ab.key, val)
                              : { ...character.baseAbilities, [ab.key]: val };
                            onChange({ ...character, baseAbilities: nextBase });
                          }}
                          className="w-full py-0.5 px-1 rounded border text-center font-bold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          {STANDARD_ARRAY.map((v) => (
                            <option key={v} value={v}>{v}</option>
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
                          className="w-full py-0.5 px-1 rounded border text-center font-bold"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          {(() => {
                            const allowed = strictRules
                              ? getAllowedPointBuyScores(character.baseAbilities, ab.key)
                              : Object.keys(POINT_BUY_COSTS).map(Number);
                            return Object.entries(POINT_BUY_COSTS).map(([score, cost]) => {
                              const num = parseInt(score, 10);
                              return (
                                <option key={score} value={score} disabled={!allowed.includes(num)}>
                                  {score} ({cost}pt)
                                </option>
                              );
                            });
                          })()}
                        </select>
                      ) : (
                        <input
                          type="number"
                          min={3}
                          max={strictRules ? 18 : 30}
                          value={base}
                          onChange={(e) => {
                            const raw = parseInt(e.target.value, 10) || 10;
                            const clamped = strictRules ? Math.min(18, Math.max(3, raw)) : raw;
                            onChange({
                              ...character,
                              baseAbilities: { ...character.baseAbilities, [ab.key]: clamped }
                            });
                          }}
                          className="w-full py-0.5 px-1 rounded border text-center font-bold bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      )}
                    </div>

                    {/* Bonus / Set Score / Stacking Bonus */}
                    <div className="grid grid-cols-2 border-b px-3 py-1.5" style={{ borderColor: 'var(--ddb-border)' }}>
                      <span className="text-[var(--ddb-text-muted)]">Bonus</span>
                      <span className="text-center font-semibold">{formatSigned(autoBonus)}</span>
                    </div>
                    <div className="grid grid-cols-2 border-b px-3 py-1.5" style={{ borderColor: 'var(--ddb-border)' }}>
                      <span className="text-[var(--ddb-text-muted)]">Set Score</span>
                      <span className="text-center font-semibold">0</span>
                    </div>
                    <div className="grid grid-cols-2 border-b px-3 py-1.5" style={{ borderColor: 'var(--ddb-border)' }}>
                      <span className="text-[var(--ddb-text-muted)]">Stacking Bonus</span>
                      <span className="text-center font-semibold">{formatSigned(stackingBonus)}</span>
                    </div>

                    {/* Inline Editable Other Modifier & Override Score */}
                    <div className="grid grid-cols-2 items-center border-b px-3 py-1.5 gap-2" style={{ borderColor: 'var(--ddb-border)' }}>
                      <span className="text-[var(--ddb-text-muted)]">Other Modifier</span>
                      <input
                        type="number"
                        value={character.abilityBonusesManual?.[ab.key] ?? ''}
                        placeholder="--"
                        onChange={(e) => {
                          const v = e.target.value.trim();
                          onChange({
                            ...character,
                            abilityBonusesManual: {
                              ...character.abilityBonusesManual,
                              [ab.key]: v === '' ? 0 : parseInt(v, 10) || 0
                            }
                          });
                        }}
                        className="w-full py-0.5 px-1.5 rounded border text-center font-bold bg-transparent"
                        style={{ borderColor: 'var(--ddb-border)' }}
                      />
                    </div>
                    <div className="grid grid-cols-2 items-center px-3 py-1.5 gap-2">
                      <span className="text-[var(--ddb-text-muted)]">Override Score</span>
                      <input
                        type="number"
                        value={character.abilityOverrides?.[ab.key] ?? ''}
                        placeholder="--"
                        onChange={(e) => {
                          const v = e.target.value.trim();
                          onChange({
                            ...character,
                            abilityOverrides: {
                              ...character.abilityOverrides,
                              [ab.key]: v === '' ? null : parseInt(v, 10)
                            }
                          });
                        }}
                        className="w-full py-0.5 px-1.5 rounded border text-center font-bold bg-transparent"
                        style={{ borderColor: 'var(--ddb-border)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 5. EQUIPMENT (Matches Screenshot 5) */}
        {/* ============================================================ */}
        {tab === 'equipment' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Choose Equipment</h1>

            {/* Starting Equipment Green-Accented Accordion */}
            <div
              className="rounded-lg border overflow-hidden border-l-4 border-l-emerald-600"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <button
                onClick={() => toggleGroup('eqStarting')}
                className="w-full px-4 py-3 flex items-center justify-between text-left font-bold text-sm cursor-pointer"
                style={{ backgroundColor: 'var(--ddb-surface-2)' }}
              >
                <span>Starting Equipment</span>
                {openGroups.eqStarting ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openGroups.eqStarting && (
                <div className="p-5 text-center space-y-2">
                  <div className="text-xs text-[var(--ddb-text-muted)]">Choose</div>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={applyStartingEquipment}
                      className={`px-4 py-2 rounded font-extrabold text-xs uppercase tracking-wider border transition cursor-pointer ${
                        startingEqMode === 'equipment'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'hover:border-sky-500 border-[var(--ddb-border)]'
                      }`}
                    >
                      EQUIPMENT
                    </button>
                    <span className="text-xs font-bold text-[var(--ddb-text-muted)]">OR</span>
                    <button
                      onClick={applyStartingGold}
                      className={`px-4 py-2 rounded font-extrabold text-xs uppercase tracking-wider border transition cursor-pointer ${
                        startingEqMode === 'gold'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'hover:border-sky-500 border-[var(--ddb-border)]'
                      }`}
                    >
                      GOLD
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Exact 4 Accordions: Current Inventory, Other Possessions, Add Items, Currency */}
            <div className="space-y-2">
              {/* 1. Current Inventory */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('eqInventory')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)' }}
                >
                  <span className="font-bold text-sm">Current Inventory ({character.inventory.length})</span>
                  <span className="flex items-center gap-2 text-xs text-[var(--ddb-text-muted)]">
                    Total Weight: {computed.encumbrance.carriedWeight} lb
                    {openGroups.eqInventory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>
                {openGroups.eqInventory && (
                  <div className="p-3 space-y-1.5 text-xs">
                    {character.inventory.length === 0 ? (
                      <p className="text-[var(--ddb-text-muted)] text-center py-3">No items in inventory yet.</p>
                    ) : (
                      character.inventory.map((it) => (
                        <div key={it.id} className="flex items-center justify-between p-2 rounded border" style={{ borderColor: 'var(--ddb-border)' }}>
                          <div>
                            <span className="font-bold">{it.name}</span>
                            <span className="text-[var(--ddb-text-muted)] ml-2">×{it.quantity} • {it.weight * it.quantity} lb</span>
                          </div>
                          <button
                            onClick={() => onChange({ ...character, inventory: character.inventory.filter((x) => x.id !== it.id) })}
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* 2. Other Possessions */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('eqOther')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)' }}
                >
                  <span className="font-bold text-sm">Other Possessions</span>
                  {openGroups.eqOther ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.eqOther && (
                  <div className="p-3">
                    <textarea
                      rows={3}
                      value={character.notes.other}
                      onChange={(e) => onChange({ ...character, notes: { ...character.notes, other: e.target.value } })}
                      placeholder="List trinkets, mounts, deeds, or other possessions..."
                      className="w-full p-2 rounded border bg-transparent text-xs"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                  </div>
                )}
              </div>

              {/* 3. Add Items (All 2,701 Cobalt Items) */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('eqAddItems')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)' }}
                >
                  <span className="font-bold text-sm">Add Items ({catalog.items.length} available)</span>
                  {openGroups.eqAddItems ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openGroups.eqAddItems && (
                  <div className="p-3 space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--ddb-text-muted)]" />
                      <input
                        value={itemSearch}
                        onChange={(e) => setItemSearch(e.target.value)}
                        placeholder="Search weapons, armor, gear, magic items..."
                        className="w-full pl-9 pr-3 py-1.5 rounded border bg-transparent text-xs"
                        style={{ borderColor: 'var(--ddb-border)' }}
                      />
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-1">
                      {catalog.items
                        .filter((it) => !itemSearch.trim() || it.name.toLowerCase().includes(itemSearch.toLowerCase()))
                        .slice(0, 40)
                        .map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between p-2 rounded border text-xs"
                            style={{ borderColor: 'var(--ddb-border)' }}
                          >
                            <div>
                              <div className="font-bold">
                                {it.name} {it.isMagical && <span className="text-purple-500">✦</span>}
                              </div>
                              <div className="text-[10px] text-[var(--ddb-text-muted)]">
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
                              className="px-2.5 py-1 rounded bg-sky-600 text-white text-[10px] font-bold uppercase cursor-pointer"
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Currency */}
              <div className="rounded-lg border overflow-hidden" style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}>
                <button
                  onClick={() => toggleGroup('eqCurrency')}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                  style={{ backgroundColor: 'var(--ddb-surface-2)' }}
                >
                  <span className="font-bold text-sm flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-[var(--ddb-gold)]" /> Currency
                  </span>
                  <span className="flex items-center gap-2 text-xs text-[var(--ddb-text-muted)]">
                    Total in GP: {totalGpValue}
                    {openGroups.eqCurrency ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>
                {openGroups.eqCurrency && (
                  <div className="p-4 grid grid-cols-5 gap-2">
                    {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map((coin) => (
                      <div key={coin} className="text-center">
                        <label className="block text-[10px] font-extrabold uppercase text-[var(--ddb-gold)] mb-1">{coin}</label>
                        <input
                          type="number"
                          min={0}
                          value={character.currency[coin]}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              currency: { ...character.currency, [coin]: Math.max(0, parseInt(e.target.value, 10) || 0) }
                            })
                          }
                          className="w-full py-1.5 rounded border text-center text-xs font-bold bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* WHAT'S NEXT TAB */}
        {/* ============================================================ */}
        {tab === 'whatsNext' && (
          <div
            className="rounded-xl border p-6 text-center space-y-5 shadow-sm"
            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
          >
            <Shield className="w-12 h-12 mx-auto text-sky-500" />
            <div>
              <h1 className="text-2xl font-display font-bold">{character.name} is Ready!</h1>
              <p className="text-sm text-[var(--ddb-text-muted)] mt-1">
                Level {computed.totalLevel} {character.speciesName} • {computed.classSummary}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto text-xs">
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}>
                <div className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">Armor Class</div>
                <div className="text-xl font-extrabold">{computed.ac.total}</div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}>
                <div className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">Max HP</div>
                <div className="text-xl font-extrabold">{computed.maxHp.total}</div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}>
                <div className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">Proficiency</div>
                <div className="text-xl font-extrabold">+{computed.proficiencyBonus}</div>
              </div>
            </div>
            {/* PHB Compliance Checklist */}
            <div className="max-w-md mx-auto text-left space-y-1.5">
              {phbIssues.length === 0 ? (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-2">
                  <Check className="w-4 h-4" /> All PHB Character Creation Rules Verified!
                </div>
              ) : (
                phbIssues.map((issue, idx) => (
                  <button
                    key={idx}
                    onClick={() => setTab(issue.step)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      issue.severity === 'error'
                        ? 'bg-red-500/10 border-red-500/40 text-red-500'
                        : 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <span className="font-semibold">{issue.message}</span>
                    <span className="text-[10px] font-bold uppercase underline shrink-0">Fix</span>
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={onViewSheet}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-sm font-bold uppercase tracking-wider shadow-md cursor-pointer"
              >
                <BookOpen className="w-4 h-4" /> View Character Sheet <ExternalLink className="w-4 h-4" />
              </button>
              <button
                onClick={() => import('../engine/ddbPdfExporter').then((m) => m.downloadCharacterPdf(character, catalog))}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border text-sm font-bold uppercase tracking-wider hover:border-[var(--ddb-red)] cursor-pointer"
                style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
              >
                <FileText className="w-4 h-4 text-[var(--ddb-red)]" /> Export PDF Sheet
              </button>
            </div>
          </div>
        )}

        {/* Mobile Sticky Prev / Next Footer */}
        <div
          className="lg:hidden sticky bottom-0 z-30 mt-8 -mx-3 px-4 py-3 pb-safe border-t flex items-center justify-between gap-2 shadow-lg"
          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        >
          <button
            disabled={tabIdx === 0}
            onClick={goPrev}
            className="flex items-center gap-1 px-3.5 py-2 rounded-lg border text-xs font-bold uppercase disabled:opacity-40 cursor-pointer"
            style={{ borderColor: 'var(--ddb-border)' }}
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          {tabIdx < BUILDER_TABS.length - 1 ? (
            <button
              onClick={goNext}
              className="flex items-center gap-1 px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-bold uppercase cursor-pointer"
            >
              {BUILDER_TABS[tabIdx + 1].label} <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onViewSheet}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--ddb-red)] text-white text-xs font-bold uppercase cursor-pointer"
            >
              View Sheet <ExternalLink className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
