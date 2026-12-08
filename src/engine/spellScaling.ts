import type { CharacterSheetData, CharacterSpell } from '../types/character';
import type { ComputedCharacter, ComputedSpellcasting } from './characterCalculator';

export interface SpellUpcastRule {
  dicePerLevel?: { count: number; sides: number; flat?: number };
  everyTwoLevels?: boolean;
  notePerLevel?: (extraLevels: number, castLevel: number) => string;
  summary: string;
}

const KNOWN_UPCAST_RULES: Record<string, SpellUpcastRule> = {
  'cure wounds': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Healing per slot level above 1st.'
  },
  'healing word': {
    dicePerLevel: { count: 1, sides: 4 },
    summary: '+1d4 Healing per slot level above 1st.'
  },
  'absorb elements': {
    dicePerLevel: { count: 1, sides: 6 },
    summary: '+1d6 extra elemental melee damage per slot level above 1st.'
  },
  'create or destroy water': {
    notePerLevel: (extra) => `Create/destroy ${10 + extra * 10} gallons (or +${extra * 5} ft. cube)`,
    summary: '+10 gallons of water (or +5 ft. cube) per slot level above 1st.'
  },
  'hold person': {
    notePerLevel: (extra) => `Targets ${1 + extra} humanoid${extra > 0 ? 's' : ''}`,
    summary: 'Target +1 additional humanoid per slot level above 2nd.'
  },
  'dispel magic': {
    notePerLevel: (_extra, castLevel) => `Automatically ends spells of level ${castLevel} or lower`,
    summary: 'Automatically ends spells of the cast slot level or lower.'
  },
  'magic missile': {
    dicePerLevel: { count: 1, sides: 4, flat: 1 },
    notePerLevel: (extra) => `${3 + extra} darts total`,
    summary: '+1 dart (1d4+1 Force) per slot level above 1st.'
  },
  'guiding bolt': {
    dicePerLevel: { count: 1, sides: 6 },
    summary: '+1d6 Radiant damage per slot level above 1st.'
  },
  'inflict wounds': {
    dicePerLevel: { count: 1, sides: 10 },
    summary: '+1d10 Necrotic damage per slot level above 1st.'
  },
  'bless': {
    notePerLevel: (extra) => `Blesses ${3 + extra} creatures`,
    summary: '+1 additional creature per slot level above 1st.'
  },
  'burning hands': {
    dicePerLevel: { count: 1, sides: 6 },
    summary: '+1d6 Fire damage per slot level above 1st.'
  },
  'thunderwave': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Thunder damage per slot level above 1st.'
  },
  'chromatic orb': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 damage per slot level above 1st.'
  },
  'divine smite': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Radiant damage per slot level above 1st.'
  },
  'armor of agathys': {
    notePerLevel: (extra) => `${5 + extra * 5} Temp HP & ${5 + extra * 5} Cold damage`,
    summary: '+5 Temp HP and +5 Cold damage per slot level above 1st.'
  },
  'shatter': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Thunder damage per slot level above 2nd.'
  },
  'aid': {
    notePerLevel: (extra) => `+${5 + extra * 5} Max & Current HP to 3 creatures`,
    summary: '+5 additional HP per slot level above 2nd.'
  },
  'moonbeam': {
    dicePerLevel: { count: 1, sides: 10 },
    summary: '+1d10 Radiant damage per slot level above 2nd.'
  },
  'scorching ray': {
    dicePerLevel: { count: 2, sides: 6 },
    notePerLevel: (extra) => `${3 + extra} rays (2d6 each)`,
    summary: '+1 additional ray (2d6 Fire) per slot level above 2nd.'
  },
  'spiritual weapon': {
    dicePerLevel: { count: 1, sides: 8 },
    everyTwoLevels: true,
    summary: '+1d8 Force damage for every 2 slot levels above 2nd.'
  },
  'invisibility': {
    notePerLevel: (extra) => `Targets ${1 + extra} creature${extra > 0 ? 's' : ''}`,
    summary: '+1 additional target per slot level above 2nd.'
  },
  'fireball': {
    dicePerLevel: { count: 1, sides: 6 },
    summary: '+1d6 Fire damage per slot level above 3rd.'
  },
  'lightning bolt': {
    dicePerLevel: { count: 1, sides: 6 },
    summary: '+1d6 Lightning damage per slot level above 3rd.'
  },
  'spirit guardians': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Radiant/Necrotic damage per slot level above 3rd.'
  },
  'call lightning': {
    dicePerLevel: { count: 1, sides: 10 },
    summary: '+1d10 Lightning damage per slot level above 3rd.'
  },
  'mass healing word': {
    dicePerLevel: { count: 1, sides: 4 },
    summary: '+1d4 Healing per slot level above 3rd.'
  },
  'fly': {
    notePerLevel: (extra) => `Targets ${1 + extra} creature${extra > 0 ? 's' : ''}`,
    summary: '+1 additional target per slot level above 3rd.'
  },
  'banishment': {
    notePerLevel: (extra) => `Targets ${1 + extra} creature${extra > 0 ? 's' : ''}`,
    summary: '+1 additional target per slot level above 4th.'
  },
  'cone of cold': {
    dicePerLevel: { count: 1, sides: 8 },
    summary: '+1d8 Cold damage per slot level above 5th.'
  }
};

