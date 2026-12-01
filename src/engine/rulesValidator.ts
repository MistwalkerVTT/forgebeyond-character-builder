import { ABILITIES, type AbilityKey, type CharacterSheetData } from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';
import { computeCharacter, POINT_BUY_COSTS } from './characterCalculator';

export const STANDARD_ARRAY_VALUES = [15, 14, 13, 12, 10, 8] as const;
export const POINT_BUY_BUDGET = 27;
export const ABILITY_CREATION_CAP = 20;
export const MAX_CHARACTER_LEVEL = 20;

export interface MulticlassCheckResult {
  allowed: boolean;
  reason?: string;
}

export interface PhbValidationIssue {
  severity: 'error' | 'warning';
  step: 'class' | 'background' | 'species' | 'abilities' | 'equipment';
  message: string;
}

// Official PHB Multiclassing Ability Score Prerequisites
const MULTICLASS_PREREQS: Record<
  string,
  { mode: 'all' | 'any'; reqs: { ability: AbilityKey; min: number }[]; label: string }
> = {
  barbarian: { mode: 'all', reqs: [{ ability: 'str', min: 13 }], label: 'STR 13' },
  bard: { mode: 'all', reqs: [{ ability: 'cha', min: 13 }], label: 'CHA 13' },
  cleric: { mode: 'all', reqs: [{ ability: 'wis', min: 13 }], label: 'WIS 13' },
  druid: { mode: 'all', reqs: [{ ability: 'wis', min: 13 }], label: 'WIS 13' },
  fighter: {
    mode: 'any',
    reqs: [
      { ability: 'str', min: 13 },
      { ability: 'dex', min: 13 }
    ],
    label: 'STR 13 or DEX 13'
  },
  monk: {
    mode: 'all',
    reqs: [
      { ability: 'dex', min: 13 },
      { ability: 'wis', min: 13 }
    ],
    label: 'DEX 13 & WIS 13'
  },
  paladin: {
    mode: 'all',
    reqs: [
      { ability: 'str', min: 13 },
      { ability: 'cha', min: 13 }
    ],
    label: 'STR 13 & CHA 13'
  },
  ranger: {
    mode: 'all',
    reqs: [
      { ability: 'dex', min: 13 },
      { ability: 'wis', min: 13 }
    ],
    label: 'DEX 13 & WIS 13'
  },
  rogue: { mode: 'all', reqs: [{ ability: 'dex', min: 13 }], label: 'DEX 13' },
  sorcerer: { mode: 'all', reqs: [{ ability: 'cha', min: 13 }], label: 'CHA 13' },
  warlock: { mode: 'all', reqs: [{ ability: 'cha', min: 13 }], label: 'CHA 13' },
  wizard: { mode: 'all', reqs: [{ ability: 'int', min: 13 }], label: 'INT 13' },
  artificer: { mode: 'all', reqs: [{ ability: 'int', min: 13 }], label: 'INT 13' },
  'blood hunter': {
    mode: 'any',
    reqs: [
      { ability: 'str', min: 13 },
      { ability: 'dex', min: 13 }
    ],
    label: 'STR 13 or DEX 13'
  }
};

function meetsClassPrereq(
  className: string,
  abilityTotals: Record<AbilityKey, number>
): { met: boolean; label?: string } {
  const rule = MULTICLASS_PREREQS[className.toLowerCase()];
  if (!rule) return { met: true };
  const met =
    rule.mode === 'all'
      ? rule.reqs.every((r) => (abilityTotals[r.ability] || 0) >= r.min)
      : rule.reqs.some((r) => (abilityTotals[r.ability] || 0) >= r.min);
  return { met, label: rule.label };
}

export function getBackgroundBonusTotal(bonuses?: Partial<Record<AbilityKey, number>>): number {
  return ABILITIES.reduce((s, ab) => s + Math.max(0, bonuses?.[ab.key] || 0), 0);
}

/**
 * PHB 2024 Background Ability Score Increases:
 * - Total budget: 3 points (+2/+1 to two abilities OR +1/+1/+1 to three abilities)
 * - Max +2 on any single ability
 * - If background defines `abilityOptions` (e.g. Soldier: STR/DEX/CON), restrict to those 3 when strict rules enabled
 * - Cannot push total ability score above 20
 */
