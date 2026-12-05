import React, { useEffect, useMemo, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  ABILITIES,
  SKILLS,
  STANDARD_CONDITIONS,
  type CharacterSheetData,
  type ConditionName,
  type ProficiencyLevel,
  type SkillKey
} from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';
import type { DiceRollRequest } from '../types/dice';
import { computeCharacter, formatSigned } from '../engine/characterCalculator';
import { getMaxAttunementSlots } from '../engine/rulesValidator';
import { computeUpcastEffect, getClassSpellLimits, isHealingSpell } from '../engine/spellScaling';
import { exportToMistWalkerJson } from '../engine/characterFactory';
import { DetailDrawer, type DrawerPayload } from './DetailDrawer';
import { ManageSpellsDrawer } from './ManageSpellsDrawer';
import { SpellDetailDrawer } from './SpellDetailDrawer';
import { BestiaryPickerModal } from './BestiaryPickerModal';
import { SheetInspectorDrawer, type InspectorTarget } from './SheetInspectorDrawer';
import { LevelUpModal } from './LevelUpModal';
import { RollContextMenu, type RollContextMenuState } from '../components/RollContextMenu';
import { applyWildShapeDamage, getConcentrationSaveDc, getConditionRollFlags } from '../engine/combatAutomation';
import { getWeaponMasteryForName, isCombatBuffActive, STANDARD_COMBAT_BUFFS, toggleCombatBuff } from '../engine/combatBuffs';
import { getClassAutomationSummary, getPaladinSmiteDice } from '../engine/classAutomation';
import { syncCharacterToMistWalker } from '../services/mistwalkerBridge';
import { RestModal } from './RestModal';
import { PortraitUploader } from '../components/PortraitUploader';
import {
  Backpack,
  BookOpen,
  Check,
  Download,
  Edit3,
  Eye,
  Flame,
  Heart,
  Info,
  Moon,
  Plus,
  Search,
  Share2,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Zap
} from 'lucide-react';

interface CharacterSheetProps {
  character: CharacterSheetData;
  catalog: CompendiumCatalog;
  readOnly?: boolean;
  onChange: (updated: CharacterSheetData) => void;
  onEditBuilder: () => void;
  onRoll: (req: DiceRollRequest) => number;
}

type SheetTab = 'actions' | 'spells' | 'inventory' | 'features' | 'description' | 'notes' | 'extras';
type MobileSection = 'combat' | 'abilities' | 'spells' | 'inventory' | 'more';

const NEXT_PROF: Record<ProficiencyLevel, ProficiencyLevel> = {
  none: 'proficient',
  proficient: 'expertise',
  expertise: 'half',
  half: 'none'
};