function parseGenericHigherLevelRule(text?: string): SpellUpcastRule | null {
  if (!text) return null;
  const m = text.match(/increases?\s+by\s+(\d+)d(\d+)/i);
  if (m) {
    const count = parseInt(m[1], 10);
    const sides = parseInt(m[2], 10);
    const everyTwo = /every\s+(?:two|2)\s+slot\s+levels/i.test(text);
    return {
      dicePerLevel: { count, sides },
      everyTwoLevels: everyTwo,
      summary: `+${count}d${sides} per ${everyTwo ? '2 slot levels' : 'slot level'} above base.`
    };
  }
  return null;
}

export function getCantripTierMultiplier(characterLevel: number): number {
  if (characterLevel >= 17) return 4;
  if (characterLevel >= 11) return 3;
  if (characterLevel >= 5) return 2;
  return 1;
}

export function scaleCantripDice(baseDice: string | undefined, characterLevel: number): string | undefined {
  if (!baseDice) return undefined;
  const mult = getCantripTierMultiplier(characterLevel);
  if (mult <= 1) return baseDice;
  const clean = baseDice.replace(/\s+/g, '');
  const m = clean.match(/^(\d+)d(\d+)(.*)$/i);
  if (!m) return baseDice;
  const baseCount = parseInt(m[1], 10);
  const sides = parseInt(m[2], 10);
  const rest = m[3] || '';
  return `${baseCount * mult}d${sides}${rest}`;
}

export function getSpellUpcastRule(spell: CharacterSpell): SpellUpcastRule | null {
  if (spell.level <= 0) return null;

  // 1. Prefer structured D&D Beyond atHigherLevels metadata when available
  if (spell.upcastData) {
    const ud = spell.upcastData;
    const diceMatch = ud.dicePerLevel?.replace(/\s+/g, '').match(/^(\d+)d(\d+)$/i);
    if (diceMatch) {
      const count = parseInt(diceMatch[1], 10);
      const sides = parseInt(diceMatch[2], 10);
      return {
        dicePerLevel: { count, sides, flat: ud.flatPerLevel },
        notePerLevel: ud.notesByLevel
          ? (extra, castLvl) => ud.notesByLevel?.[castLvl] || ud.notesByLevel?.[extra] || `+${count * extra}d${sides}`
          : undefined,
        summary: `+${count}d${sides}${ud.flatPerLevel ? `+${ud.flatPerLevel}` : ''} per slot level above ${spell.level}.`
      };
    }
    if (ud.extraTargetsPerLevel) {
      const per = ud.extraTargetsPerLevel;
      return {
        notePerLevel: (extra) => `Targets +${extra * per} additional creature${extra * per > 1 ? 's' : ''}`,
        summary: `+${per} additional target${per > 1 ? 's' : ''} per slot level above ${spell.level}.`
      };
    }
    if (ud.notesByLevel && Object.keys(ud.notesByLevel).length > 0) {
      const firstNote = Object.values(ud.notesByLevel)[0];
      return {
        notePerLevel: (extra, castLvl) => ud.notesByLevel?.[castLvl] || ud.notesByLevel?.[extra] || firstNote,
        summary: firstNote
      };
    }
  }

  // 2. Fallback to curated PHB table
  const key = spell.name.toLowerCase().trim();
  if (KNOWN_UPCAST_RULES[key]) return KNOWN_UPCAST_RULES[key];

  // 3. Fallback to generic text regex
  return parseGenericHigherLevelRule(spell.higherLevels || spell.description);
}

/**
 * Adds extra dice to a base dice formula like "1d8+5" or "8d6".
 * If die sides match, merges the die count cleanly ("1d8+5" + 2×1d8 -> "3d8+5").
 */