export function getAllowedBackgroundBonusValues(
  bonuses: Partial<Record<AbilityKey, number>>,
  ability: AbilityKey,
  currentTotalWithoutBgBonus: number,
  bgAbilityOptions?: AbilityKey[],
  strictRules = true
): number[] {
  if (!strictRules) return [0, 1, 2];

  if (bgAbilityOptions && bgAbilityOptions.length > 0 && !bgAbilityOptions.includes(ability)) {
    return [0];
  }

  const otherSpent = ABILITIES.reduce(
    (s, ab) => (ab.key === ability ? s : s + Math.max(0, bonuses[ab.key] || 0)),
    0
  );
  const otherHasTwo = ABILITIES.some(
    (ab) => ab.key !== ability && (bonuses[ab.key] || 0) >= 2
  );
  const remaining = Math.max(0, 3 - otherSpent);
  const maxByCap = Math.max(0, ABILITY_CREATION_CAP - currentTotalWithoutBgBonus);
  const maxAllowed = Math.min(2, remaining, maxByCap, otherHasTwo ? 1 : 2);

  const opts = [0];
  if (maxAllowed >= 1) opts.push(1);
  if (maxAllowed >= 2) opts.push(2);
  return opts;
}

/**
 * Standard Array (15, 14, 13, 12, 10, 8): each value can only be assigned once.
 * Assigning a value currently used by another ability swaps the two abilities (D&D Beyond behavior).
 */
export function assignStandardArrayScore(
  currentBase: Record<AbilityKey, number>,
  targetAbility: AbilityKey,
  newValue: number
): Record<AbilityKey, number> {
  const next = { ...currentBase };
  const prevValue = next[targetAbility];
  const holder = ABILITIES.find((ab) => ab.key !== targetAbility && next[ab.key] === newValue);
  next[targetAbility] = newValue;
  if (holder) {
    next[holder.key] = prevValue;
  }
  return next;
}

/**
 * Point Buy (27 points, scores 8..15): returns only scores affordable within the remaining budget.
 */
export function getAllowedPointBuyScores(
  currentBase: Record<AbilityKey, number>,
  ability: AbilityKey
): number[] {
  const otherSpent = ABILITIES.reduce((s, ab) => {
    if (ab.key === ability) return s;
    const sc = Math.min(15, Math.max(8, currentBase[ab.key] ?? 8));
    return s + (POINT_BUY_COSTS[sc] ?? 0);
  }, 0);
  const remaining = POINT_BUY_BUDGET - otherSpent;

  return Object.entries(POINT_BUY_COSTS)
    .filter(([, cost]) => cost <= remaining)
    .map(([score]) => parseInt(score, 10));
}

/**
 * PHB ASI Limit: max +2 total per ASI level (+2 to one ability OR +1 to two abilities),
 * and cannot raise an ability score above 20.
 */
export function getAllowedAsiBonusValues(
  asiBonuses: Partial<Record<AbilityKey, number>> | undefined,
  ability: AbilityKey,
  abilityTotalWithoutThisAsi: number,
  strictRules = true
): number[] {
  if (!strictRules) return [0, 1, 2];

  const otherSpent = ABILITIES.reduce(
    (s, ab) => (ab.key === ability ? s : s + Math.max(0, asiBonuses?.[ab.key] || 0)),
    0
  );
  const remaining = Math.max(0, 2 - otherSpent);
  const maxByCap = Math.max(0, ABILITY_CREATION_CAP - abilityTotalWithoutThisAsi);
  const maxAllowed = Math.min(2, remaining, maxByCap);

  const opts = [0];
  if (maxAllowed >= 1) opts.push(1);
  if (maxAllowed >= 2) opts.push(2);
  return opts;
}

/**
 * PHB Multiclassing Check:
 * - Total level must be < 20 to add a new class
 * - Cannot add duplicate class
 * - When strict prerequisites are on, must meet prereqs for BOTH existing classes and target class
 */
export function checkCanAddClass(
  char: CharacterSheetData,
  targetClassName: string
): MulticlassCheckResult {
  if (char.classes.some((c) => c.className.toLowerCase() === targetClassName.toLowerCase())) {
    return { allowed: false, reason: `Already have levels in ${targetClassName}` };
  }

  const comp = computeCharacter(char);
  if (char.classes.length > 0 && comp.totalLevel >= MAX_CHARACTER_LEVEL) {
    return { allowed: false, reason: 'Maximum character level (20) reached' };
  }

  // First class never requires multiclass prerequisites
  if (char.classes.length === 0 || !char.preferences.usePrerequisites) {
    return { allowed: true };
  }

  const totals = {
    str: comp.abilities.str.total,
    dex: comp.abilities.dex.total,
    con: comp.abilities.con.total,
    int: comp.abilities.int.total,
    wis: comp.abilities.wis.total,
    cha: comp.abilities.cha.total
  };

  for (const existing of char.classes) {
    const check = meetsClassPrereq(existing.className, totals);
    if (!check.met) {
      return {
        allowed: false,
        reason: `Multiclassing out of ${existing.className} requires ${check.label}`
      };
    }
  }

  const targetCheck = meetsClassPrereq(targetClassName, totals);
  if (!targetCheck.met) {
    return {
      allowed: false,
      reason: `Multiclassing into ${targetClassName} requires ${targetCheck.label}`
    };
  }

  return { allowed: true };
}

