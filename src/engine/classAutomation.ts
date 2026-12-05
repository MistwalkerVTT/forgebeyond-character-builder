import type { CharacterSheetData } from '../types/character';
import type { ComputedCharacter } from './characterCalculator';

export function getClassLevelByName(char: CharacterSheetData, needle: string): number {
  const low = needle.toLowerCase();
  return char.classes
    .filter((c) => c.className.toLowerCase().includes(low))
    .reduce((sum, c) => sum + (c.level || 0), 0);
}

/** Barbarian Rage bonus damage on STR melee attacks (PHB 2014 & 2024) */
export function getBarbarianRageDamage(barbarianLevel: number): number {
  if (barbarianLevel >= 16) return 4;
  if (barbarianLevel >= 9) return 3;
  if (barbarianLevel >= 1) return 2;
  return 0;
}

/** Rogue Sneak Attack dice formula (PHB 2014 & 2024) */
export function getRogueSneakAttackDice(rogueLevel: number): string | null {
  if (rogueLevel < 1) return null;
  const diceCount = Math.ceil(rogueLevel / 2);
  return `${diceCount}d6`;
}

/** Paladin Divine Smite Radiant damage formula (2d8 for 1st-level slot + 1d8/slot level, cap 5d8 base + 1d8 vs Undead/Fiend) */
export function getPaladinSmiteDice(slotLevel: number, vsUndeadOrFiend = false): string {
  const clampedSlot = Math.max(1, Math.min(9, slotLevel));
  const baseDice = Math.min(5, 1 + clampedSlot);
  const totalDice = baseDice + (vsUndeadOrFiend ? 1 : 0);
  return `${totalDice}d8`;
}

/** Monk Martial Arts die scaling (2024 PHB: d6 -> d8 -> d10 -> d12) */
export function getMonkMartialArtsDie(monkLevel: number): string | null {
  if (monkLevel >= 17) return '1d12';
  if (monkLevel >= 11) return '1d10';
  if (monkLevel >= 5) return '1d8';
  if (monkLevel >= 1) return '1d6';
  return null;
}

/** Checks whether a character selected a specific Eldritch Invocation in Builder choices or custom features */
export function hasWarlockInvocation(char: CharacterSheetData, invocationName: string): boolean {
  const needle = invocationName.toLowerCase();
  for (const cls of char.classes) {
    const choices = cls.featureChoices || {};
    for (const val of Object.values(choices)) {
      if (typeof val === 'string' && val.toLowerCase().includes(needle)) return true;
      if (Array.isArray(val) && val.some((v) => v.toLowerCase().includes(needle))) return true;
    }
  }
  return (char.customFeatures || []).some((f) => f.name.toLowerCase().includes(needle));
}

/** Blood Hunter Hemocraft / Crimson Rite die scaling */
export function getBloodHunterHemocraftDie(bhLevel: number): string | null {
  if (bhLevel >= 17) return '1d10';
  if (bhLevel >= 11) return '1d8';
  if (bhLevel >= 5) return '1d6';
  if (bhLevel >= 1) return '1d4';
  return null;
}

export interface ClassAutomationSummary {
  barbarianLevel: number;
  rageDamage: number;
  rogueLevel: number;
  sneakAttackDice: string | null;
  paladinLevel: number;
  monkLevel: number;
  martialArtsDie: string | null;
  warlockLevel: number;
  hasAgonizingBlast: boolean;
  agonizingBlastMod: number;
  hasArmorOfShadows: boolean;
  hasDevilsSight: boolean;
  bloodHunterLevel: number;
  crimsonRiteDie: string | null;
  artificerLevel: number;
  flashOfGeniusBonus: number;
}

export function getClassAutomationSummary(
  char: CharacterSheetData,
  computed: ComputedCharacter
): ClassAutomationSummary {
  const barbarianLevel = getClassLevelByName(char, 'barbarian');
  const rogueLevel = getClassLevelByName(char, 'rogue');
  const paladinLevel = getClassLevelByName(char, 'paladin');
  const monkLevel = getClassLevelByName(char, 'monk');
  const warlockLevel = getClassLevelByName(char, 'warlock');
  const bloodHunterLevel = getClassLevelByName(char, 'blood hunter');
  const artificerLevel = getClassLevelByName(char, 'artificer');
  const hasAgonizing = warlockLevel > 0 && hasWarlockInvocation(char, 'agonizing blast');

  return {
    barbarianLevel,
    rageDamage: getBarbarianRageDamage(barbarianLevel),
    rogueLevel,
    sneakAttackDice: getRogueSneakAttackDice(rogueLevel),
    paladinLevel,
    monkLevel,
    martialArtsDie: getMonkMartialArtsDie(monkLevel),
    warlockLevel,
    hasAgonizingBlast: hasAgonizing,
    agonizingBlastMod: hasAgonizing ? Math.max(1, computed.abilities.cha.modifier) : 0,
    hasArmorOfShadows: warlockLevel > 0 && hasWarlockInvocation(char, 'armor of shadows'),
    hasDevilsSight: warlockLevel > 0 && hasWarlockInvocation(char, 'devil'),
    bloodHunterLevel,
    crimsonRiteDie: bloodHunterLevel >= 2 ? getBloodHunterHemocraftDie(bloodHunterLevel) : null,
    artificerLevel,
    flashOfGeniusBonus: artificerLevel >= 7 ? Math.max(1, computed.abilities.int.modifier) : 0
  };
}