export const CharacterSheet: React.FC<CharacterSheetProps> = ({
  character,
  catalog,
  readOnly = false,
  onChange,
  onEditBuilder,
  onRoll: onRollProp
}) => {
  const computed = useMemo(() => computeCharacter(character), [character]);
  const classAuto = useMemo(() => getClassAutomationSummary(character, computed), [character, computed]);
  const [smiteSlotLevel, setSmiteSlotLevel] = useState<number>(1);
  const [smiteVsUndead, setSmiteVsUndead] = useState<boolean>(false);
  const [pendingConcSwap, setPendingConcSwap] = useState<{
    spell: CharacterSheetData['spells'][number];
    slotLevel: number;
  } | null>(null);
  const [activeBoosters, setActiveBoosters] = useState<string[]>([]);

  const toggleBooster = (id: string) =>
    setActiveBoosters((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Automatically append active situational dice boosters (Bless, Guidance, Hunter's Mark, Bardic Insp.)
  const onRoll = (req: DiceRollRequest): number => {
    const extras: string[] = [];
    const labels: string[] = [];
    const rt = req.rollType || 'custom';
    if (activeBoosters.includes('bless') && (rt === 'attack' || rt === 'save')) {
      extras.push('+1d4');
      labels.push('Bless +1d4');
    }
    if (activeBoosters.includes('guidance') && rt === 'check') {
      extras.push('+1d4');
      labels.push('Guidance +1d4');
    }
    if (activeBoosters.includes('huntersMark') && rt === 'damage') {
      extras.push('+1d6');
      labels.push("Hunter's Mark +1d6");
    }
    if (activeBoosters.includes('bardic') && (rt === 'attack' || rt === 'check' || rt === 'save')) {
      extras.push('+1d8');
      labels.push('Bardic +1d8');
    }
    if (extras.length === 0) return onRollProp(req);
    return onRollProp({
      ...req,
      formula: `${req.formula}${extras.join('')}`,
      subtitle: [req.subtitle, ...labels].filter(Boolean).join(' • ')
    });
  };
  const [activeTab, setActiveTab] = useState<SheetTab>('actions');
  const [mobileSection, setMobileSection] = useState<MobileSection>('combat');

  const selectMobileSection = (sec: MobileSection) => {
    setMobileSection(sec);
    if (sec === 'combat') setActiveTab('actions');
    else if (sec === 'spells') setActiveTab('spells');
    else if (sec === 'inventory') setActiveTab('inventory');
    else if (sec === 'more' && !['features', 'description', 'notes', 'extras'].includes(activeTab)) {
      setActiveTab('features');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [actionFilter, setActionFilter] = useState<'all' | 'attack' | 'bonus' | 'reaction' | 'limited'>('all');
  const [restMode, setRestMode] = useState<'short' | 'long' | null>(null);
  const [drawer, setDrawer] = useState<DrawerPayload | null>(null);
  const [hpDelta, setHpDelta] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  // Inventory & Spell drawers
  const [activeContainer, setActiveContainer] = useState<string>('all');
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemSearch, setItemSearch] = useState('');
  const [showAddSpell, setShowAddSpell] = useState(false);
  const [spellSearch, setSpellSearch] = useState('');
  const [spellLevelFilter, setSpellLevelFilter] = useState<'all' | number>('all');
  const [spellConcOnly, setSpellConcOnly] = useState(false);
  const [spellRitualOnly, setSpellRitualOnly] = useState(false);
  const [activeSpellDrawer, setActiveSpellDrawer] = useState<CharacterSheetData['spells'][number] | null>(null);
  const [showAddResource, setShowAddResource] = useState(false);
  const [newResName, setNewResName] = useState('');
  const [newResMax, setNewResMax] = useState(1);
  const [newResReset, setNewResReset] = useState<'short' | 'long'>('short');
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [bestiaryPickerOpen, setBestiaryPickerOpen] = useState(false);
  const [inspectorTarget, setInspectorTarget] = useState<InspectorTarget | null>(null);
  const [concentrationCheck, setConcentrationCheck] = useState<{
    spellName: string;
    dc: number;
    damage: number;
    rolled?: number;
    passed?: boolean;
  } | null>(null);

  // Auto-clear concentration check banner whenever concentration ends (e.g. Long Rest, Drop, Unconscious)
  useEffect(() => {
    if (!character.concentratingOn) {
      setConcentrationCheck(null);
    }
  }, [character.concentratingOn]);
  const conditionFlags = useMemo(
    () => getConditionRollFlags(character.activeConditions, character.exhaustion, character.preferences.edition),
    [character.activeConditions, character.exhaustion, character.preferences.edition]
  );
  const activeWildShape = useMemo(
    () => (character.activeWildShapeId ? character.extras.find((e) => e.id === character.activeWildShapeId) || null : null),
    [character.activeWildShapeId, character.extras]
  );
  const [mwSyncMsg, setMwSyncMsg] = useState<string | null>(null);
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [copiedDmLink, setCopiedDmLink] = useState(false);
  const [rollMenu, setRollMenu] = useState<RollContextMenuState | null>(null);
  const openRollMenu = (e: React.MouseEvent, request: DiceRollRequest, onCustomize?: () => void) => {
    e.preventDefault();
    setRollMenu({ x: e.clientX, y: e.clientY, request, onCustomize });
  };
  const activeBuffCount = useMemo(
    () => STANDARD_COMBAT_BUFFS.filter((b) => isCombatBuffActive(character, b.id)).length,
    [character]
  );
  const [newExtraName, setNewExtraName] = useState('');
  const [newExtraCat, setNewExtraCat] = useState<'familiar' | 'wildshape' | 'mount' | 'companion' | 'sidekick'>('familiar');
  const [showAddMod, setShowAddMod] = useState(false);
  const [newModSource, setNewModSource] = useState('');
  const [newModTarget, setNewModTarget] = useState<'ac' | 'initiative' | 'speed' | 'maxHp' | 'allSaves' | 'spellSaveDc' | 'spellAttack'>('ac');
  const [newModValue, setNewModValue] = useState(1);

  const applyHpChange = (direction: 'heal' | 'damage') => {
    const amt = Math.max(0, parseInt(hpDelta, 10) || 0);
    if (amt === 0) return;
    if (direction === 'heal') {
      if (activeWildShape) {
        onChange({
          ...character,
          extras: character.extras.map((e) =>
            e.id === activeWildShape.id ? { ...e, hpCurrent: Math.min(e.hpMax, e.hpCurrent + amt) } : e
          )
        });
      } else {
        onChange({
          ...character,
          hpCurrent: Math.min(computed.maxHp.total, character.hpCurrent + amt),
          deathSaves: character.hpCurrent === 0 ? { successes: 0, failures: 0 } : character.deathSaves
        });
      }
    } else {
      const wsResult = applyWildShapeDamage(character, amt);
      if (wsResult) {
        onChange({
          ...character,
          extras: wsResult.nextExtras,
          hpCurrent: wsResult.nextHpCurrent,
          hpTemp: wsResult.nextHpTemp,
          activeWildShapeId: wsResult.nextActiveWildShapeId
        });
      } else {
        let remaining = amt;
        let nextTemp = character.hpTemp;
        if (nextTemp > 0) {
          const absorbed = Math.min(nextTemp, remaining);
          nextTemp -= absorbed;
          remaining -= absorbed;
        }
        const nextHp = Math.max(0, character.hpCurrent - remaining);
        onChange({ ...character, hpCurrent: nextHp, hpTemp: nextTemp });
      }
      if (character.concentratingOn && amt > 0) {
        setConcentrationCheck({
          spellName: character.concentratingOn,
          dc: getConcentrationSaveDc(amt),
          damage: amt
        });
      }
    }
    setHpDelta('');
  };

  const handleSyncMistWalker = async () => {
    const res = await syncCharacterToMistWalker(character);
    setMwSyncMsg(res.message);
    setTimeout(() => setMwSyncMsg(null), 4000);
  };

  const toggleTransformForm = (extraId: string) => {
    if (character.activeWildShapeId === extraId) {
      onChange({ ...character, activeWildShapeId: null });
      return;
    }
    const target = character.extras.find((e) => e.id === extraId);
    if (!target) return;
    // Reset beast HP to max on fresh transform & spend 1 Wild Shape resource if available
    const nextExtras = character.extras.map((e) =>
      e.id === extraId ? { ...e, hpCurrent: e.hpMax } : e
    );
    const nextResources =
      target.category === 'wildshape'
        ? character.resources.map((r) =>
            r.name.toLowerCase().includes('wild shape') && r.used < r.max ? { ...r, used: r.used + 1 } : r
          )
        : character.resources;
    onChange({
      ...character,
      activeWildShapeId: extraId,
      extras: nextExtras,
      resources: nextResources
    });
  };

  const toggleCondition = (cond: ConditionName) => {
    const exists = character.activeConditions.includes(cond);
    onChange({
      ...character,
      activeConditions: exists
        ? character.activeConditions.filter((c) => c !== cond)
        : [...character.activeConditions, cond]
    });
  };

  const cycleSkillProf = (sk: SkillKey) => {
    const cur = computed.skills[sk].proficiency;
    onChange({
      ...character,
      skillOverrides: {
        ...character.skillOverrides,
        [sk]: { ...character.skillOverrides[sk], proficiency: NEXT_PROF[cur] }
      }
    });
  };

  const handleCopyShareLink = () => {
    const url = `${window.location.origin}/sheet/${character.id}`;
    navigator.clipboard?.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleExportMistWalker = () => {
    const payload = exportToMistWalkerJson(character);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${character.name.toLowerCase().replace(/\W+/g, '_')}_mistwalker.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    try {
      const { downloadCharacterPdf } = await import('../engine/ddbPdfExporter');
      await downloadCharacterPdf(character, catalog);
    } catch (err) {
      console.error('PDF export failed:', err);
    }
  };

  // Collect all unlocked features from classes, species, background, feats, custom
  const allFeatures = useMemo(() => {
    const list: { id: string; name: string; source: string; category: string; description: string }[] = [];
    for (const c of character.classes) {
      const def = catalog.classes.find(
        (x) => x.id === c.classId || (x.name.toLowerCase() === c.className.toLowerCase() && x.edition === c.edition)
      ) || catalog.classes.find((x) => x.name.toLowerCase() === c.className.toLowerCase());
      if (def) {
        for (const f of def.features.filter((ft) => ft.level <= c.level)) {
          list.push({
            id: `${c.id}-${f.name}-${f.level}`,
            name: f.name,
            source: `${c.className} (Lvl ${f.level})`,
            category: 'Class',
            description: f.description || f.snippet || ''
          });
        }
        const sub = def.subclasses.find((s) => s.name === c.subclassName);
        if (sub) {
          for (const f of sub.features.filter((ft) => ft.level <= c.level)) {
            list.push({
              id: `${c.id}-sub-${f.name}`,
              name: f.name,
              source: `${sub.name} (Lvl ${f.level})`,
              category: 'Subclass',
              description: f.description || f.snippet || ''
            });
          }
        }
      }
      for (const [lvl, asi] of Object.entries(c.asiChoices || {})) {
        if (asi.type === 'feat' && asi.featName) {
          const fDef = catalog.feats.find((f) => f.name === asi.featName);
          list.push({
            id: `${c.id}-feat-${lvl}`,
            name: asi.featName,
            source: `Feat (${c.className} Lvl ${lvl})`,
            category: 'Feat',
            description: fDef?.description || fDef?.snippet || ''
          });
        }
      }
    }
    if (character.backgroundOriginFeatName) {
      const fDef = catalog.feats.find((f) => f.name === character.backgroundOriginFeatName);
      list.push({
        id: 'bg-origin-feat',
        name: character.backgroundOriginFeatName,
        source: `Origin Feat (${character.backgroundName})`,
        category: 'Feat',
        description: fDef?.description || fDef?.snippet || ''
      });
    }
    if (character.backgroundFeature) {
      list.push({
        id: 'bg-feat',
        name: character.backgroundFeature.name,
        source: character.backgroundName,
        category: 'Background',
        description: character.backgroundFeature.description
      });
    }
    for (const t of character.speciesTraits) {
      list.push({
        id: t.id,
        name: t.name,
        source: character.speciesName,
        category: 'Species',
        description: t.description || t.snippet || ''
      });
    }
    for (const f of character.customFeatures) {
      list.push({
        id: f.id,
        name: f.name,
        source: f.sourceName || 'Custom',
        category: 'Custom',
        description: f.description
      });
    }
    return list;
  }, [character, catalog]);

  const executeCastSpell = (sp: CharacterSheetData['spells'][number], slotLevel: number) => {
    const effectiveLevel = sp.level === 0 ? 0 : Math.max(sp.level, slotLevel);
    const spellMod = computed.spellcasting.primaryAbility
      ? computed.abilities[computed.spellcasting.primaryAbility]?.modifier ?? 0
      : 0;
    const upcast = computeUpcastEffect(
      sp,
      effectiveLevel,
      computed.totalLevel,
      spellMod,
      character.preferences.edition,
      classAuto.agonizingBlastMod
    );
    const nextSlots = { ...character.spellSlotsUsed };
    let nextPact = character.pactSlotsUsed;
    if (effectiveLevel > 0) {
      const maxStd = computed.spellcasting.spellSlots[effectiveLevel] || 0;
      const usedStd = nextSlots[effectiveLevel] || 0;
      if (usedStd < maxStd) {
        nextSlots[effectiveLevel] = usedStd + 1;
      } else if (computed.spellcasting.pactSlots > nextPact && computed.spellcasting.pactSlotLevel >= effectiveLevel) {
        nextPact += 1;
      }
    }
    onChange({
      ...character,
      spellSlotsUsed: nextSlots,
      pactSlotsUsed: nextPact,
      concentratingOn: sp.concentration ? sp.name : character.concentratingOn
    });
    const levelTag = upcast.extraLevels > 0 ? ` (Upcast Lvl ${effectiveLevel})` : effectiveLevel > 0 ? ` (Lvl ${effectiveLevel})` : '';
    const healing = isHealingSpell(sp);
    if (sp.isAttack) {
      onRoll({
        label: `${sp.name}${levelTag} — Spell Attack`,
        subtitle: upcast.bonusSummary,
        formula: `1d20${formatSigned(computed.spellcasting.spellAttackBonus)}`,
        rollType: 'attack',
        characterName: character.name
      });
    } else if (upcast.scaledDice) {
      onRoll({
        label: `${sp.name}${levelTag}`,
        subtitle: upcast.bonusSummary,
        formula: upcast.scaledDice,
        rollType: healing ? 'healing' : 'damage',
        damageType: healing ? 'Healing' : sp.damageType || 'Effect',
        characterName: character.name
      });
    }
  };

  const castSpell = (sp: CharacterSheetData['spells'][number], slotLevel: number) => {
    if (sp.concentration && character.concentratingOn && character.concentratingOn.toLowerCase() !== sp.name.toLowerCase()) {
      setPendingConcSwap({ spell: sp, slotLevel });
      return;
    }
    executeCastSpell(sp, slotLevel);
  };

  const filteredInventory = character.inventory.filter(
    (it) => activeContainer === 'all' || it.containerId === activeContainer
  );

  return (
    <div className="ddb-sheet-backdrop min-h-[calc(100vh-56px)] overflow-x-clip">
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-0 pb-36 lg:pt-4 lg:pb-24 space-y-3 sm:space-y-4">
      {/* STICKY MOBILE COMPACT COMBAT HEADER (< lg) — Includes Portrait + Vitals + Quick Actions */}
      <div
        className="lg:hidden sticky top-14 z-30 -mx-3 sm:-mx-5 px-3 sm:px-5 py-2.5 border-b shadow-md bg-[#12181f]/95 backdrop-blur-md text-slate-100 border-slate-700 space-y-2"
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <PortraitUploader
              avatarUrl={character.avatarUrl}
              name={character.name}
              variant="sheet"
              onChange={(dataUrl) => onChange({ ...character, avatarUrl: dataUrl })}
            />
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-base leading-tight truncate text-white">{character.name}</div>
              <div className="text-[11px] text-amber-300 font-semibold truncate">
                Lvl {computed.totalLevel} • {computed.classSummary}
              </div>
              <div className="text-[10px] text-slate-400 truncate">{character.speciesName}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() =>
                setDrawer({
                  title: 'Armor Class',
                  subtitle: computed.ac.formulaLabel,
                  breakdown: computed.ac.breakdown,
                  totalValue: computed.ac.total,
                  overrideValue: character.acOverride ?? null,
                  onOverrideChange: (val) => onChange({ ...character, acOverride: val })
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#1c2530] border border-slate-600 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[var(--ddb-gold)]" /> {computed.ac.total}
            </button>
            <button
              onClick={() => selectMobileSection('combat')}
              className="px-2.5 py-1.5 rounded-lg bg-red-700/90 border border-red-500/60 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" /> {character.hpCurrent}/{computed.maxHp.total}
            </button>
          </div>
        </div>

        {/* Scrollable 1-Tap Mobile Action Pill Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            onClick={() =>
              onRoll({
                label: 'Initiative',
                formula: `1d20${formatSigned(computed.initiative.total)}`,
                rollType: 'initiative',
                characterName: character.name
              })
            }
            className="ddb-roll-pill px-2.5 py-1 text-[11px] shrink-0"
          >
            Init {formatSigned(computed.initiative.total)}
          </button>
          <button
            onClick={() => setRestMode('short')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600/20 border border-amber-500/50 text-amber-300 text-[11px] font-bold uppercase shrink-0 cursor-pointer"
          >
            <Flame className="w-3 h-3" /> Short Rest
          </button>
          <button
            onClick={() => setRestMode('long')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600/20 border border-indigo-500/50 text-indigo-300 text-[11px] font-bold uppercase shrink-0 cursor-pointer"
          >
            <Moon className="w-3 h-3" /> Long Rest
          </button>
          <button
            onClick={handleExportPdf}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600/20 border border-red-500/50 text-red-200 text-[11px] font-bold uppercase shrink-0 cursor-pointer"
          >
            <Download className="w-3 h-3" /> PDF
          </button>
          <button
            onClick={handleCopyShareLink}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 border border-slate-600 text-slate-200 text-[11px] font-bold uppercase shrink-0 cursor-pointer"
          >
            {copiedShare ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
            {copiedShare ? 'Copied' : 'Share'}
          </button>
          <button
            onClick={onEditBuilder}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 border border-slate-600 text-slate-200 text-[11px] font-bold uppercase shrink-0 cursor-pointer"
          >
            <Edit3 className="w-3 h-3" /> Builder
          </button>
        </div>
      </div>

      {/* CHARACTER HEADER BANNER (Stavros Style — Desktop & Tablet) */}
      <div
        className={`hidden lg:flex rounded-xl border px-4 py-3 flex-wrap items-center justify-between gap-4 shadow-lg ${
          character.sheetTheme === 'arctic'
            ? 'border-sky-400/70 bg-gradient-to-r from-[#0e1b29]/95 via-[#132538]/95 to-[#141a22]/95'
            : character.sheetTheme === 'crimson'
              ? 'border-red-500/70 bg-gradient-to-r from-[#241115]/95 via-[#1a1318]/95 to-[#141a22]/95'
              : character.sheetTheme === 'emerald'
                ? 'border-emerald-500/70 bg-gradient-to-r from-[#0f221b]/95 via-[#131f20]/95 to-[#141a22]/95'
                : character.sheetTheme === 'arcane'
                  ? 'border-purple-500/70 bg-gradient-to-r from-[#1e122c]/95 via-[#191627]/95 to-[#141a22]/95'
                  : 'border-slate-700 bg-[#141a22]/95'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <PortraitUploader
            avatarUrl={character.avatarUrl}
            name={character.name}
            variant="sheet"
            onChange={(dataUrl) => onChange({ ...character, avatarUrl: dataUrl })}
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-display font-bold leading-tight text-white">{character.name}</h1>
              <button
                onClick={onEditBuilder}
                className="px-2 py-0.5 rounded border border-slate-600 hover:border-sky-400 text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-white cursor-pointer"
              >
                MANAGE
              </button>
            </div>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 mt-0.5">
              <span>{character.speciesName}</span>
              <span>•</span>
              <span className="font-semibold text-amber-300">{computed.classSummary}</span>
              <span>•</span>
              <span>LVL {computed.totalLevel}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyShareLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-600 hover:border-sky-400 bg-[#1b232d] text-slate-100 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
            title="Copy shareable character link"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            {copiedShare ? 'Copied' : 'Share'}
          </button>
          <button
            onClick={() => {
              const url = `${window.location.origin}/sheet/${character.id}?view=dm`;
              navigator.clipboard?.writeText(url);
              setCopiedDmLink(true);
              setTimeout(() => setCopiedDmLink(false), 2000);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-sky-500/60 hover:border-sky-400 bg-sky-950/50 text-sky-200 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
            title="Copy read-only DM View link (safe for your DM to inspect without editing)"
          >
            {copiedDmLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Shield className="w-3.5 h-3.5" />}
            {copiedDmLink ? 'DM Link Copied' : 'DM View'}
          </button>
          {!readOnly && computed.totalLevel < 20 && (
            <button
              onClick={() => setLevelUpOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-500/70 hover:border-emerald-400 bg-emerald-950/60 text-emerald-200 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
              title="Guided Level Up Wizard"
            >
              <Plus className="w-3.5 h-3.5" /> Level Up
            </button>
          )}
          <button
            onClick={() => setRestMode('short')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-600 hover:border-amber-400 bg-[#1b232d] text-slate-100 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" /> Short Rest
          </button>
          <button
            onClick={() => setRestMode('long')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-600 hover:border-indigo-400 bg-[#1b232d] text-slate-100 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5 text-indigo-400" /> Long Rest
          </button>
          <button
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-500/70 hover:border-red-400 bg-red-950/60 text-red-100 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
            title="Export printable D&D Beyond-style PDF Character Sheet"
          >
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
          <button
            onClick={handleSyncMistWalker}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-600/70 hover:border-emerald-400 bg-emerald-950/60 text-emerald-200 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
            title="Sync character directly to MistWalker VTT (or copy JSON offline)"
          >
            <Share2 className="w-3.5 h-3.5" /> {mwSyncMsg ? 'Synced ✓' : 'Sync MistWalker'}
          </button>
        </div>
      </div>

      {readOnly && (
        <div className="rounded-xl border border-sky-500/50 bg-sky-950/50 px-4 py-2 text-xs text-sky-200 flex items-center justify-between">
          <span>
            <strong>Read-Only DM View</strong> — Inspecting {character.name}&apos;s live stats, HP, AC, and spells safely (edits disabled).
          </span>
        </div>
      )}

      {/* ACTIVE WILD SHAPE / POLYMORPH FORM BANNER */}
      {activeWildShape && (
        <div className="rounded-xl border-2 border-emerald-500/80 bg-emerald-950/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                Active Form
              </span>
              <span className="font-display font-bold text-base text-white">{activeWildShape.name}</span>
              <span className="text-xs text-emerald-200 font-semibold">
                AC {activeWildShape.ac} • HP {activeWildShape.hpCurrent}/{activeWildShape.hpMax} • {activeWildShape.speed}
              </span>
            </div>
            <div className="text-[11px] text-emerald-200/80">
              Damage hits Beast HP first — overflow damage carries cleanly back to your real HP ({character.hpCurrent}/{computed.maxHp.total}).
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(activeWildShape.attacks || []).map((atk, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <button
                  onClick={() =>
                    onRoll({
                      label: `${activeWildShape.name} — ${atk.name} (Hit)`,
                      formula: `1d20${formatSigned(atk.toHit)}`,
                      rollType: 'attack',
                      characterName: character.name
                    })
                  }
                  className="ddb-roll-pill px-2.5 py-1 text-[11px]"
                >
                  {atk.name} {formatSigned(atk.toHit)}
                </button>
                <button
                  onClick={() =>
                    onRoll({
                      label: `${activeWildShape.name} — ${atk.name} (Damage)`,
                      formula: atk.damage,
                      rollType: 'damage',
                      characterName: character.name
                    })
                  }
                  className="ddb-roll-pill px-2 py-1 text-[11px]"
                >
                  {atk.damage}
                </button>
              </div>
            ))}
            <button
              onClick={() => toggleTransformForm(activeWildShape.id)}
              className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-[11px] font-extrabold uppercase cursor-pointer"
            >
              Revert Form
            </button>
          </div>
        </div>
      )}

      {mwSyncMsg && (
        <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-200">
          {mwSyncMsg}
        </div>
      )}

      {/* ACTIVE COMBAT BAR: Defenses/Conditions Trigger + Concentration Auto-Save Prompt */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setInspectorTarget({ kind: 'defenses' })}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-amber-400 bg-[#141a22]/90 text-xs text-slate-200 cursor-pointer transition"
        >
          <Shield className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-bold uppercase tracking-wider text-[11px]">Defenses &amp; Conditions</span>
          {computed.defenses.resistances.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-sky-900/60 border border-sky-500/40 text-sky-200 text-[10px] font-bold">
              Res: {computed.defenses.resistances.slice(0, 2).join(', ')}{computed.defenses.resistances.length > 2 ? ` +${computed.defenses.resistances.length - 2}` : ''}
            </span>
          )}
          {character.activeConditions.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-red-900/70 border border-red-500/50 text-red-200 text-[10px] font-bold">
              {character.activeConditions.join(', ')}
            </span>
          )}
          {character.exhaustion > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-900/70 border border-amber-500/50 text-amber-200 text-[10px] font-bold">
              Exhaustion {character.exhaustion}
            </span>
          )}
        </button>

        <button
          onClick={() => setInspectorTarget({ kind: 'buffs' })}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
            activeBuffCount > 0
              ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
              : 'border-slate-700 hover:border-emerald-400 bg-[#141a22]/90 text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-bold uppercase tracking-wider text-[11px]">
            Buffs{activeBuffCount > 0 ? ` (${activeBuffCount} ON)` : ''}
          </span>
        </button>

        <button
          onClick={() => setInspectorTarget({ kind: 'senses' })}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 bg-[#141a22]/90 text-[11px] font-bold uppercase tracking-wider text-slate-200 cursor-pointer transition"
        >
          Senses (PP {computed.passives.perception})
        </button>

        <button
          onClick={() => setInspectorTarget({ kind: 'proficiencies' })}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 bg-[#141a22]/90 text-[11px] font-bold uppercase tracking-wider text-slate-200 cursor-pointer transition"
        >
          Proficiencies &amp; Languages
        </button>

        {computed.encumbrance.status !== 'normal' && (
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider cursor-pointer ${
              computed.encumbrance.status === 'over-capacity' || computed.encumbrance.status === 'heavily-encumbered'
                ? 'border-red-500/70 bg-red-950/60 text-red-200'
                : 'border-amber-500/70 bg-amber-950/60 text-amber-200'
            }`}
            title={`Carried ${computed.encumbrance.carriedWeight} / ${computed.encumbrance.carryingCapacity} lb`}
          >
            {computed.encumbrance.status === 'over-capacity'
              ? 'Over Capacity (Speed 5 ft.)'
              : computed.encumbrance.status === 'heavily-encumbered'
                ? 'Heavily Encumbered (-20 ft.)'
                : 'Encumbered (-10 ft.)'}
          </button>
        )}

        {/* Situational Dice Boosters (Auto-append bonus dice to matching rolls) */}
        <div className="flex items-center gap-1 bg-[#111720]/90 border border-slate-700/80 rounded-lg px-2 py-1">
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 mr-0.5">Roll +</span>
          {(
            [
              ['bless', '+1d4 Bless', 'Adds +1d4 to Attack Rolls & Saving Throws'],
              ['guidance', '+1d4 Guidance', 'Adds +1d4 to Ability & Skill Checks'],
              ['huntersMark', "+1d6 Mark/Hex", "Adds +1d6 to Damage Rolls (Hunter's Mark / Hex)"],
              ['bardic', '+1d8 Bardic', 'Adds +1d8 to Attack Rolls, Checks & Saves']
            ] as const
          ).map(([id, label, tip]) => {
            const on = activeBoosters.includes(id);
            return (
              <button
                key={id}
                onClick={() => toggleBooster(id)}
                title={tip}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                  on
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {!readOnly && (
          <select
            value={character.sheetTheme || 'classic'}
            onChange={(e) => onChange({ ...character, sheetTheme: e.target.value as any })}
            title="Character Sheet Accent Theme"
            className="ml-auto px-2 py-1 rounded-lg border border-slate-700 bg-[#141a22] text-[10px] font-bold uppercase text-slate-300 cursor-pointer"
          >
            <option value="classic">Theme: Classic</option>
            <option value="arctic">Theme: Arctic Frost</option>
            <option value="crimson">Theme: Crimson</option>
            <option value="emerald">Theme: Emerald</option>
            <option value="arcane">Theme: Arcane</option>
          </select>
        )}

        {conditionFlags.attackRoll && (
          <span
            className={`px-2 py-1 rounded text-[10px] font-extrabold uppercase border ${
              conditionFlags.attackRoll === 'adv'
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                : 'bg-red-950/60 border-red-500/50 text-red-300'
            }`}
          >
            Attacks: {conditionFlags.attackRoll === 'adv' ? 'ADV' : 'DIS'}
          </span>
        )}

        {character.concentratingOn && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg border border-amber-500/60 bg-amber-950/40 text-xs text-amber-200">
            <span className="font-bold">Concentrating: {character.concentratingOn}</span>
            <button
              onClick={() => {
                onChange({ ...character, concentratingOn: null });
                setConcentrationCheck(null);
              }}
              className="px-1.5 py-0.5 rounded bg-black/30 hover:bg-red-700 text-[10px] font-bold uppercase cursor-pointer"
            >
              Drop
            </button>
          </div>
        )}

        {concentrationCheck && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg border border-red-500 bg-red-950/70 text-xs text-white shadow-lg">
            <span className="font-bold">
              Concentration Save ({concentrationCheck.spellName}) — DC {concentrationCheck.dc}
              {concentrationCheck.rolled !== undefined && (
                <span className={concentrationCheck.passed ? ' text-emerald-300 ml-1.5' : ' text-red-300 ml-1.5'}>
                  • Rolled {concentrationCheck.rolled} ({concentrationCheck.passed ? 'PASSED ✓' : 'FAILED ✕'})
                </span>
              )}
            </span>
            {concentrationCheck.rolled === undefined ? (
              <button
                onClick={() => {
                  const conSave = computed.saves.con.total;
                  const rolled = onRoll({
                    label: `Concentration Save (${concentrationCheck.spellName}, DC ${concentrationCheck.dc})`,
                    formula: `1d20${formatSigned(conSave)}`,
                    rollType: 'save',
                    characterName: character.name
                  });
                  const passed = rolled >= concentrationCheck.dc;
                  setConcentrationCheck({ ...concentrationCheck, rolled, passed });
                  if (!passed) {
                    onChange({ ...character, concentratingOn: null });
                  }
                }}
                className="ddb-roll-pill px-2.5 py-0.5 text-[11px]"
              >
                Roll CON {formatSigned(computed.saves.con.total)}
              </button>
            ) : (
              <button
                onClick={() => setConcentrationCheck(null)}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] font-bold uppercase cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        )}
      </div>

      {/* TOP STRIP: 6 ABILITIES + PB + SPEED + INSPIRATION + INIT + AC + HP */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* 6 Framed Ability Score Boxes (Stavros Style) */}
        <div className={`${mobileSection === 'abilities' ? 'grid' : 'hidden'} lg:grid xl:col-span-5 grid-cols-2 sm:grid-cols-6 gap-2`}>
          {ABILITIES.map((ab) => {
            const c = computed.abilities[ab.key];
            return (
              <div
                key={ab.key}
                className="ddb-sheet-card relative rounded-xl px-2 pt-2 pb-2.5 flex flex-col items-center justify-between text-center"
              >
                <button
                  onClick={() =>
                    setDrawer({
                      title: `${ab.label} (${c.total})`,
                      subtitle: `Modifier: ${formatSigned(c.modifier)}`,
                      breakdown: c.breakdown,
                      totalLabel: `${ab.label} Score`,
                      totalValue: c.total,
                      overrideValue: character.abilityOverrides?.[ab.key] ?? null,
                      onOverrideChange: (val) =>
                        onChange({
                          ...character,
                          abilityOverrides: { ...character.abilityOverrides, [ab.key]: val }
                        })
                    })
                  }
                  className="absolute top-1 right-1 text-slate-400 hover:text-sky-400 cursor-pointer"
                  title="Inspect / Override"
                >
                  <Info className="w-3 h-3" />
                </button>
                <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide text-slate-300 pr-3 truncate max-w-full">
                  {ab.label}
                </div>
                <button
                  onClick={() =>
                    onRoll({
                      label: `${ab.label} Check`,
                      formula: `1d20${formatSigned(c.modifier)}`,
                      rollType: 'check',
                      characterName: character.name
                    })
                  }
                  className="ddb-roll-pill my-1.5 px-3 py-1 text-xl w-full"
                  title={`Roll ${ab.label} check`}
                >
                  {formatSigned(c.modifier)}
                </button>
                <div className="text-xs font-extrabold px-3 py-0.5 rounded-full bg-[#0e1319] border border-slate-500 text-slate-200">
                  {c.total}
                </div>
              </div>
            );
          })}
        </div>

        {/* Combat Vitals Strip (Stavros Style) */}
        <div className={`${mobileSection === 'combat' ? 'grid' : 'hidden'} lg:grid xl:col-span-7 grid-cols-2 sm:grid-cols-6 gap-2`}>
          {/* Proficiency Bonus */}
          <div className="ddb-sheet-card rounded-xl p-2 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-bold uppercase text-slate-400">Proficiency</span>
            <span className="text-2xl font-extrabold text-white my-0.5">+{computed.proficiencyBonus}</span>
            <span className="text-[10px] font-bold uppercase text-slate-400">Bonus</span>
          </div>

          {/* Walking Speed */}
          <button
            onClick={() =>
              setDrawer({
                title: 'Walking Speed',
                breakdown: computed.speed.breakdown,
                totalValue: `${computed.speed.total} ft.`,
                overrideValue: character.speedOverride ?? null,
                onOverrideChange: (val) => onChange({ ...character, speedOverride: val })
              })
            }
            className="ddb-sheet-card rounded-xl p-2 flex flex-col items-center justify-center text-center hover:border-sky-400 cursor-pointer"
          >
            <span className="text-[10px] font-bold uppercase text-slate-400">Walking</span>
            <span className="text-2xl font-extrabold text-white my-0.5">{computed.speed.total}<span className="text-xs font-semibold text-slate-300">ft.</span></span>
            <span className="text-[10px] font-bold uppercase text-slate-400">Speed</span>
          </button>

          {/* Initiative + Heroic Inspiration */}
          <div className="ddb-sheet-card rounded-xl p-2 flex flex-col items-center justify-center text-center relative">
            <button
              onClick={() =>
                setDrawer({
                  title: 'Initiative',
                  breakdown: computed.initiative.breakdown,
                  totalValue: formatSigned(computed.initiative.total),
                  overrideValue: character.initiativeOverride ?? null,
                  onOverrideChange: (val) => onChange({ ...character, initiativeOverride: val })
                })
              }
              className="absolute top-1 right-1 text-slate-400 hover:text-sky-400 cursor-pointer"
            >
              <Info className="w-3 h-3" />
            </button>
            <span className="text-[10px] font-bold uppercase text-slate-400">Initiative</span>
            <button
              onClick={() =>
                onRoll({
                  label: 'Initiative',
                  formula: `1d20${formatSigned(computed.initiative.total)}`,
                  rollType: 'initiative',
                  characterName: character.name
                })
              }
              className="ddb-roll-pill mt-1 px-3 py-0.5 text-lg"
            >
              {formatSigned(computed.initiative.total)}
            </button>
            <button
              onClick={() => onChange({ ...character, heroicInspiration: !character.heroicInspiration })}
              className={`mt-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded cursor-pointer ${
                character.heroicInspiration ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400 border border-slate-600'
              }`}
            >
              {character.heroicInspiration ? '★ Inspired' : 'Heroic Insp.'}
            </button>
          </div>

          {/* Armor Class Shield */}
          <button
            onClick={() =>
              setDrawer({
                title: 'Armor Class',
                subtitle: computed.ac.formulaLabel,
                breakdown: computed.ac.breakdown,
                totalValue: computed.ac.total,
                overrideValue: character.acOverride ?? null,
                onOverrideChange: (val) => onChange({ ...character, acOverride: val })
              })
            }
            className="ddb-sheet-card rounded-xl p-2 flex flex-col items-center justify-center text-center hover:border-amber-400 cursor-pointer border-slate-400"
          >
            <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
              <Shield className="w-3 h-3 text-amber-400" /> Armor
            </span>
            <span className="text-2xl font-extrabold text-white my-0.5">{computed.ac.total}</span>
            <span className="text-[10px] font-bold uppercase text-slate-400">Class</span>
          </button>

          {/* Hit Points Widget (Stavros stacked HEAL/DAMAGE + CURRENT/MAX/TEMP) */}
          <div className="ddb-sheet-card col-span-2 rounded-xl p-2.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1 w-16 shrink-0">
                <button
                  onClick={() => applyHpChange('heal')}
                  className="py-0.5 rounded border border-emerald-500/70 bg-emerald-950/60 hover:bg-emerald-600 text-emerald-300 hover:text-white text-[10px] font-extrabold uppercase cursor-pointer"
                >
                  Heal
                </button>
                <input
                  type="number"
                  min={0}
                  value={hpDelta}
                  onChange={(e) => setHpDelta(e.target.value)}
                  placeholder="0"
                  className="w-full px-1 py-0.5 rounded border border-slate-600 bg-[#0e1319] text-center text-xs font-bold text-white"
                />
                <button
                  onClick={() => applyHpChange('damage')}
                  className="py-0.5 rounded border border-red-500/70 bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white text-[10px] font-extrabold uppercase cursor-pointer"
                >
                  Damage
                </button>
              </div>

              <div className="flex-1 flex flex-col items-center">
                <div className="flex items-baseline gap-2 text-center">
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Current</div>
                    <div className="text-2xl font-extrabold text-white">{character.hpCurrent}</div>
                  </div>
                  <span className="text-slate-500 text-lg">/</span>
                  <button
                    onClick={() =>
                      setDrawer({
                        title: 'Hit Points Breakdown',
                        breakdown: computed.maxHp.breakdown,
                        totalValue: computed.maxHp.total,
                        overrideValue: character.hpMaxOverride ?? null,
                        onOverrideChange: (val) => onChange({ ...character, hpMaxOverride: val })
                      })
                    }
                    className="cursor-pointer hover:text-sky-400"
                  >
                    <div className="text-[9px] font-bold uppercase text-slate-400">Max</div>
                    <div className="text-2xl font-extrabold text-slate-200">{computed.maxHp.total}</div>
                  </button>
                  <div className="pl-1">
                    <div className="text-[9px] font-bold uppercase text-sky-400">Temp</div>
                    <input
                      type="number"
                      min={0}
                      value={character.hpTemp}
                      onChange={(e) => onChange({ ...character, hpTemp: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      className="w-11 px-1 py-0.5 rounded border border-slate-600 bg-[#0e1319] text-center text-sm font-bold text-sky-300"
                    />
                  </div>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">Hit Points</div>
              </div>
            </div>

            {character.hpCurrent === 0 && (
              <div className="pt-1.5 border-t border-red-500/40 space-y-1.5 text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-red-400 flex items-center gap-1 uppercase">
                    <Skull className="w-3 h-3" /> Death Saves
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        const roll = onRoll({
                          label: 'Death Saving Throw',
                          formula: '1d20',
                          rollType: 'deathSave',
                          characterName: character.name
                        });
                        if (roll === 20) {
                          onChange({ ...character, hpCurrent: 1, deathSaves: { successes: 0, failures: 0 } });
                        } else if (roll >= 10) {
                          onChange({
                            ...character,
                            deathSaves: { ...character.deathSaves, successes: Math.min(3, character.deathSaves.successes + 1) }
                          });
                        } else {
                          const add = roll === 1 ? 2 : 1;
                          onChange({
                            ...character,
                            deathSaves: { ...character.deathSaves, failures: Math.min(3, character.deathSaves.failures + add) }
                          });
                        }
                      }}
                      className="ddb-roll-pill px-2 py-0.5 text-[10px] border-red-500 text-red-200"
                    >
                      Roll
                    </button>
                    <button
                      onClick={() => onChange({ ...character, deathSaves: { successes: 3, failures: 0 } })}
                      className="px-1.5 py-0.5 rounded bg-emerald-900/60 border border-emerald-500/50 text-emerald-200 font-bold uppercase cursor-pointer"
                      title="Mark Stabilized"
                    >
                      Stabilize
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-emerald-400 font-bold">S:</span>
                    {[1, 2, 3].map((pip) => (
                      <button
                        key={`s-${pip}`}
                        onClick={() =>
                          onChange({
                            ...character,
                            deathSaves: {
                              ...character.deathSaves,
                              successes: character.deathSaves.successes === pip ? pip - 1 : pip
                            }
                          })
                        }
                        className={`w-3 h-3 rounded-full border cursor-pointer ${
                          character.deathSaves.successes >= pip
                            ? 'bg-emerald-400 border-emerald-300'
                            : 'border-slate-500'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-red-400 font-bold">F:</span>
                    {[1, 2, 3].map((pip) => (
                      <button
                        key={`f-${pip}`}
                        onClick={() =>
                          onChange({
                            ...character,
                            deathSaves: {
                              ...character.deathSaves,
                              failures: character.deathSaves.failures === pip ? pip - 1 : pip
                            }
                          })
                        }
                        className={`w-3 h-3 rounded-full border cursor-pointer ${
                          character.deathSaves.failures >= pip ? 'bg-red-500 border-red-400' : 'border-slate-500'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CONDITIONS & CONCENTRATION BAR */}
      <div className={`ddb-sheet-card ${mobileSection === 'combat' ? 'flex' : 'hidden'} lg:flex rounded-xl px-3 py-2 flex-wrap items-center justify-between gap-2 text-xs`}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mr-1">Conditions:</span>
          {STANDARD_CONDITIONS.map((cond) => {
            const active = character.activeConditions.includes(cond);
            return (
              <button
                key={cond}
                onClick={() => toggleCondition(cond)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)] hover:text-[var(--ddb-text)]'
                }`}
              >
                {cond}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {character.concentratingOn && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-bold">
              <Zap className="w-3 h-3" /> Concentrating: {character.concentratingOn}
              <button
                onClick={() => onChange({ ...character, concentratingOn: null })}
                className="ml-1 hover:opacity-75 cursor-pointer"
              >
                ×
              </button>
            </span>
          )}
          <label className="flex items-center gap-1.5 text-[11px] font-bold">
            Exhaustion:
            <select
              value={character.exhaustion}
              onChange={(e) => onChange({ ...character, exhaustion: parseInt(e.target.value, 10) })}
              className="px-1.5 py-0.5 rounded border text-xs font-bold"
              style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* MAIN 3-COLUMN D&D BEYOND SHEET */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: SAVING THROWS + SENSES + PROFICIENCIES */}
        <div className={`${mobileSection === 'abilities' ? 'block' : 'hidden'} lg:block lg:col-span-3 space-y-4`}>
          {/* Saving Throws (Stavros Rounded Interactive Pills) */}
          <div className="ddb-sheet-card rounded-xl p-3.5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {ABILITIES.map((ab) => {
                const sv = computed.saves[ab.key];
                return (
                  <div
                    key={ab.key}
                    className="flex items-center justify-between pl-2 pr-1 py-1 rounded-full border border-slate-600 bg-[#10161d] text-xs"
                  >
                    <button
                      onClick={() => setInspectorTarget({ kind: 'save', abilityKey: ab.key })}
                      className="flex items-center gap-1.5 cursor-pointer hover:text-sky-300"
                      title="Inspect / Customize Save"
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full border ${
                          sv.proficient ? 'bg-slate-100 border-slate-100' : 'border-slate-500'
                        }`}
                      />
                      <span className="font-bold text-slate-200">{ab.short}</span>
                    </button>
                    <button
                      onClick={() =>
                        onRoll({
                          label: `${ab.label} Saving Throw`,
                          formula: `1d20${formatSigned(sv.total)}`,
                          rollType: 'save',
                          characterName: character.name
                        })
                      }
                      onContextMenu={(e) =>
                        openRollMenu(
                          e,
                          {
                            label: `${ab.label} Saving Throw`,
                            formula: `1d20${formatSigned(sv.total)}`,
                            rollType: 'save',
                            characterName: character.name
                          },
                          () => setInspectorTarget({ kind: 'save', abilityKey: ab.key })
                        )
                      }
                      className="ddb-roll-pill rounded-full px-2.5 py-0.5 text-xs"
                      title="Left-click: Roll • Right-click: Adv / Disadv"
                    >
                      {formatSigned(sv.total)}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1">
              Saving Throws
            </div>
          </div>

          {/* Senses (Stavros Oval Badges) */}
          <div className="ddb-sheet-card rounded-xl p-3.5 space-y-2">
            {[
              ['PASSIVE PERCEPTION', computed.passives.perception],
              ['PASSIVE INVESTIGATION', computed.passives.investigation],
              ['PASSIVE INSIGHT', computed.passives.insight]
            ].map(([label, val]) => (
              <div
                key={label as string}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-full border border-slate-600 bg-[#10161d] text-xs"
              >
                <span className="w-7 h-7 rounded-full border border-slate-500 bg-[#18212b] flex items-center justify-center font-extrabold text-sm text-white shrink-0">
                  {val}
                </span>
                <span className="text-[10px] font-bold tracking-wider text-slate-300">{label}</span>
              </div>
            ))}
            {computed.defenses.senses.length > 0 && (
              <div className="text-center text-xs font-semibold text-slate-300 pt-1 space-y-0.5">
                {computed.defenses.senses.map((s) => (
                  <div key={s}>{s}</div>
                ))}
              </div>
            )}
            <div className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1 flex items-center justify-center gap-1">
              <Eye className="w-3 h-3" /> Senses
            </div>
          </div>

          {/* Proficiencies & Training */}
          <div className="ddb-sheet-card rounded-xl p-3.5 space-y-2.5 text-xs">
            <div>
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Armor</div>
              <div className="text-slate-200">{character.armorProficiencies.join(', ') || 'None'}</div>
            </div>
            <div className="border-t border-slate-700/70 pt-2">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Weapons</div>
              <div className="text-slate-200">{character.weaponProficiencies.join(', ') || 'None'}</div>
            </div>
            <div className="border-t border-slate-700/70 pt-2">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Tools</div>
              <div className="text-slate-200">{character.toolProficiencies.join(', ') || 'None'}</div>
            </div>
            <div className="border-t border-slate-700/70 pt-2">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Languages</div>
              <div className="text-slate-200">{character.languages.join(', ') || 'Common'}</div>
            </div>
            <div className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1">
              Proficiencies &amp; Training
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN: ALL 18 SKILLS (Stavros Dark Card + Pill Buttons) */}
        <div
          className={`ddb-sheet-card ${mobileSection === 'abilities' ? 'block' : 'hidden'} lg:block lg:col-span-3 rounded-xl p-3.5 space-y-1`}
        >
          <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-700 text-[10px] font-bold uppercase text-slate-400">
            <div className="flex items-center gap-2">
              <span>Prof</span>
              <span>Mod</span>
              <span>Skill</span>
            </div>
            <span>Bonus</span>
          </div>
          {SKILLS.map((sk) => {
            const c = computed.skills[sk.key];
            return (
              <div
                key={sk.key}
                className="flex items-center justify-between py-1 px-1 rounded hover:bg-white/5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    onClick={() => cycleSkillProf(sk.key)}
                    title={`Proficiency: ${c.proficiency} (click to cycle)`}
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center text-[8px] font-black shrink-0 cursor-pointer ${
                      c.proficiency === 'expertise'
                        ? 'bg-amber-400 border-amber-400 text-slate-950'
                        : c.proficiency === 'proficient'
                          ? 'bg-slate-100 border-slate-100 text-slate-950'
                          : c.proficiency === 'half'
                            ? 'bg-sky-500/40 border-sky-400 text-sky-200'
                            : 'border-slate-500'
                    }`}
                  >
                    {c.proficiency === 'expertise' ? 'E' : c.proficiency === 'half' ? '½' : ''}
                  </button>
                  <span className="text-[10px] font-bold uppercase text-slate-400 w-7">
                    {sk.ability}
                  </span>
                  <button
                    onClick={() => setInspectorTarget({ kind: 'skill', skillKey: sk.key })}
                    className="truncate font-medium text-slate-100 hover:text-sky-300 cursor-pointer text-left"
                    title="Inspect / Customize Skill"
                  >
                    {sk.label}
                  </button>
                </div>
                <button
                  onClick={() =>
                    onRoll({
                      label: `${sk.label} (${sk.ability.toUpperCase()})`,
                      formula: `1d20${formatSigned(c.total)}`,
                      rollType: 'check',
                      characterName: character.name
                    })
                  }
                  onContextMenu={(e) =>
                    openRollMenu(
                      e,
                      {
                        label: `${sk.label} (${sk.ability.toUpperCase()})`,
                        formula: `1d20${formatSigned(c.total)}`,
                        rollType: 'check',
                        characterName: character.name
                      },
                      () => setInspectorTarget({ kind: 'skill', skillKey: sk.key })
                    )
                  }
                  className="ddb-roll-pill px-2.5 py-0.5 text-xs min-w-[42px] shrink-0"
                  title="Left-click: Roll • Right-click: Adv / Disadv"
                >
                  {formatSigned(c.total)}
                </button>
              </div>
            );
          })}
          <div className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-2">
            Skills
          </div>
        </div>

        {/* RIGHT COLUMN: 7 TABBED PANELS (Stavros Dark Card) */}
        <div
          className={`ddb-sheet-card ${mobileSection !== 'abilities' ? 'block' : 'hidden'} lg:block lg:col-span-6 rounded-xl overflow-hidden`}
        >
          {/* Tab Strip */}
          <div
            className={`${mobileSection === 'more' ? 'flex' : 'hidden'} lg:flex flex-wrap items-center border-b border-slate-700 px-2 pt-1.5 gap-x-0.5`}
          >
            {(
              [
                ['actions', 'Actions'],
                ['spells', 'Spells'],
                ['inventory', 'Inventory'],
                ['features', 'Features & Traits'],
                ['description', 'Background'],
                ['notes', 'Notes'],
                ['extras', 'Extras']
              ] as [SheetTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-2 py-2 text-[10px] font-bold uppercase tracking-wide border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === id
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4">
            {/* TAB 1: ACTIONS */}
            {activeTab === 'actions' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', 'All'],
                        ['attack', 'Attacks'],
                        ['bonus', 'Bonus'],
                        ['reaction', 'Reaction'],
                        ['limited', 'Limited Use']
                      ] as const
                    ).map(([f, label]) => (
                      <button
                        key={f}
                        onClick={() => setActionFilter(f)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase cursor-pointer ${
                          actionFilter === f ? 'bg-[var(--ddb-red)] text-white' : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setInspectorTarget({ kind: 'customAction' })}
                    className="px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/40 hover:bg-amber-600 text-amber-200 hover:text-white text-[10px] font-bold uppercase cursor-pointer"
                  >
                    + Custom Action
                  </button>
                  <button
                    onClick={() => setShowAddResource((v) => !v)}
                    className="flex items-center gap-1 text-xs font-bold text-[var(--ddb-red)] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Resource
                  </button>
                </div>

                {/* Class Combat Automation Strip (Barbarian Rage, Rogue Sneak Attack, Paladin Smite, Monk Martial Arts, Warlock Invocations) */}
                {(classAuto.barbarianLevel > 0 ||
                  classAuto.rogueLevel > 0 ||
                  classAuto.paladinLevel > 0 ||
                  classAuto.monkLevel > 0 ||
                  classAuto.hasAgonizingBlast ||
                  classAuto.hasArmorOfShadows ||
                  classAuto.hasDevilsSight ||
                  classAuto.crimsonRiteDie ||
                  classAuto.flashOfGeniusBonus > 0) && (
                  <div className="rounded-xl border border-amber-500/35 bg-[#121923] p-3 space-y-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Class Combat Features
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {classAuto.barbarianLevel > 0 && (() => {
                        const raging = isCombatBuffActive(character, 'buff-rage');
                        return (
                          <button
                            onClick={() => {
                              let next = toggleCombatBuff(character, 'buff-rage');
                              if (!raging) {
                                next = {
                                  ...next,
                                  resources: next.resources.map((r) =>
                                    r.name.toLowerCase() === 'rage' && r.used < r.max ? { ...r, used: r.used + 1 } : r
                                  )
                                };
                              }
                              onChange(next);
                            }}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold uppercase tracking-wide cursor-pointer transition ${
                              raging
                                ? 'bg-red-600 border-red-400 text-white shadow-md'
                                : 'bg-red-950/50 border-red-500/50 text-red-200 hover:bg-red-700 hover:text-white'
                            }`}
                          >
                            {raging ? `Raging ON (+${classAuto.rageDamage} DMG • B/P/S Res)` : `Enter Rage (+${classAuto.rageDamage} STR DMG)`}
                          </button>
                        );
                      })()}

                      {classAuto.sneakAttackDice && (
                        <button
                          onClick={() =>
                            onRoll({
                              label: `Sneak Attack (Rogue ${classAuto.rogueLevel})`,
                              formula: classAuto.sneakAttackDice!,
                              rollType: 'damage',
                              damageType: 'Weapon',
                              characterName: character.name
                            })
                          }
                          className="ddb-roll-pill px-3 py-1.5 text-xs border-purple-400/70 text-purple-200"
                        >
                          Sneak Attack {classAuto.sneakAttackDice}
                        </button>
                      )}

                      {classAuto.paladinLevel > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-950/30">
                          <span className="text-[10px] font-extrabold uppercase text-amber-300">Divine Smite</span>
                          <select
                            value={smiteSlotLevel}
                            onChange={(e) => setSmiteSlotLevel(parseInt(e.target.value, 10))}
                            className="px-1.5 py-0.5 rounded bg-[#0d1218] border border-slate-600 text-[11px] font-bold text-white"
                          >
                            {[1, 2, 3, 4, 5].map((lvl) => (
                              <option key={lvl} value={lvl}>Slot {lvl}</option>
                            ))}
                          </select>
                          <label className="flex items-center gap-1 text-[10px] text-amber-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={smiteVsUndead}
                              onChange={(e) => setSmiteVsUndead(e.target.checked)}
                              className="accent-amber-400"
                            />
                            Undead/Fiend
                          </label>
                          <button
                            onClick={() => {
                              const dice = getPaladinSmiteDice(smiteSlotLevel, smiteVsUndead);
                              onRoll({
                                label: `Divine Smite (Lvl ${smiteSlotLevel}${smiteVsUndead ? ' vs Undead/Fiend' : ''})`,
                                formula: dice,
                                rollType: 'damage',
                                damageType: 'Radiant',
                                characterName: character.name
                              });
                            }}
                            className="ddb-roll-pill px-2.5 py-1 text-[11px] border-amber-400 text-amber-200"
                          >
                            Roll {getPaladinSmiteDice(smiteSlotLevel, smiteVsUndead)} Radiant
                          </button>
                        </div>
                      )}

                      {classAuto.martialArtsDie && (
                        <button
                          onClick={() => {
                            const unarmed = computed.attacks.find((a) => a.id === 'builtin-unarmed');
                            const dmgMod = unarmed ? unarmed.damageBonus : computed.abilities.dex.modifier;
                            onRoll({
                              label: `Martial Arts Strike (Monk ${classAuto.monkLevel})`,
                              formula: `${classAuto.martialArtsDie}${dmgMod !== 0 ? formatSigned(dmgMod) : ''}`,
                              rollType: 'damage',
                              damageType: 'Bludgeoning',
                              characterName: character.name
                            });
                          }}
                          className="ddb-roll-pill px-3 py-1.5 text-xs border-sky-400/70 text-sky-200"
                        >
                          Martial Arts ({classAuto.martialArtsDie})
                        </button>
                      )}

                      {(classAuto.hasAgonizingBlast || classAuto.hasArmorOfShadows || classAuto.hasDevilsSight) && (
                        <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                          {classAuto.hasAgonizingBlast && (
                            <span className="px-2 py-1 rounded bg-purple-950/70 border border-purple-500/50 text-purple-200">
                              Agonizing Blast (+{classAuto.agonizingBlastMod} CHA/beam)
                            </span>
                          )}
                          {classAuto.hasArmorOfShadows && (
                            <span className="px-2 py-1 rounded bg-sky-950/70 border border-sky-500/50 text-sky-200">
                              Armor of Shadows (13+DEX)
                            </span>
                          )}
                          {classAuto.hasDevilsSight && (
                            <span className="px-2 py-1 rounded bg-indigo-950/70 border border-indigo-500/50 text-indigo-200">
                              Devil&apos;s Sight 120 ft.
                            </span>
                          )}
                        </div>
                      )}

                      {classAuto.crimsonRiteDie && (
                        <button
                          onClick={() =>
                            onRoll({
                              label: `Crimson Rite (Blood Hunter ${classAuto.bloodHunterLevel})`,
                              formula: classAuto.crimsonRiteDie!,
                              rollType: 'damage',
                              damageType: 'Crimson Rite',
                              characterName: character.name
                            })
                          }
                          className="ddb-roll-pill px-3 py-1.5 text-xs border-red-400/70 text-red-200"
                        >
                          Crimson Rite +{classAuto.crimsonRiteDie}
                        </button>
                      )}

                      {classAuto.flashOfGeniusBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-sky-950/70 border border-sky-500/50 text-sky-200 text-[10px] font-extrabold uppercase">
                          Flash of Genius (Reaction +{classAuto.flashOfGeniusBonus} to Check/Save)
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Attacks Table */}
                {(actionFilter === 'all' || actionFilter === 'attack') && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)] flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5" /> Attacks & Weapon Actions
                    </div>
                    {/* Mobile Touch Attack Cards (< sm) */}
                    <div className="sm:hidden space-y-2">
                      {computed.attacks.map((atk) => (
                        <div
                          key={atk.id}
                          className="p-3 rounded-xl border space-y-2"
                          style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-bold text-sm">
                              {atk.name} {atk.isMagical && <span className="text-purple-500">✦</span>}
                            </div>
                            <span className="text-[11px] text-[var(--ddb-text-muted)]">{atk.range}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              onClick={() =>
                                onRoll({
                                  label: `${atk.name} (To Hit)`,
                                  formula: `1d20${formatSigned(atk.toHit)}`,
                                  rollType: 'attack',
                                  characterName: character.name
                                })
                              }
                              className="py-2 rounded-lg border font-extrabold text-xs font-mono bg-[var(--ddb-surface)] active:bg-[var(--ddb-red)] active:text-white cursor-pointer"
                              style={{ borderColor: 'var(--ddb-border)' }}
                            >
                              Hit {formatSigned(atk.toHit)}
                            </button>
                            <button
                              onClick={() =>
                                onRoll({
                                  label: `${atk.name} Damage`,
                                  formula: `${atk.damageDice}${atk.damageBonus >= 0 ? `+${atk.damageBonus}` : atk.damageBonus}`,
                                  rollType: 'damage',
                                  damageType: atk.damageType,
                                  characterName: character.name
                                })
                              }
                              className="py-2 rounded-lg border font-extrabold text-xs font-mono bg-[var(--ddb-surface)] active:bg-[var(--ddb-red)] active:text-white cursor-pointer"
                              style={{ borderColor: 'var(--ddb-border)' }}
                            >
                              {atk.damageDice}
                              {atk.damageBonus !== 0 ? formatSigned(atk.damageBonus) : ''}
                            </button>
                            <button
                              onClick={() =>
                                onRoll({
                                  label: `${atk.name} CRIT Damage`,
                                  formula: `${atk.damageDice}${atk.damageBonus >= 0 ? `+${atk.damageBonus}` : atk.damageBonus}`,
                                  rollType: 'damage',
                                  damageType: atk.damageType,
                                  isCrit: true,
                                  characterName: character.name
                                })
                              }
                              className="py-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-xs cursor-pointer"
                            >
                              CRIT
                            </button>
                          </div>
                          <div className="text-[11px] text-[var(--ddb-text-muted)]">
                            {atk.damageType}
                            {atk.properties.length > 0 && ` • ${atk.properties.join(', ')}`}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Attacks Table (sm+) */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[10px] uppercase text-[var(--ddb-text-muted)] border-b" style={{ borderColor: 'var(--ddb-border)' }}>
                            <th className="text-left py-1.5">Attack</th>
                            <th className="text-left py-1.5">Range</th>
                            <th className="text-center py-1.5">Hit / DC</th>
                            <th className="text-center py-1.5">Damage</th>
                            <th className="text-left py-1.5">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--ddb-border)' }}>
                          {computed.attacks.map((atk) => (
                            <tr key={atk.id} className="hover:bg-white/5 border-b border-slate-700/60">
                              <td className="py-2.5 pr-2 font-bold">
                                <button
                                  onClick={() => setInspectorTarget({ kind: 'attack', attack: atk })}
                                  className="text-left hover:underline cursor-pointer"
                                  title="Inspect Weapon & Mastery"
                                >
                                  <span className={atk.isMagical ? 'text-sky-400' : 'text-slate-100'}>
                                    {atk.name}
                                  </span>
                                  {atk.isMagical && <span className="text-purple-400 ml-1">✦</span>}
                                  {(() => {
                                    const mastery = getWeaponMasteryForName(atk.name);
                                    return mastery ? (
                                      <span className="ml-1.5 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300">
                                        {mastery.mastery}
                                      </span>
                                    ) : null;
                                  })()}
                                </button>
                              </td>
                              <td className="py-2.5 pr-2 text-slate-300">{atk.range}</td>
                              <td className="py-2.5 px-1 text-center">
                                <button
                                  onClick={() =>
                                    onRoll({
                                      label: `${atk.name} (To Hit)`,
                                      formula: `1d20${formatSigned(atk.toHit)}`,
                                      rollType: 'attack',
                                      characterName: character.name
                                    })
                                  }
                                  onContextMenu={(e) =>
                                    openRollMenu(
                                      e,
                                      {
                                        label: `${atk.name} (To Hit)`,
                                        formula: `1d20${formatSigned(atk.toHit)}`,
                                        rollType: 'attack',
                                        characterName: character.name
                                      },
                                      () => setInspectorTarget({ kind: 'attack', attack: atk })
                                    )
                                  }
                                  className="ddb-roll-pill px-3 py-1 text-xs min-w-[44px]"
                                  title="Left-click: Roll • Right-click: Adv / Disadv"
                                >
                                  {formatSigned(atk.toHit)}
                                </button>
                              </td>
                              <td className="py-2.5 px-1 text-center">
                                <div className="inline-flex flex-wrap items-center justify-center gap-1">
                                  <button
                                    onClick={() =>
                                      onRoll({
                                        label: `${atk.name} Damage`,
                                        formula: `${atk.damageDice}${atk.damageBonus >= 0 ? `+${atk.damageBonus}` : atk.damageBonus}`,
                                        rollType: 'damage',
                                        damageType: atk.damageType,
                                        characterName: character.name
                                      })
                                    }
                                    className="ddb-roll-pill px-2.5 py-1 text-xs"
                                  >
                                    {atk.damageDice}
                                    {atk.damageBonus !== 0 ? formatSigned(atk.damageBonus) : ''}
                                  </button>
                                  {atk.sourceItem?.versatileDice && (
                                    <button
                                      onClick={() =>
                                        onRoll({
                                          label: `${atk.name} (2H Versatile)`,
                                          formula: `${atk.sourceItem?.versatileDice}${atk.damageBonus >= 0 ? `+${atk.damageBonus}` : atk.damageBonus}`,
                                          rollType: 'damage',
                                          damageType: atk.damageType,
                                          characterName: character.name
                                        })
                                      }
                                      className="ddb-roll-pill px-2 py-1 text-[11px] border-sky-500/60"
                                      title="Versatile (Two-Handed) Damage"
                                    >
                                      {atk.sourceItem.versatileDice}
                                      {atk.damageBonus !== 0 ? formatSigned(atk.damageBonus) : ''}
                                    </button>
                                  )}
                                  <button
                                    onClick={() =>
                                      onRoll({
                                        label: `${atk.name} CRIT Damage`,
                                        formula: `${atk.damageDice}${atk.damageBonus >= 0 ? `+${atk.damageBonus}` : atk.damageBonus}`,
                                        rollType: 'damage',
                                        damageType: atk.damageType,
                                        isCrit: true,
                                        characterName: character.name
                                      })
                                    }
                                    className="px-1.5 py-1 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-[10px] hover:bg-amber-500 hover:text-slate-950 cursor-pointer"
                                    title="Roll Critical Hit Damage (Double Dice)"
                                  >
                                    CRIT
                                  </button>
                                </div>
                              </td>
                              <td className="py-2.5 pl-2 text-[11px] text-slate-400">
                                {atk.damageType} • {atk.properties.slice(0, 3).join(', ')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Custom Actions (+ Custom Action) */}
                {(() => {
                  const filteredCustom = (character.customActions || []).filter((ca) => {
                    if (actionFilter === 'all') return true;
                    if (actionFilter === 'attack') return ca.activation === 'action';
                    if (actionFilter === 'bonus') return ca.activation === 'bonus';
                    if (actionFilter === 'reaction') return ca.activation === 'reaction';
                    return false;
                  });
                  if (filteredCustom.length === 0) return null;
                  return (
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" /> Custom Actions
                      </div>
                      <div className="space-y-1.5">
                        {filteredCustom.map((ca) => {
                          const abMod =
                            ca.ability && ca.ability !== 'none'
                              ? computed.abilities[ca.ability]?.modifier ?? 0
                              : 0;
                          const hitBonus =
                            abMod + (ca.proficient ? computed.proficiencyBonus : 0) + (ca.toHitBonus || 0);
                          const dmgBonus = abMod + (ca.damageBonus || 0);
                          const dmgFormula = ca.damageDice
                            ? `${ca.damageDice}${dmgBonus !== 0 ? formatSigned(dmgBonus) : ''}`
                            : '';
                          return (
                            <div
                              key={ca.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-700/80 bg-[#121821] text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-100">{ca.name}</span>
                                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700">
                                    {ca.activation}
                                  </span>
                                  {ca.range && (
                                    <span className="text-[10px] text-slate-400">{ca.range}</span>
                                  )}
                                </div>
                                {ca.description && (
                                  <div className="text-[11px] text-slate-400 mt-0.5">{ca.description}</div>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {ca.attackType !== 'none' && ca.attackType !== 'save' && (
                                  <button
                                    onClick={() =>
                                      onRoll({
                                        label: `${ca.name} (To Hit)`,
                                        formula: `1d20${formatSigned(hitBonus)}`,
                                        rollType: 'attack',
                                        characterName: character.name
                                      })
                                    }
                                    className="ddb-roll-pill px-2.5 py-1 text-[11px]"
                                  >
                                    Hit {formatSigned(hitBonus)}
                                  </button>
                                )}
                                {ca.saveAbility && (
                                  <span className="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200">
                                    {ca.saveAbility.toUpperCase()} DC {ca.saveDc || 8 + abMod + computed.proficiencyBonus}
                                  </span>
                                )}
                                {dmgFormula && (
                                  <button
                                    onClick={() =>
                                      onRoll({
                                        label: `${ca.name} Damage`,
                                        formula: dmgFormula,
                                        rollType: (ca.damageType || '').toLowerCase() === 'healing' ? 'healing' : 'damage',
                                        damageType: ca.damageType || 'Damage',
                                        characterName: character.name
                                      })
                                    }
                                    className="ddb-roll-pill px-2.5 py-1 text-[11px]"
                                  >
                                    {dmgFormula} {ca.damageType || ''}
                                  </button>
                                )}
                                {!readOnly && (
                                  <button
                                    onClick={() =>
                                      onChange({
                                        ...character,
                                        customActions: (character.customActions || []).filter((x) => x.id !== ca.id)
                                      })
                                    }
                                    className="p-1 rounded text-slate-500 hover:text-red-400 cursor-pointer"
                                    title="Remove custom action"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Auto-Mirrored Combat Spells (Attack, Bonus Action & Reaction Spells right inside Actions!) */}
                {(() => {
                  const combatSpells = character.spells.filter((sp) => {
                    const ct = sp.castingTime.toLowerCase();
                    const isBonus = ct.includes('bonus');
                    const isReaction = ct.includes('reaction');
                    const isAtk = Boolean(sp.isAttack || sp.damageDice);
                    if (actionFilter === 'bonus') return isBonus;
                    if (actionFilter === 'reaction') return isReaction;
                    if (actionFilter === 'attack') return isAtk;
                    if (actionFilter === 'all') return isBonus || isReaction || isAtk;
                    return false;
                  });
                  if (combatSpells.length === 0) return null;
                  return (
                    <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                      <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
                        Combat Spells (Quick Cast)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {combatSpells.slice(0, 10).map((sp) => {
                          const up = computeUpcastEffect(sp, sp.level, computed.totalLevel);
                          return (
                            <div
                              key={sp.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-700/80 bg-[#121821] text-xs"
                            >
                              <button
                                onClick={() => setActiveSpellDrawer(sp)}
                                className="min-w-0 text-left cursor-pointer"
                              >
                                <div className="font-bold text-slate-100 truncate hover:text-amber-300">{sp.name}</div>
                                <div className="text-[10px] text-slate-400">
                                  {sp.castingTime} • {sp.range} {up.scaledDice ? `• ${up.scaledDice}` : ''}
                                </div>
                              </button>
                              <button
                                onClick={() => setActiveSpellDrawer(sp)}
                                className="px-2 py-1 rounded bg-[#bfa054] text-[#11161d] text-[10px] font-extrabold uppercase shrink-0 cursor-pointer"
                              >
                                Cast
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Standard 5e Combat Actions (Grapple / Shove / Opportunity Attack) */}
                {(actionFilter === 'all' || actionFilter === 'attack' || actionFilter === 'reaction') && (
                  <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Standard Combat Actions
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs">
                      <div className="px-2.5 py-2 rounded-lg border border-slate-700/70 bg-[#111720]">
                        <div className="font-bold text-slate-100">Grapple / Shove</div>
                        <div className="text-[10px] text-amber-300 font-semibold">
                          Save DC {8 + computed.abilities.str.modifier + computed.proficiencyBonus} (STR or DEX)
                        </div>
                      </div>
                      <div className="px-2.5 py-2 rounded-lg border border-slate-700/70 bg-[#111720]">
                        <div className="font-bold text-slate-100">Opportunity Attack</div>
                        <div className="text-[10px] text-slate-400">Reaction • 1 Melee Attack</div>
                      </div>
                      <div className="px-2.5 py-2 rounded-lg border border-slate-700/70 bg-[#111720]">
                        <div className="font-bold text-slate-100">Dodge / Disengage / Dash</div>
                        <div className="text-[10px] text-slate-400">1 Action • Standard Movement</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Limited-Use Resources */}
                {(actionFilter === 'all' || actionFilter === 'limited') && (
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)]">
                      Limited-Use Resources & Class Actions
                    </div>

                    {showAddResource && (
                      <div
                        className="p-3 rounded-lg border flex flex-wrap items-center gap-2 text-xs"
                        style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                      >
                        <input
                          value={newResName}
                          onChange={(e) => setNewResName(e.target.value)}
                          placeholder="Resource name (e.g. Action Surge)"
                          className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded border bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={newResMax}
                          onChange={(e) => setNewResMax(Math.max(1, parseInt(e.target.value, 10) || 1))}
                          className="w-16 px-2 py-1.5 rounded border bg-transparent text-center font-bold"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                        <select
                          value={newResReset}
                          onChange={(e) => setNewResReset(e.target.value as 'short' | 'long')}
                          className="px-2 py-1.5 rounded border"
                          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                        >
                          <option value="short">Short Rest</option>
                          <option value="long">Long Rest</option>
                        </select>
                        <button
                          onClick={() => {
                            if (!newResName.trim()) return;
                            onChange({
                              ...character,
                              resources: [
                                ...character.resources,
                                {
                                  id: uuidv4(),
                                  name: newResName.trim(),
                                  source: 'Custom',
                                  max: newResMax,
                                  used: 0,
                                  resetOn: newResReset
                                }
                              ]
                            });
                            setNewResName('');
                            setShowAddResource(false);
                          }}
                          className="px-3 py-1.5 rounded bg-[var(--ddb-red)] text-white font-bold uppercase cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    )}

                    {character.resources.length === 0 ? (
                      <p className="text-xs text-[var(--ddb-text-muted)]">No limited-use trackers yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {character.resources.map((res) => (
                          <div
                            key={res.id}
                            className="p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2"
                            style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                          >
                            <div>
                              <div className="font-bold text-xs">{res.name}</div>
                              <div className="text-[10px] text-[var(--ddb-text-muted)]">
                                {res.source} • Resets on {res.resetOn} rest
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {res.max <= 10 ? (
                                Array.from({ length: res.max }, (_, idx) => {
                                  const checked = idx < res.used;
                                  return (
                                    <button
                                      key={idx}
                                      onClick={() =>
                                        onChange({
                                          ...character,
                                          resources: character.resources.map((r) =>
                                            r.id === res.id ? { ...r, used: checked ? idx : idx + 1 } : r
                                          )
                                        })
                                      }
                                      className={`w-4 h-4 rounded border transition cursor-pointer ${
                                        checked ? 'bg-[var(--ddb-red)] border-[var(--ddb-red)]' : 'border-[var(--ddb-border-strong)]'
                                      }`}
                                    />
                                  );
                                })
                              ) : (
                                <div className="flex items-center gap-1 text-xs font-bold">
                                  <span>{res.max - res.used} / {res.max}</span>
                                  <button
                                    onClick={() =>
                                      onChange({
                                        ...character,
                                        resources: character.resources.map((r) =>
                                          r.id === res.id ? { ...r, used: Math.min(r.max, r.used + 1) } : r
                                        )
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded border cursor-pointer"
                                    style={{ borderColor: 'var(--ddb-border)' }}
                                  >
                                    -1
                                  </button>
                                </div>
                              )}
                              <button
                                onClick={() =>
                                  onChange({
                                    ...character,
                                    resources: character.resources.filter((r) => r.id !== res.id)
                                  })
                                }
                                className="text-[var(--ddb-text-muted)] hover:text-red-500 ml-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SPELLS (Exact D&D Beyond Layout — Screenshot 1) */}
            {activeTab === 'spells' && (() => {
              const spellLimits = getClassSpellLimits(character, computed);
              const primaryMod = computed.spellcasting.primaryAbility
                ? computed.abilities[computed.spellcasting.primaryAbility].modifier
                : 0;
              const presentLevels = Array.from(
                new Set([
                  ...(character.spells.some((s) => s.level === 0) ? [0] : []),
                  ...Object.keys(computed.spellcasting.spellSlots).map(Number),
                  ...character.spells.filter((s) => s.level > 0).map((s) => s.level)
                ])
              ).sort((a, b) => a - b);

              const q = spellSearch.trim().toLowerCase();
              const visibleSpells = character.spells.filter((sp) => {
                if (spellLevelFilter !== 'all' && sp.level !== spellLevelFilter) return false;
                if (spellConcOnly && !sp.concentration) return false;
                if (spellRitualOnly && !sp.ritual) return false;
                if (
                  q &&
                  !sp.name.toLowerCase().includes(q) &&
                  !sp.castingTime.toLowerCase().includes(q) &&
                  !(sp.damageType || '').toLowerCase().includes(q) &&
                  !sp.school.toLowerCase().includes(q)
                ) {
                  return false;
                }
                return true;
              });

              const ord = (l: number) =>
                l === 0 ? 'CANTRIP' : l === 1 ? '1ST' : l === 2 ? '2ND' : l === 3 ? '3RD' : `${l}TH`;

              return (
                <div className="space-y-4">
                  {/* Centered 3-Stat Spellcasting Header (MODIFIER | SPELL ATTACK | SAVE DC) */}
                  <div className="flex items-center justify-center gap-6 sm:gap-10 py-1 text-center">
                    <div>
                      <div className="text-base font-extrabold text-white">{formatSigned(primaryMod)}</div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Modifier</div>
                    </div>
                    <button
                      onClick={() =>
                        onRoll({
                          label: 'Spell Attack Roll',
                          formula: `1d20${formatSigned(computed.spellcasting.spellAttackBonus)}`,
                          rollType: 'attack',
                          characterName: character.name
                        })
                      }
                      className="cursor-pointer group"
                    >
                      <div className="text-base font-extrabold text-white group-hover:text-amber-300">
                        {formatSigned(computed.spellcasting.spellAttackBonus)}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Spell Attack</div>
                    </button>
                    <div>
                      <div className="text-base font-extrabold text-white">{computed.spellcasting.spellSaveDc}</div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Save DC</div>
                    </div>
                  </div>

                  {/* Search Bar + MANAGE SPELLS Button */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        value={spellSearch}
                        onChange={(e) => setSpellSearch(e.target.value)}
                        placeholder="Search Spell Names, Casting Times, Damage Types..."
                        className="w-full pl-9 pr-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <button
                      onClick={() => setShowAddSpell(true)}
                      className="px-3.5 py-2 rounded border border-slate-500 hover:border-amber-400 bg-[#182028] text-white text-[11px] font-extrabold uppercase tracking-wider cursor-pointer shrink-0"
                    >
                      Manage Spells ({spellLimits.preparedCount}/{spellLimits.maxPrepared})
                    </button>
                    <button
                      onClick={() => setInspectorTarget({ kind: 'customSpell' })}
                      className="px-3 py-2 rounded border border-amber-500/60 hover:border-amber-400 bg-amber-950/40 text-amber-200 text-[11px] font-extrabold uppercase tracking-wider cursor-pointer shrink-0"
                    >
                      + Custom Spell
                    </button>
                  </div>

                  {/* Level Filter Pills + Concentration & Ritual Toggles */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => setSpellLevelFilter('all')}
                      className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase cursor-pointer transition ${
                        spellLevelFilter === 'all'
                          ? 'bg-[#bfa054] text-[#11161d]'
                          : 'bg-[#1a222c] text-slate-300 border border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      All
                    </button>
                    {presentLevels.map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setSpellLevelFilter(lvl)}
                        className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase cursor-pointer transition ${
                          spellLevelFilter === lvl
                            ? 'bg-[#bfa054] text-[#11161d]'
                            : 'bg-[#1a222c] text-slate-300 border border-slate-700 hover:border-amber-400'
                        }`}
                      >
                        {ord(lvl)}
                      </button>
                    ))}
                    <button
                      onClick={() => setSpellConcOnly((v) => !v)}
                      title="Filter Concentration Spells"
                      className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                        spellConcOnly
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-[#1a222c] border-slate-700 text-slate-300'
                      }`}
                    >
                      C
                    </button>
                    <button
                      onClick={() => setSpellRitualOnly((v) => !v)}
                      title="Filter Ritual Spells"
                      className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                        spellRitualOnly
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-[#1a222c] border-slate-700 text-slate-300'
                      }`}
                    >
                      R
                    </button>
                  </div>

                  {/* Pact Magic Slot Bar (if Warlock) */}
                  {computed.spellcasting.pactSlots > 0 && (
                    <div className="px-3 py-2 rounded-lg border border-purple-500/40 bg-purple-950/30 flex items-center justify-between text-xs">
                      <span className="font-bold text-purple-300">
                        PACT MAGIC (Level {computed.spellcasting.pactSlotLevel} • Short Rest)
                      </span>
                      <div className="flex gap-1.5">
                        {Array.from({ length: computed.spellcasting.pactSlots }, (_, idx) => {
                          const expended = idx < character.pactSlotsUsed;
                          return (
                            <button
                              key={idx}
                              onClick={() =>
                                onChange({
                                  ...character,
                                  pactSlotsUsed: expended ? idx : idx + 1
                                })
                              }
                              className={`w-4 h-4 rounded-xs border cursor-pointer ${
                                expended ? 'bg-purple-500 border-purple-400' : 'border-purple-400 bg-[#0d1218]'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Grouped Spell Level Sections (Exact D&D Beyond Table) */}
                  {presentLevels
                    .filter((lvl) => spellLevelFilter === 'all' || spellLevelFilter === lvl)
                    .map((lvl) => {
                      const spellsAtLevel = visibleSpells
                        .filter((s) => s.level === lvl)
                        .sort((a, b) => a.name.localeCompare(b.name));
                      const maxSlots = lvl > 0 ? computed.spellcasting.spellSlots[lvl] || 0 : 0;
                      const usedSlots = lvl > 0 ? character.spellSlotsUsed?.[lvl] || 0 : 0;
                      if (spellsAtLevel.length === 0 && maxSlots === 0) return null;

                      return (
                        <div key={lvl} className="space-y-1.5">
                          {/* Level Header + Inline SLOTS Checkboxes */}
                          <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-[#d4b464]">
                              {lvl === 0 ? 'CANTRIPS' : `${ord(lvl)} LEVEL`}
                            </span>
                            {maxSlots > 0 && (
                              <div className="flex items-center gap-1.5">
                                {Array.from({ length: maxSlots }, (_, idx) => {
                                  const expended = idx < usedSlots;
                                  return (
                                    <button
                                      key={idx}
                                      onClick={() =>
                                        onChange({
                                          ...character,
                                          spellSlotsUsed: {
                                            ...character.spellSlotsUsed,
                                            [lvl]: expended ? idx : idx + 1
                                          }
                                        })
                                      }
                                      className={`w-4 h-4 rounded-xs border cursor-pointer ${
                                        expended
                                          ? 'bg-[#bfa054] border-[#d6b96d]'
                                          : 'border-slate-500 bg-[#0d1218] hover:border-amber-400'
                                      }`}
                                      title={expended ? 'Expended (click to restore)' : 'Available (click to expend)'}
                                    />
                                  );
                                })}
                                <span className="text-[10px] font-bold uppercase text-slate-400 ml-1">SLOTS</span>
                              </div>
                            )}
                          </div>

                          {spellsAtLevel.length === 0 ? (
                            <div className="text-[11px] text-slate-500 py-1 italic">
                              No {ord(lvl).toLowerCase()} level spells prepared.
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-800/80">
                              {/* Column Header Row (sm+) */}
                              <div className="hidden sm:grid grid-cols-12 gap-2 py-1 text-[9px] font-bold uppercase text-slate-400">
                                <div className="col-span-5 pl-12">Name</div>
                                <div className="col-span-1 text-center">Time</div>
                                <div className="col-span-2">Range</div>
                                <div className="col-span-1 text-center">Hit/DC</div>
                                <div className="col-span-3">Effect / Notes</div>
                              </div>

                              {spellsAtLevel.map((sp) => {
                                const up = computeUpcastEffect(sp, sp.level);
                                const shortTime = sp.castingTime
                                  .replace('1 Bonus Action', '1BA')
                                  .replace('1 Action', '1A')
                                  .replace('1 Reaction', '1R');

                                return (
                                  <div
                                    key={sp.id}
                                    className="py-2 grid grid-cols-12 items-center gap-2 text-xs hover:bg-white/[0.03] rounded px-1"
                                  >
                                    {/* CAST button + Spell Name */}
                                    <div className="col-span-8 sm:col-span-5 flex items-center gap-2 min-w-0">
                                      <button
                                        onClick={() => castSpell(sp, sp.level)}
                                        className="px-2 py-1 rounded bg-[#bfa054] hover:bg-[#d2b363] text-[#11161d] text-[10px] font-extrabold uppercase tracking-wider shrink-0 cursor-pointer"
                                      >
                                        Cast
                                      </button>
                                      <button
                                        onClick={() => setActiveSpellDrawer(sp)}
                                        className="min-w-0 text-left cursor-pointer group"
                                      >
                                        <div className="flex items-center gap-1">
                                          <span className="font-bold italic text-slate-100 group-hover:text-amber-300 truncate">
                                            {sp.name}
                                          </span>
                                          {sp.concentration && (
                                            <span className="text-[9px] font-extrabold px-1 rounded bg-slate-700 text-slate-200 shrink-0">C</span>
                                          )}
                                          {sp.ritual && (
                                            <span className="text-[9px] font-extrabold px-1 rounded bg-slate-700 text-slate-200 shrink-0">R</span>
                                          )}
                                        </div>
                                        <div className="text-[10px] text-slate-400 truncate">
                                          {sp.alwaysPrepared ? 'Always Prepared' : sp.sourceClass || spellLimits.primaryClassName}
                                          {up.hasScaling && ' • Upcasts'}
                                        </div>
                                      </button>
                                    </div>

                                    {/* Time */}
                                    <div className="hidden sm:block sm:col-span-1 text-center text-[11px] font-semibold text-slate-300">
                                      {shortTime}
                                    </div>

                                    {/* Range */}
                                    <div className="hidden sm:block sm:col-span-2 text-[11px] text-slate-300 truncate">
                                      {sp.range}
                                    </div>

                                    {/* Hit / DC */}
                                    <div className="hidden sm:block sm:col-span-1 text-center text-[11px] font-bold text-slate-200">
                                      {sp.isAttack ? (
                                        <button
                                          onClick={() => castSpell(sp, sp.level)}
                                          className="ddb-roll-pill px-1.5 py-0.5 text-[10px]"
                                        >
                                          {formatSigned(computed.spellcasting.spellAttackBonus)}
                                        </button>
                                      ) : sp.saveAbility ? (
                                        <span>{sp.saveAbility.toUpperCase()} {computed.spellcasting.spellSaveDc}</span>
                                      ) : (
                                        <span className="text-slate-500">--</span>
                                      )}
                                    </div>

                                    {/* Effect Dice Pill + Upcast Drawer Trigger */}
                                    <div className="col-span-4 sm:col-span-3 flex items-center justify-end sm:justify-start gap-1.5">
                                      {sp.damageDice ? (
                                        <button
                                          onClick={() =>
                                            onRoll({
                                              label: `${sp.name} (${sp.damageType || 'Effect'})`,
                                              formula: sp.damageDice!,
                                              rollType: 'damage',
                                              damageType: sp.damageType,
                                              characterName: character.name
                                            })
                                          }
                                          className="ddb-roll-pill px-2 py-0.5 text-[11px] border-amber-500/60 text-amber-200"
                                        >
                                          {sp.damageDice}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                                          {sp.school}
                                        </span>
                                      )}
                                      {up.hasScaling && (
                                        <button
                                          onClick={() => setActiveSpellDrawer(sp)}
                                          className="px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-950/50 text-sky-300 text-[9px] font-bold uppercase cursor-pointer"
                                          title="Cast at Higher Level"
                                        >
                                          Upcast
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              );
            })()}

            {/* TAB 3: INVENTORY / EQUIPMENT */}
            {activeTab === 'inventory' && (
              <div className="space-y-4">
                {/* Currency & Encumbrance Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className="p-3 rounded-lg border flex items-center justify-between gap-1.5"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map((coin) => (
                      <div key={coin} className="text-center flex-1">
                        <div className="text-[10px] font-extrabold uppercase text-[var(--ddb-gold)]">{coin}</div>
                        <input
                          type="number"
                          min={0}
                          value={character.currency[coin]}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              currency: {
                                ...character.currency,
                                [coin]: Math.max(0, parseInt(e.target.value, 10) || 0)
                              }
                            })
                          }
                          className="w-full text-center text-xs font-bold rounded border py-0.5 bg-transparent"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        />
                      </div>
                    ))}
                  </div>

                  <div
                    className="p-3 rounded-lg border flex items-center justify-between text-xs"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">Weight Carried</div>
                      <div className="font-extrabold">
                        {computed.encumbrance.carriedWeight} / {computed.encumbrance.carryingCapacity} lb
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <button
                        onClick={() => setInspectorTarget({ kind: 'currency' })}
                        className="px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/40 hover:bg-amber-600 text-amber-200 hover:text-white text-[10px] font-extrabold uppercase cursor-pointer"
                      >
                        Manage Coins
                      </button>
                      <div className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">
                        Attunement:{' '}
                        <span className={`font-extrabold ${computed.attunement.used > 3 ? 'text-red-500' : 'text-purple-400'}`}>
                          {computed.attunement.used}/{computed.attunement.max}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Container Filter + Add Equipment */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[{ id: 'all', name: 'All' }, ...character.containers].map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setActiveContainer(c.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase cursor-pointer ${
                          activeContainer === c.id ? 'bg-[var(--ddb-red)] text-white' : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                    <button
                      onClick={() => setInspectorTarget({ kind: 'addContainer' })}
                      className="px-2 py-1 rounded-md border border-dashed border-slate-500 hover:border-amber-400 text-[10px] font-bold uppercase text-slate-300 cursor-pointer"
                      title="Create new container (e.g. Bag of Holding)"
                    >
                      + Container
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setInspectorTarget({ kind: 'customItem' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/60 bg-amber-950/40 hover:bg-amber-600 text-amber-200 hover:text-white text-xs font-bold uppercase cursor-pointer"
                    >
                      + Homebrew
                    </button>
                    <button
                      onClick={() => setShowAddItem((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ddb-red)] text-white text-xs font-bold uppercase cursor-pointer"
                    >
                      <Backpack className="w-3.5 h-3.5" /> {showAddItem ? 'Done' : 'Add Equipment'}
                    </button>
                  </div>
                </div>

                {showAddItem && (
                  <div
                    className="p-3 rounded-xl border space-y-2"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--ddb-text-muted)]" />
                      <input
                        value={itemSearch}
                        onChange={(e) => setItemSearch(e.target.value)}
                        placeholder={`Search ${catalog.items.length} weapons, armor, magic items...`}
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border bg-transparent text-xs"
                        style={{ borderColor: 'var(--ddb-border)' }}
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto space-y-1">
                      {catalog.items
                        .filter((it) => !itemSearch.trim() || it.name.toLowerCase().includes(itemSearch.toLowerCase()))
                        .slice(0, 30)
                        .map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between p-2 rounded border text-xs"
                            style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                          >
                            <div>
                              <div className="font-bold">
                                {it.name} {it.isMagical && <span className="text-purple-500">✦</span>}
                              </div>
                              <div className="text-[10px] text-[var(--ddb-text-muted)]">
                                {it.category} • {it.weight} lb
                                {it.damageDice ? ` • ${it.damageDice}` : ''}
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
                                      equipped: false,
                                      requiresAttunement: it.requiresAttunement,
                                      attuned: false,
                                      containerId: activeContainer === 'all' ? 'equipment' : activeContainer,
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
                                      modifiers: it.modifiers,
                                      proficient: true
                                    }
                                  ]
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[var(--ddb-red)] text-white text-[10px] font-bold uppercase cursor-pointer"
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Inventory Table */}
                <div className="space-y-1.5">
                  {filteredInventory.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.equipped}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              inventory: character.inventory.map((x) =>
                                x.id === item.id ? { ...x, equipped: e.target.checked } : x
                              )
                            })
                          }
                          title="Equipped"
                          className="accent-[var(--ddb-red)] w-4 h-4 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <button
                            onClick={() => setInspectorTarget({ kind: 'item', itemId: item.id })}
                            className="font-bold hover:text-sky-300 cursor-pointer text-left truncate"
                            title="Inspect / Customize Item, Modifiers & Container"
                          >
                            {item.name} {item.isMagical && <span className="text-purple-400">✦</span>}
                          </button>
                          <div className="text-[10px] text-[var(--ddb-text-muted)]">
                            {item.weight * item.quantity} lb
                            {item.requiresAttunement && (() => {
                              const maxAttune = getMaxAttunementSlots(character);
                              const attuneBlocked = !item.attuned && computed.attunement.used >= maxAttune;
                              return (
                                <button
                                  disabled={attuneBlocked}
                                  title={attuneBlocked ? `Attunement cap reached (${computed.attunement.used}/${maxAttune})` : 'Toggle Attunement'}
                                  onClick={() => {
                                    if (attuneBlocked) return;
                                    onChange({
                                      ...character,
                                      inventory: character.inventory.map((x) =>
                                        x.id === item.id ? { ...x, attuned: !x.attuned } : x
                                      )
                                    });
                                  }}
                                  className={`ml-2 px-1.5 py-0.2 rounded font-bold uppercase cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    item.attuned ? 'bg-purple-600 text-white' : 'border border-purple-400 text-purple-500'
                                  }`}
                                >
                                  {item.attuned ? 'Attuned' : 'Attune'}
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            onChange({
                              ...character,
                              inventory: character.inventory.map((x) =>
                                x.id === item.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x
                              )
                            })
                          }
                          className="w-6 h-6 rounded border font-bold cursor-pointer"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold">{item.quantity}</span>
                        <button
                          onClick={() =>
                            onChange({
                              ...character,
                              inventory: character.inventory.map((x) =>
                                x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x
                              )
                            })
                          }
                          className="w-6 h-6 rounded border font-bold cursor-pointer"
                          style={{ borderColor: 'var(--ddb-border)' }}
                        >
                          +
                        </button>
                        <button
                          onClick={() =>
                            onChange({
                              ...character,
                              inventory: character.inventory.filter((x) => x.id !== item.id)
                            })
                          }
                          className="text-[var(--ddb-text-muted)] hover:text-red-500 ml-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: FEATURES & TRAITS + CUSTOM MODIFIERS */}
            {activeTab === 'features' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--ddb-red)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Additive Modifiers & Buffs
                  </div>
                  <button
                    onClick={() => setShowAddMod((v) => !v)}
                    className="text-xs font-bold text-[var(--ddb-red)] hover:underline cursor-pointer"
                  >
                    + Add Modifier
                  </button>
                </div>

                {showAddMod && (
                  <div
                    className="p-3 rounded-lg border flex flex-wrap items-center gap-2 text-xs"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <input
                      value={newModSource}
                      onChange={(e) => setNewModSource(e.target.value)}
                      placeholder="Source (e.g. Shield of Faith, Magic Belt)"
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded border bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                    <select
                      value={newModTarget}
                      onChange={(e) => setNewModTarget(e.target.value as any)}
                      className="px-2 py-1.5 rounded border"
                      style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="ac">Armor Class</option>
                      <option value="initiative">Initiative</option>
                      <option value="speed">Speed (ft)</option>
                      <option value="maxHp">Max HP</option>
                      <option value="allSaves">All Saving Throws</option>
                      <option value="spellSaveDc">Spell Save DC</option>
                      <option value="spellAttack">Spell Attack</option>
                    </select>
                    <input
                      type="number"
                      value={newModValue}
                      onChange={(e) => setNewModValue(parseInt(e.target.value, 10) || 0)}
                      className="w-16 px-2 py-1.5 rounded border text-center font-bold bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                    <button
                      onClick={() => {
                        if (!newModSource.trim()) return;
                        onChange({
                          ...character,
                          customModifiers: [
                            ...character.customModifiers,
                            {
                              id: uuidv4(),
                              source: newModSource.trim(),
                              target: newModTarget,
                              value: newModValue,
                              active: true
                            }
                          ]
                        });
                        setNewModSource('');
                        setShowAddMod(false);
                      }}
                      className="px-3 py-1.5 rounded bg-[var(--ddb-red)] text-white font-bold uppercase cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                )}

                {character.customModifiers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {character.customModifiers.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold"
                        style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                      >
                        <input
                          type="checkbox"
                          checked={m.active !== false}
                          onChange={(e) =>
                            onChange({
                              ...character,
                              customModifiers: character.customModifiers.map((x) =>
                                x.id === m.id ? { ...x, active: e.target.checked } : x
                              )
                            })
                          }
                          className="accent-[var(--ddb-red)]"
                        />
                        {m.source}: <strong>{formatSigned(m.value)} {m.target}</strong>
                        <button
                          onClick={() =>
                            onChange({
                              ...character,
                              customModifiers: character.customModifiers.filter((x) => x.id !== m.id)
                            })
                          }
                          className="text-red-500 ml-0.5 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ddb-border)' }}>
                  {allFeatures.map((f) => (
                    <button
                      key={f.id}
                      onClick={() =>
                        setDrawer({
                          title: f.name,
                          subtitle: `${f.category} • ${f.source}`,
                          description: f.description
                        })
                      }
                      className="w-full text-left p-3 rounded-lg border hover:border-[var(--ddb-red)] transition cursor-pointer"
                      style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs">{f.name}</span>
                        <span className="text-[10px] font-bold uppercase text-[var(--ddb-text-muted)]">{f.source}</span>
                      </div>
                      {f.description && (
                        <p className="text-[11px] text-[var(--ddb-text-muted)] mt-1 line-clamp-2">{f.description}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: DESCRIPTION */}
            {activeTab === 'description' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['alignment', 'Alignment'],
                      ['faith', 'Faith'],
                      ['lifestyle', 'Lifestyle'],
                      ['age', 'Age'],
                      ['height', 'Height'],
                      ['weight', 'Weight']
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-0.5">{label}</label>
                      <input
                        value={character.description[field]}
                        onChange={(e) =>
                          onChange({
                            ...character,
                            description: { ...character.description, [field]: e.target.value }
                          })
                        }
                        className="w-full px-2 py-1.5 rounded border bg-transparent"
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
                    <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-0.5">{label}</label>
                    <textarea
                      rows={field === 'backstory' ? 4 : 2}
                      value={character.description[field]}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          description: { ...character.description, [field]: e.target.value }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* TAB 6: NOTES */}
            {activeTab === 'notes' && (
              <div className="space-y-3 text-xs">
                {(
                  [
                    ['organizations', 'Organizations'],
                    ['allies', 'Allies'],
                    ['enemies', 'Enemies'],
                    ['other', 'Session & Adventure Notes']
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-[10px] font-bold uppercase text-[var(--ddb-text-muted)] mb-1">{label}</label>
                    <textarea
                      rows={field === 'other' ? 5 : 2}
                      value={character.notes[field]}
                      onChange={(e) =>
                        onChange({
                          ...character,
                          notes: { ...character.notes, [field]: e.target.value }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded border bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* TAB 7: EXTRAS (Familiars, Wild Shape, Mounts, Companions) */}
            {activeTab === 'extras' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-[var(--ddb-red)] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" /> Familiars, Wild Shapes, Mounts & Companions
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setBestiaryPickerOpen(true)}
                      className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold uppercase cursor-pointer"
                    >
                      + Bestiary{catalog.counts.monsters ? ` (${catalog.counts.monsters.toLocaleString()})` : ''}
                    </button>
                    <button
                      onClick={() => setShowAddExtra((v) => !v)}
                      className="px-2.5 py-1 rounded bg-[var(--ddb-red)] text-white text-[11px] font-bold uppercase cursor-pointer"
                    >
                      + Custom
                    </button>
                  </div>
                </div>

                {showAddExtra && (
                  <div
                    className="p-3 rounded-lg border flex flex-wrap gap-2 text-xs"
                    style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                  >
                    <input
                      value={newExtraName}
                      onChange={(e) => setNewExtraName(e.target.value)}
                      placeholder="Name (e.g. Owl Familiar, Dire Wolf)"
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border bg-transparent"
                      style={{ borderColor: 'var(--ddb-border)' }}
                    />
                    <select
                      value={newExtraCat}
                      onChange={(e) => setNewExtraCat(e.target.value as any)}
                      className="px-2 py-1.5 rounded border"
                      style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                    >
                      <option value="familiar">Familiar</option>
                      <option value="wildshape">Wild Shape</option>
                      <option value="mount">Mount</option>
                      <option value="companion">Companion</option>
                      <option value="sidekick">Sidekick</option>
                    </select>
                    <button
                      onClick={() => {
                        if (!newExtraName.trim()) return;
                        onChange({
                          ...character,
                          extras: [
                            ...character.extras,
                            {
                              id: uuidv4(),
                              name: newExtraName.trim(),
                              category: newExtraCat,
                              creatureType: 'Beast',
                              ac: 12,
                              hpCurrent: 10,
                              hpMax: 10,
                              speed: '40 ft.',
                              attacks: [{ name: 'Bite / Strike', toHit: 4, damage: '1d6+2' }]
                            }
                          ]
                        });
                        setNewExtraName('');
                        setShowAddExtra(false);
                      }}
                      className="px-3 py-1.5 rounded bg-[var(--ddb-red)] text-white font-bold uppercase cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                )}

                {character.extras.length === 0 ? (
                  <p className="text-xs text-[var(--ddb-text-muted)] text-center py-6">
                    No extras yet. Add your Familiar, Wild Shape forms, Mount, or Companion here.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {character.extras.map((ex) => (
                      <div
                        key={ex.id}
                        className="p-3 rounded-lg border space-y-2 text-xs"
                        style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-bold">{ex.name}</div>
                            <div className="text-[10px] uppercase text-[var(--ddb-text-muted)]">
                              {ex.category} • AC {ex.ac} • {ex.speed}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => toggleTransformForm(ex.id)}
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase cursor-pointer border ${
                                character.activeWildShapeId === ex.id
                                  ? 'bg-emerald-600 border-emerald-400 text-white'
                                  : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-600 hover:text-white'
                              }`}
                            >
                              {character.activeWildShapeId === ex.id ? 'Active ✓ (Revert)' : 'Transform'}
                            </button>
                            <button
                              onClick={() =>
                                onChange({
                                  ...character,
                                  activeWildShapeId: character.activeWildShapeId === ex.id ? null : character.activeWildShapeId,
                                  extras: character.extras.filter((x) => x.id !== ex.id)
                                })
                              }
                              className="text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>HP: <strong>{ex.hpCurrent} / {ex.hpMax}</strong></span>
                          <div className="flex gap-1">
                            <button
                              onClick={() =>
                                onChange({
                                  ...character,
                                  extras: character.extras.map((x) =>
                                    x.id === ex.id ? { ...x, hpCurrent: Math.max(0, x.hpCurrent - 1) } : x
                                  )
                                })
                              }
                              className="px-2 py-0.5 rounded border font-bold cursor-pointer"
                              style={{ borderColor: 'var(--ddb-border)' }}
                            >
                              -1
                            </button>
                            <button
                              onClick={() =>
                                onChange({
                                  ...character,
                                  extras: character.extras.map((x) =>
                                    x.id === ex.id ? { ...x, hpCurrent: Math.min(x.hpMax, x.hpCurrent + 1) } : x
                                  )
                                })
                              }
                              className="px-2 py-0.5 rounded border font-bold cursor-pointer"
                              style={{ borderColor: 'var(--ddb-border)' }}
                            >
                              +1
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FIXED D&D BEYOND MOBILE BOTTOM NAVIGATION BAR (< lg) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t pb-safe shadow-2xl"
        style={{ backgroundColor: 'var(--ddb-header-bg)', borderColor: 'rgba(255,255,255,0.12)' }}
      >
        <div className="grid grid-cols-5">
          {(
            [
              ['combat', 'Combat', Swords],
              ['abilities', 'Stats', Shield],
              ['spells', 'Spells', Sparkles],
              ['inventory', 'Gear', Backpack],
              ['more', 'More', BookOpen]
            ] as const
          ).map(([id, label, Icon]) => {
            const active = mobileSection === id;
            return (
              <button
                key={id}
                onClick={() => selectMobileSection(id)}
                className={`flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                  active ? 'text-[var(--ddb-red)]' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'scale-110' : ''} transition-transform`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-out Detail Drawer */}
      <DetailDrawer drawer={drawer} onClose={() => setDrawer(null)} />

      {/* D&D Beyond Style Manage Spells Drawer (PHB Class Limits Enforced) */}
      <ManageSpellsDrawer
        open={showAddSpell}
        character={character}
        computed={computed}
        catalog={catalog}
        onChange={onChange}
        onClose={() => setShowAddSpell(false)}
      />

      {/* D&D Beyond Style Spell Detail & Upcast Stepper Drawer */}
      <SpellDetailDrawer
        spell={activeSpellDrawer}
        spellcasting={computed.spellcasting}
        spellcastingMod={
          computed.spellcasting.primaryAbility
            ? computed.abilities[computed.spellcasting.primaryAbility]?.modifier ?? 0
            : 0
        }
        edition={character.preferences.edition}
        agonizingBlastMod={classAuto.agonizingBlastMod}
        spellSlotsUsed={character.spellSlotsUsed || {}}
        pactSlotsUsed={character.pactSlotsUsed || 0}
        characterLevel={computed.totalLevel}
        onCast={(sp, lvl) => castSpell(sp, lvl)}
        onCastRitual={(sp) => {
          onChange({
            ...character,
            concentratingOn: sp.concentration ? sp.name : character.concentratingOn
          });
          setMwSyncMsg(`Cast ${sp.name} as a Ritual (0 spell slots used).`);
          setTimeout(() => setMwSyncMsg(null), 3500);
        }}
        onRollDamage={(sp, lvl, formula) => {
          const healing = isHealingSpell(sp);
          onRoll({
            label: `${sp.name}${lvl > sp.level ? ` (Upcast Lvl ${lvl})` : ''}`,
            formula,
            rollType: healing ? 'healing' : 'damage',
            damageType: healing ? 'Healing' : sp.damageType || 'Effect',
            characterName: character.name
          });
        }}
        onClose={() => setActiveSpellDrawer(null)}
      />

      {/* Concentration Swap Confirmation Modal */}
      {pendingConcSwap && (
        <div
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingConcSwap(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-amber-500/60 bg-[#121820] text-slate-100 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                Concentration Warning
              </div>
              <h3 className="font-display font-bold text-lg text-white">Switch Concentration?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                You are currently concentrating on <strong className="text-amber-300">{character.concentratingOn}</strong>.
                Casting <strong className="text-sky-300">{pendingConcSwap.spell.name}</strong> will immediately end{' '}
                <strong>{character.concentratingOn}</strong>.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setPendingConcSwap(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-600 hover:border-slate-400 text-xs font-bold uppercase text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const target = pendingConcSwap;
                  setPendingConcSwap(null);
                  executeCastSpell(target.spell, target.slotLevel);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold uppercase cursor-pointer"
              >
                End {character.concentratingOn} &amp; Cast
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right-Click Roll Context Menu (Advantage / Flat / Disadvantage / Customize) */}
      <RollContextMenu
        menu={rollMenu}
        onRoll={(req) => onRoll(req)}
        onClose={() => setRollMenu(null)}
      />

      {/* Guided Level-Up Wizard Modal */}
      <LevelUpModal
        open={levelUpOpen}
        character={character}
        catalog={catalog}
        onChange={onChange}
        onRoll={onRoll}
        onClose={() => setLevelUpOpen(false)}
      />

      {/* Unified D&D Beyond Slide-Over Inspector Drawer (Defenses, Conditions, Items, Attacks, Skills, Saves) */}
      <SheetInspectorDrawer
        target={inspectorTarget}
        character={character}
        computed={computed}
        onChange={onChange}
        onRoll={onRoll}
        onClose={() => setInspectorTarget(null)}
      />

      {/* Offline Bestiary Picker (Wild Shape / Polymorph / Companions) */}
      <BestiaryPickerModal
        open={bestiaryPickerOpen}
        character={character}
        totalLevel={computed.totalLevel}
        onAddExtra={(extra) => onChange({ ...character, extras: [...character.extras, extra] })}
        onClose={() => setBestiaryPickerOpen(false)}
      />

      {/* Short / Long Rest Modal */}
      <RestModal
        mode={restMode}
        character={character}
        computed={computed}
        onClose={() => setRestMode(null)}
        onChange={onChange}
        onRoll={onRoll}
      />
    </div>
    </div>
  );
};