function addDiceToFormula(
  baseFormula: string | undefined,
  addCount: number,
  addSides: number,
  addFlat = 0
): string {
  if (!baseFormula) {
    return `${addCount}d${addSides}${addFlat > 0 ? `+${addFlat}` : ''}`;
  }
  const clean = baseFormula.replace(/\s+/g, '');
  const sameDieRegex = new RegExp(`^(\\d+)d${addSides}(.*)$`, 'i');
  const m = clean.match(sameDieRegex);
  if (m) {
    const newCount = parseInt(m[1], 10) + addCount;
    const rest = m[2] || '';
    if (addFlat !== 0) {
      const flatMatch = rest.match(/^([+-])(\d+)$/);
      if (flatMatch) {
        const prev = (flatMatch[1] === '-' ? -1 : 1) * parseInt(flatMatch[2], 10);
        const next = prev + addFlat;
        return `${newCount}d${addSides}${next >= 0 ? `+${next}` : next}`;
      }
      return `${newCount}d${addSides}${rest}${addFlat > 0 ? `+${addFlat}` : addFlat}`;
    }
    return `${newCount}d${addSides}${rest}`;
  }
  return `${clean}+${addCount}d${addSides}${addFlat > 0 ? `+${addFlat}` : ''}`;
}

export interface UpcastResult {
  castLevel: number;
  extraLevels: number;
  hasScaling: boolean;
  scaledDice?: string;
  bonusSummary?: string;
  ruleSummary?: string;
}

export function isHealingSpell(spell: Pick<CharacterSpell, 'name' | 'damageType' | 'description'>): boolean {
  if ((spell.damageType || '').toLowerCase() === 'healing') return true;
  const n = spell.name.toLowerCase().trim();
  return /^(cure wounds|healing word|mass cure wounds|mass healing word|prayer of healing|heal|power word heal|regenerate|aura of vitality|healing spirit|goodberry|spare the dying|wither and bloom)\b/.test(n);
}

export function addsSpellModToHealing(spell: Pick<CharacterSpell, 'name' | 'description'>): boolean {
  const n = spell.name.toLowerCase().trim();
  if (/^(cure wounds|healing word|mass cure wounds|mass healing word|prayer of healing)\b/.test(n)) {
    return true;
  }
  return /plus your spellcasting ability modifier/i.test(spell.description || '');
}

export function computeUpcastEffect(
  spell: CharacterSpell,
  castLevel: number,
  characterLevel = 1,
  spellcastingMod?: number,
  edition: '2024' | '2014' | 'both' = '2024',
  agonizingBlastMod = 0
): UpcastResult {
  // Cantrip automatic tier scaling (Levels 5 / 11 / 17)
  if (spell.level === 0) {
    const isScalable =
      Boolean(spell.cantripScaling) ||
      Boolean(spell.damageDice && /5th level|11th level|17th level|cantrip upgrade/i.test(spell.description || '')) ||
      Boolean(spell.damageDice && spell.isAttack);
    let scaled = isScalable ? scaleCantripDice(spell.damageDice, characterLevel) : spell.damageDice;
    const isEldritchBlast = spell.name.toLowerCase().includes('eldritch blast');
    const mult = getCantripTierMultiplier(characterLevel);
    if (isEldritchBlast && agonizingBlastMod > 0 && scaled && !/[+-]\s*\d+\s*$/.test(scaled)) {
      const totalMod = agonizingBlastMod * mult;
      scaled = `${scaled}+${totalMod}`;
    }
    return {
      castLevel: 0,
      extraLevels: 0,
      hasScaling: (isScalable && mult > 1) || (isEldritchBlast && agonizingBlastMod > 0),
      scaledDice: scaled,
      bonusSummary:
        isEldritchBlast && agonizingBlastMod > 0
          ? `${mult} beam${mult > 1 ? 's' : ''} (Agonizing Blast +${agonizingBlastMod} CHA/beam)`
          : isScalable && mult > 1
            ? `Cantrip scaled for Level ${characterLevel} (${mult}× dice)`
            : undefined
    };
  }

  const effectiveLevel = Math.max(spell.level, castLevel);
  const extraLevels = Math.max(0, effectiveLevel - spell.level);
  let rule = getSpellUpcastRule(spell);

  // 2024 PHB Cure Wounds (2d8 base, +2d8/slot) & Healing Word (2d4 base, +2d4/slot) precision;
  // 2014 legacy spells (1d8 / 1d4 base) keep +1d8 / +1d4 per slot even in 'both' edition mode.
  const lowerName = spell.name.toLowerCase().trim();
  const is2024 = edition !== '2014';
  const baseTrim = (spell.damageDice || '').trim();
  if (is2024 && lowerName === 'cure wounds' && !/^1d8\b/i.test(baseTrim)) {
    rule = {
      dicePerLevel: { count: 2, sides: 8 },
      summary: '+2d8 Healing per slot level above 1st (2024 PHB).'
    };
  } else if (is2024 && lowerName === 'healing word' && !/^1d4\b/i.test(baseTrim)) {
    rule = {
      dicePerLevel: { count: 2, sides: 4 },
      summary: '+2d4 Healing per slot level above 1st (2024 PHB).'
    };
  }

  const appendSpellModIfNeeded = (dice: string | undefined): string | undefined => {
    if (!dice || spellcastingMod === undefined || spellcastingMod === 0) return dice;
    if (!isHealingSpell(spell) || !addsSpellModToHealing(spell)) return dice;
    // Only append if formula does not already include a flat +/- modifier
    if (/[+-]\s*\d+\s*$/.test(dice.trim())) return dice;
    return `${dice.trim()}${spellcastingMod >= 0 ? `+${spellcastingMod}` : spellcastingMod}`;
  };

  if (!rule) {
    return {
      castLevel: effectiveLevel,
      extraLevels,
      hasScaling: false,
      scaledDice: appendSpellModIfNeeded(spell.damageDice),
      bonusSummary: extraLevels > 0 ? `Cast using Level ${effectiveLevel} slot` : undefined
    };
  }

  let scaledDice = spell.damageDice;
  const steps = rule.everyTwoLevels ? Math.floor(extraLevels / 2) : extraLevels;

  if (steps > 0 && rule.dicePerLevel) {
    scaledDice = addDiceToFormula(
      spell.damageDice,
      rule.dicePerLevel.count * steps,
      rule.dicePerLevel.sides,
      (rule.dicePerLevel.flat || 0) * steps
    );
  }
  scaledDice = appendSpellModIfNeeded(scaledDice);

  let bonusSummary: string | undefined;
  if (extraLevels > 0) {
    if (rule.notePerLevel) {
      bonusSummary = rule.notePerLevel(extraLevels, effectiveLevel);
    } else if (steps > 0 && rule.dicePerLevel) {
      bonusSummary = `Upcast Lvl ${effectiveLevel}: +${rule.dicePerLevel.count * steps}d${rule.dicePerLevel.sides}`;
    } else {
      bonusSummary = `Cast using Level ${effectiveLevel} slot`;
    }
  }

  return {
    castLevel: effectiveLevel,
    extraLevels,
    hasScaling: true,
    scaledDice,
    bonusSummary,
    ruleSummary: rule.summary
  };
}