export function getMaxLevelForClass(char: CharacterSheetData, entryId: string): number {
  const otherLevels = char.classes
    .filter((c) => c.id !== entryId)
    .reduce((sum, c) => sum + c.level, 0);
  return Math.max(1, MAX_CHARACTER_LEVEL - otherLevels);
}

export function getMaxAttunementSlots(char: CharacterSheetData): number {
  const artLvl = char.classes
    .filter((c) => c.className.toLowerCase().includes('artificer'))
    .reduce((s, c) => s + c.level, 0);
  if (artLvl >= 18) return 6;
  if (artLvl >= 14) return 5;
  if (artLvl >= 10) return 4;
  return 3;
}

export function validateCharacterPhbRules(
  char: CharacterSheetData,
  catalog: CompendiumCatalog
): PhbValidationIssue[] {
  const issues: PhbValidationIssue[] = [];
  const comp = computeCharacter(char);

  if (char.classes.length === 0) {
    issues.push({ severity: 'error', step: 'class', message: 'Choose at least one starting class.' });
  }
  if (comp.totalLevel > MAX_CHARACTER_LEVEL) {
    issues.push({
      severity: 'error',
      step: 'class',
      message: `Total character level (${comp.totalLevel}) exceeds PHB maximum of 20.`
    });
  }

  // Class skills & subclass checks
  for (const entry of char.classes) {
    const def = catalog.classes.find(
      (c) => c.id === entry.classId || c.name.toLowerCase() === entry.className.toLowerCase()
    );
    const reqSkills = def?.skillCount || 2;
    if (entry.isStartingClass && entry.chosenSkills.length < reqSkills) {
      issues.push({
        severity: 'warning',
        step: 'class',
        message: `Select ${reqSkills - entry.chosenSkills.length} more skill proficienc${reqSkills - entry.chosenSkills.length === 1 ? 'y' : 'ies'} for ${entry.className}.`
      });
    }
    if (entry.level >= (def?.subclassLevel || 3) && !entry.subclassName) {
      issues.push({
        severity: 'warning',
        step: 'class',
        message: `Choose a ${def?.subclassTitle || 'Subclass'} for ${entry.className} (Level ${entry.level}).`
      });
    }
    for (const [lvl, asi] of Object.entries(entry.asiChoices || {})) {
      if (asi.type === 'asi') {
        const spent = ABILITIES.reduce((s, ab) => s + (asi.abilityBonuses?.[ab.key] || 0), 0);
        if (spent > 2) {
          issues.push({
            severity: 'error',
            step: 'class',
            message: `${entry.className} Level ${lvl} ASI exceeds +2 maximum (${spent} assigned).`
          });
        }
      }
    }
  }

  // Background bonus check
  const bgTotal = getBackgroundBonusTotal(char.backgroundAbilityBonuses);
  if (bgTotal > 3) {
    issues.push({
      severity: 'error',
      step: 'background',
      message: `Background ability bonuses total +${bgTotal} (PHB maximum is +3: +2/+1 or +1/+1/+1).`
    });
  } else if (char.backgroundName && bgTotal < 3 && char.backgroundEdition !== '2014') {
    issues.push({
      severity: 'warning',
      step: 'background',
      message: `You have ${3 - bgTotal} unspent Background ability bonus point(s) (+2/+1 or +1/+1/+1).`
    });
  }

  // Standard Array & Point Buy checks
  if (char.abilityMethod === 'standard') {
    const sorted = [...Object.values(char.baseAbilities)].sort((a, b) => b - a);
    const expected = [...STANDARD_ARRAY_VALUES];
    if (sorted.some((v, i) => v !== expected[i])) {
      issues.push({
        severity: 'error',
        step: 'abilities',
        message: 'Standard Array must use each of 15, 14, 13, 12, 10, 8 exactly once.'
      });
    }
  } else if (char.abilityMethod === 'pointBuy') {
    const spent = ABILITIES.reduce((s, ab) => s + (POINT_BUY_COSTS[char.baseAbilities[ab.key]] ?? 0), 0);
    if (spent > POINT_BUY_BUDGET) {
      issues.push({
        severity: 'error',
        step: 'abilities',
        message: `Point Buy exceeds 27-point budget (${spent} spent).`
      });
    } else if (spent < POINT_BUY_BUDGET) {
      issues.push({
        severity: 'warning',
        step: 'abilities',
        message: `You have ${POINT_BUY_BUDGET - spent} unspent Point Buy point(s).`
      });
    }
  }

  return issues;
}
