import type { ConditionName } from '../types/character';

export const CONDITION_RULES: Record<ConditionName, string> = {
  Blinded: 'Automatically fail sight-based checks. Your attack rolls have Disadvantage; attacks against you have Advantage.',
  Charmed: 'You cannot attack or target the charmer with harmful abilities/effects. The charmer has Advantage on social checks against you.',
  Deafened: 'You cannot hear and automatically fail any ability check that requires hearing.',
  Frightened: 'Disadvantage on ability checks and attack rolls while the source of fear is in line of sight; cannot willingly move closer.',
  Grappled: 'Your Speed becomes 0 and cannot benefit from bonuses to Speed. Ends if the grappler is Incapacitated or you are moved out of reach.',
  Incapacitated: 'You cannot take Actions, Bonus Actions, or Reactions, and you lose Concentration.',
  Invisible: 'Your attack rolls have Advantage; attack rolls against you have Disadvantage. You have Advantage on Initiative.',
  Paralyzed: 'Incapacitated, Speed 0, automatically fail STR & DEX saves. Attacks against you have Advantage and auto-crit within 5 ft.',
  Petrified: 'Incapacitated, Speed 0, Resistance to all damage, Immune to Poison/Disease, automatically fail STR & DEX saves.',
  Poisoned: 'You have Disadvantage on attack rolls and ability checks.',
  Prone: 'Only movement is crawling (half speed). Your attack rolls have Disadvantage; melee attacks within 5 ft. have Advantage against you.',
  Restrained: 'Speed becomes 0. Your attack rolls and DEX saving throws have Disadvantage; attacks against you have Advantage.',
  Stunned: 'Incapacitated, automatically fail STR & DEX saves, and attack rolls against you have Advantage.',
  Unconscious: 'Incapacitated, Prone, drop everything held, auto-fail STR & DEX saves; attacks within 5 ft. auto-crit.'
};

export interface ConditionRollFlags {
  attackRoll: 'adv' | 'dis' | null;
  abilityCheck: 'adv' | 'dis' | null;
  dexSave: 'adv' | 'dis' | null;
  speedZero: boolean;
  speedPenaltyFt: number;
  d20Penalty: number;
  activeNotes: string[];
}

export function getConditionRollFlags(
  conditions: ConditionName[],
  exhaustion = 0,
  edition: '2024' | '2014' | 'both' = '2024'
): ConditionRollFlags {
  const set = new Set(conditions || []);
  const hasAdvAtk = set.has('Invisible');
  const hasDisAtk =
    set.has('Blinded') ||
    set.has('Frightened') ||
    set.has('Poisoned') ||
    set.has('Prone') ||
    set.has('Restrained');

  let attackRoll: 'adv' | 'dis' | null = null;
  if (hasAdvAtk && !hasDisAtk) attackRoll = 'adv';
  else if (hasDisAtk && !hasAdvAtk) attackRoll = 'dis';

  const hasDisCheck =
    set.has('Frightened') || set.has('Poisoned') || (edition === '2014' && exhaustion >= 1);
  const hasDisDexSave = set.has('Restrained') || (edition === '2014' && exhaustion >= 3);
  const speedZero =
    set.has('Grappled') ||
    set.has('Restrained') ||
    set.has('Paralyzed') ||
    set.has('Petrified') ||
    set.has('Unconscious') ||
    (edition === '2014' && exhaustion >= 5);

  const clampedExh = Math.max(0, Math.min(6, exhaustion || 0));
  const speedPenaltyFt = edition === '2024' ? clampedExh * 5 : 0;
  const d20Penalty = edition === '2024' ? clampedExh * -2 : 0;

  const activeNotes: string[] = [];
  if (clampedExh > 0) {
    activeNotes.push(
      edition === '2024'
        ? `Exhaustion ${clampedExh}: ${d20Penalty} to d20 Tests, -${speedPenaltyFt} ft. Speed`
        : `Exhaustion ${clampedExh} active`
    );
  }
  for (const c of conditions || []) {
    activeNotes.push(c);
  }

  return {
    attackRoll,
    abilityCheck: hasDisCheck ? 'dis' : null,
    dexSave: hasDisDexSave ? 'dis' : null,
    speedZero,
    speedPenaltyFt,
    d20Penalty,
    activeNotes
  };
}

/** Standard 5e Concentration Saving Throw DC: max(10, floor(damage / 2)) */
export function getConcentrationSaveDc(damage: number): number {
  return Math.max(10, Math.floor(Math.max(0, damage) / 2));
}

/** Doubles all XdY dice terms for a Critical Hit while keeping flat modifiers unchanged. */
export function doubleDiceForCrit(formula: string): string {
  return formula.replace(/(\d+)d(\d+)/gi, (_match, countStr, sidesStr) => {
    const doubled = parseInt(countStr, 10) * 2;
    return `${doubled}d${sidesStr}`;
  });
}

export interface WildShapeDamageResult {
  nextExtras: import('../types/character').ExtraCreature[];
  nextHpCurrent: number;
  nextHpTemp: number;
  nextActiveWildShapeId: string | null;
  reverted: boolean;
  overflowDamage: number;
}

/**
 * Applies damage while in an Active Wild Shape / Polymorph form:
 * Beast HP absorbs damage first; any excess carries over to Temp HP -> Character HP
 * and automatically reverts the character out of Beast form.
 */
export function applyWildShapeDamage(
  character: import('../types/character').CharacterSheetData,
  damage: number
): WildShapeDamageResult | null {
  if (!character.activeWildShapeId || damage <= 0) return null;
  const activeForm = character.extras.find((e) => e.id === character.activeWildShapeId);
  if (!activeForm) return null;

  const absorbedByForm = Math.min(activeForm.hpCurrent, damage);
  const nextFormHp = activeForm.hpCurrent - absorbedByForm;
  let overflow = damage - absorbedByForm;
  const reverted = nextFormHp <= 0;

  let nextTemp = character.hpTemp;
  let nextHp = character.hpCurrent;
  if (overflow > 0) {
    if (nextTemp > 0) {
      const tempAbs = Math.min(nextTemp, overflow);
      nextTemp -= tempAbs;
      overflow -= tempAbs;
    }
    nextHp = Math.max(0, nextHp - overflow);
  }

  return {
    nextExtras: character.extras.map((e) => (e.id === activeForm.id ? { ...e, hpCurrent: nextFormHp } : e)),
    nextHpCurrent: nextHp,
    nextHpTemp: nextTemp,
    nextActiveWildShapeId: reverted ? null : character.activeWildShapeId,
    reverted,
    overflowDamage: damage - absorbedByForm
  };
}