export interface CastSlotOption {
  level: number;
  remaining: number;
  max: number;
  isPact?: boolean;
}

export function getAvailableCastSlotOptions(
  spellLevel: number,
  spellcasting: ComputedSpellcasting,
  spellSlotsUsed: Record<number, number>,
  pactSlotsUsed: number
): CastSlotOption[] {
  if (spellLevel <= 0) return [];
  const options: CastSlotOption[] = [];
  const levels = new Set<number>();

  for (const [lvlStr, max] of Object.entries(spellcasting.spellSlots)) {
    const lvl = parseInt(lvlStr, 10);
    if (lvl >= spellLevel && max > 0) levels.add(lvl);
  }
  if (spellcasting.pactSlots > 0 && spellcasting.pactSlotLevel >= spellLevel) {
    levels.add(spellcasting.pactSlotLevel);
  }

  for (const lvl of Array.from(levels).sort((a, b) => a - b)) {
    const stdMax = spellcasting.spellSlots[lvl] || 0;
    const stdRem = Math.max(0, stdMax - (spellSlotsUsed?.[lvl] || 0));
    const pactHere = spellcasting.pactSlotLevel === lvl ? spellcasting.pactSlots : 0;
    const pactRem = pactHere > 0 ? Math.max(0, pactHere - pactSlotsUsed) : 0;
    options.push({
      level: lvl,
      remaining: stdRem + pactRem,
      max: stdMax + pactHere,
      isPact: stdMax === 0 && pactHere > 0
    });
  }

  return options;
}

export interface ClassSpellLimits {
  primaryClassName: string;
  maxSpellLevel: number;
  maxCantrips: number;
  maxPrepared: number;
  preparedCount: number;
  cantripCount: number;
  alwaysPreparedCount: number;
  limitLabel: string;
  formulaNote: string;
}

// Official PHB Cantrips Known by Class & Level (index 1..20)
const CANTRIPS_BY_CLASS: Record<string, number[]> = {
  druid: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  cleric: [0, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  wizard: [0, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  bard: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  sorcerer: [0, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  warlock: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  artificer: [0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4]
};

// Official PHB Spells Known / Prepared tables for non-formula casters (index 1..20)
const KNOWN_SPELLS_TABLE: Record<string, number[]> = {
  bard: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  ranger: [0, 2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
  sorcerer: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  warlock: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]
};

// Official 2024 PHB Prepared Spells table for Druid / Cleric / Wizard (index 1..20)
const PREPARED_2024_FULL_CASTER: number[] = [
  0, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 15, 16, 17, 17, 18, 18, 19, 20, 21, 22
];

export function getClassSpellLimits(
  char: CharacterSheetData,
  computed: ComputedCharacter
): ClassSpellLimits {
  const casterClasses = char.classes.filter((c) => c.spellcastingAbility || c.casterProgression !== 'none');
  const primary = casterClasses[0] || char.classes[0];
  const primaryClassName = primary?.className || 'Spellcaster';

  let maxCantrips = 0;
  let maxPrepared = 0;
  const formulaParts: string[] = [];

  for (const cls of casterClasses) {
    const key = cls.className.toLowerCase();
    const lvl = Math.min(20, Math.max(1, cls.level));
    const abKey = cls.spellcastingAbility || 'wis';
    const mod = computed.abilities[abKey]?.modifier ?? 0;

    if (CANTRIPS_BY_CLASS[key]) {
      maxCantrips += CANTRIPS_BY_CLASS[key][lvl] || 0;
    }
    if (
      key.includes('cleric') &&
      typeof cls.featureChoices?.['divine-order'] === 'string' &&
      cls.featureChoices['divine-order'].toLowerCase().includes('thaumaturge')
    ) {
      maxCantrips += 1;
    }
    if (
      key.includes('druid') &&
      typeof cls.featureChoices?.['primal-order'] === 'string' &&
      cls.featureChoices['primal-order'].toLowerCase().includes('magician')
    ) {
      maxCantrips += 1;
    }
    // 2014 Circle of the Land (Level 2): Bonus Cantrip (+1 extra Druid cantrip)
    if (
      key.includes('druid') &&
      cls.edition !== '2024' &&
      lvl >= 2 &&
      (cls.subclassName || '').toLowerCase().includes('land')
    ) {
      maxCantrips += 1;
    }

    if (key.includes('druid') || key.includes('cleric') || key.includes('wizard')) {
      if (cls.edition === '2024') {
        const cap = PREPARED_2024_FULL_CASTER[lvl] || Math.max(1, lvl + mod);
        maxPrepared += cap;
        formulaParts.push(`${cls.className} (2024) Lvl ${lvl}: ${cap}`);
      } else {
        const cap = Math.max(1, lvl + mod);
        maxPrepared += cap;
        formulaParts.push(`${cls.className} ${lvl} + ${abKey.toUpperCase()} (${mod >= 0 ? `+${mod}` : mod}) = ${cap}`);
      }
    } else if (key.includes('paladin') || key.includes('artificer')) {
      const cap = Math.max(1, Math.floor(lvl / 2) + mod);
      maxPrepared += cap;
      formulaParts.push(`½ ${cls.className} (${Math.floor(lvl / 2)}) + ${abKey.toUpperCase()} (${mod >= 0 ? `+${mod}` : mod}) = ${cap}`);
    } else if (KNOWN_SPELLS_TABLE[key]) {
      const cap = KNOWN_SPELLS_TABLE[key][lvl] || 2;
      maxPrepared += cap;
      formulaParts.push(`${cls.className} Lvl ${lvl}: ${cap}`);
    } else {
      const cap = Math.max(1, lvl + mod);
      maxPrepared += cap;
    }
  }

  const slotLevels = Object.keys(computed.spellcasting.spellSlots).map(Number);
  const maxSlot = slotLevels.length ? Math.max(...slotLevels) : 0;
  const maxSpellLevel = Math.max(maxSlot, computed.spellcasting.pactSlotLevel || 0);

  const cantripCount = char.spells.filter((s) => s.level === 0).length;
  const alwaysPreparedCount = char.spells.filter((s) => s.level > 0 && s.alwaysPrepared).length;
  const preparedCount = char.spells.filter((s) => s.level > 0 && s.prepared && !s.alwaysPrepared).length;

  return {
    primaryClassName,
    maxSpellLevel,
    maxCantrips,
    maxPrepared: Math.max(1, maxPrepared),
    preparedCount,
    cantripCount,
    alwaysPreparedCount,
    limitLabel: ['bard', 'sorcerer', 'warlock'].includes(primaryClassName.toLowerCase())
      ? 'Known Spells'
      : 'Prepared Spells',
    formulaNote: formulaParts.join(' • ') || `Level ${computed.totalLevel}`
  };
}

