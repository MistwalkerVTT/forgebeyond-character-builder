import type { CharacterSheetData, StatModifier } from '../types/character';

export interface ActiveBuffPreset {
  id: string;
  name: string;
  summary: string;
  modifiers: StatModifier[];
}

export const STANDARD_COMBAT_BUFFS: ActiveBuffPreset[] = [
  {
    id: 'buff-pass-without-trace',
    name: 'Pass without Trace',
    summary: '+10 Stealth',
    modifiers: [
      { id: 'pwt-stealth', source: 'Pass without Trace', kind: 'bonus', target: 'skill:stealth', value: 10 }
    ]
  },
  {
    id: 'buff-shield',
    name: 'Shield',
    summary: '+5 AC (until next turn)',
    modifiers: [
      { id: 'shield-ac', source: 'Shield Spell', kind: 'bonus', target: 'ac', value: 5 }
    ]
  },
  {
    id: 'buff-shield-of-faith',
    name: 'Shield of Faith',
    summary: '+2 AC',
    modifiers: [
      { id: 'sof-ac', source: 'Shield of Faith', kind: 'bonus', target: 'ac', value: 2 }
    ]
  },
  {
    id: 'buff-bless',
    name: 'Bless',
    summary: '+1d4 Attacks & Saves',
    modifiers: [
      { id: 'bless-adv', source: 'Bless', kind: 'advantage', target: 'advantage', value: 1, label: '+1d4 Attacks & Saves' }
    ]
  },
  {
    id: 'buff-haste',
    name: 'Haste',
    summary: '+2 AC, +30 ft. Speed, Adv DEX Saves',
    modifiers: [
      { id: 'haste-ac', source: 'Haste', kind: 'bonus', target: 'ac', value: 2 },
      { id: 'haste-spd', source: 'Haste', kind: 'bonus', target: 'speed', value: 30 },
      { id: 'haste-dex', source: 'Haste', kind: 'advantage', target: 'advantage', value: 1, label: 'DEX Saves' }
    ]
  },
  {
    id: 'buff-rage',
    name: 'Rage',
    summary: 'BPS Resistance, Adv STR',
    modifiers: [
      { id: 'rage-b', source: 'Rage', kind: 'resistance', target: 'resistance', value: 1, label: 'Bludgeoning' },
      { id: 'rage-p', source: 'Rage', kind: 'resistance', target: 'resistance', value: 1, label: 'Piercing' },
      { id: 'rage-s', source: 'Rage', kind: 'resistance', target: 'resistance', value: 1, label: 'Slashing' },
      { id: 'rage-str', source: 'Rage', kind: 'advantage', target: 'advantage', value: 1, label: 'STR Checks & Saves' }
    ]
  },
  {
    id: 'buff-cover-half',
    name: 'Half Cover',
    summary: '+2 AC & DEX Saves',
    modifiers: [
      { id: 'half-ac', source: 'Half Cover', kind: 'bonus', target: 'ac', value: 2 },
      { id: 'half-dex', source: 'Half Cover', kind: 'bonus', target: 'save:dex', value: 2 }
    ]
  },
  {
    id: 'buff-cover-three-quarters',
    name: 'Three-Quarters Cover',
    summary: '+5 AC & DEX Saves',
    modifiers: [
      { id: '3q-ac', source: 'Three-Quarters Cover', kind: 'bonus', target: 'ac', value: 5 },
      { id: '3q-dex', source: 'Three-Quarters Cover', kind: 'bonus', target: 'save:dex', value: 5 }
    ]
  }
];

export const WEAPON_MASTERY_RULES: Record<string, { mastery: string; description: string }> = {
  club: { mastery: 'Slow', description: 'If you hit a creature, reduce its Speed by 10 feet until the start of your next turn.' },
  dagger: { mastery: 'Nick', description: 'Make the extra Light weapon attack as part of the Attack action instead of a Bonus Action.' },
  greatclub: { mastery: 'Push', description: 'If you hit a Large or smaller creature, push it up to 10 feet straight away.' },
  handaxe: { mastery: 'Vex', description: 'If you hit a creature and deal damage, you have Advantage on your next attack roll against it.' },
  javelin: { mastery: 'Slow', description: 'If you hit a creature, reduce its Speed by 10 feet until the start of your next turn.' },
  mace: { mastery: 'Sap', description: 'Target has Disadvantage on its next attack roll before the start of your next turn.' },
  quarterstaff: { mastery: 'Topple', description: 'Target must succeed on a CON save (DC 8 + PB + Ability Mod) or fall Prone.' },
  scimitar: { mastery: 'Nick', description: 'Make the extra Light weapon attack as part of the Attack action instead of a Bonus Action.' },
  shortsword: { mastery: 'Vex', description: 'If you hit a creature and deal damage, you have Advantage on your next attack roll against it.' },
  longsword: { mastery: 'Sap', description: 'Target has Disadvantage on its next attack roll before the start of your next turn.' },
  rapier: { mastery: 'Vex', description: 'If you hit a creature and deal damage, you have Advantage on your next attack roll against it.' },
  greatsword: { mastery: 'Graze', description: 'If your attack misses, deal damage equal to the ability modifier used for the attack.' },
  greataxe: { mastery: 'Cleave', description: 'Once per turn on a hit, make another melee attack against a second creature within 5 ft.' },
  battleaxe: { mastery: 'Topple', description: 'Target must succeed on a CON save or fall Prone.' },
  warhammer: { mastery: 'Push', description: 'Push a Large or smaller target up to 10 feet straight away on a hit.' },
  longbow: { mastery: 'Slow', description: 'Reduce target Speed by 10 feet until the start of your next turn.' },
  shortbow: { mastery: 'Vex', description: 'Gain Advantage on your next attack roll against the target.' },
  crossbow: { mastery: 'Slow', description: 'Reduce target Speed by 10 feet until the start of your next turn.' }
};

export function getWeaponMasteryForName(weaponName: string): { mastery: string; description: string } | null {
  const lower = weaponName.toLowerCase();
  for (const [needle, info] of Object.entries(WEAPON_MASTERY_RULES)) {
    if (lower.includes(needle)) return info;
  }
  return null;
}

export interface CurrencyState {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

/**
 * Spends an amount in CP/SP/GP/PP and automatically makes change across denominations
 * if needed (matching D&D Beyond's currency manager).
 */
export function applyCurrencyTransaction(
  current: CurrencyState,
  delta: Partial<CurrencyState>,
  mode: 'add' | 'spend'
): { next: CurrencyState; insufficient: boolean } {
  if (mode === 'add') {
    return {
      next: {
        cp: Math.max(0, (current.cp || 0) + (delta.cp || 0)),
        sp: Math.max(0, (current.sp || 0) + (delta.sp || 0)),
        ep: Math.max(0, (current.ep || 0) + (delta.ep || 0)),
        gp: Math.max(0, (current.gp || 0) + (delta.gp || 0)),
        pp: Math.max(0, (current.pp || 0) + (delta.pp || 0))
      },
      insufficient: false
    };
  }

  const totalCp =
    (current.cp || 0) +
    (current.sp || 0) * 10 +
    (current.ep || 0) * 50 +
    (current.gp || 0) * 100 +
    (current.pp || 0) * 1000;

  const costCp =
    (delta.cp || 0) +
    (delta.sp || 0) * 10 +
    (delta.ep || 0) * 50 +
    (delta.gp || 0) * 100 +
    (delta.pp || 0) * 1000;

  if (costCp > totalCp) {
    return { next: current, insufficient: true };
  }

  // If each individual denomination has enough, subtract directly without breaking larger coins
  if (
    (current.cp || 0) >= (delta.cp || 0) &&
    (current.sp || 0) >= (delta.sp || 0) &&
    (current.ep || 0) >= (delta.ep || 0) &&
    (current.gp || 0) >= (delta.gp || 0) &&
    (current.pp || 0) >= (delta.pp || 0)
  ) {
    return {
      next: {
        cp: (current.cp || 0) - (delta.cp || 0),
        sp: (current.sp || 0) - (delta.sp || 0),
        ep: (current.ep || 0) - (delta.ep || 0),
        gp: (current.gp || 0) - (delta.gp || 0),
        pp: (current.pp || 0) - (delta.pp || 0)
      },
      insufficient: false
    };
  }

  // Otherwise automatically make change into PP/GP/SP/CP
  let rem = totalCp - costCp;
  const pp = Math.floor(rem / 1000);
  rem %= 1000;
  const gp = Math.floor(rem / 100);
  rem %= 100;
  const sp = Math.floor(rem / 10);
  const cp = rem % 10;
  return { next: { pp, gp, ep: 0, sp, cp }, insufficient: false };
}

export function toggleCombatBuff(character: CharacterSheetData, buffId: string): CharacterSheetData {
  const preset = STANDARD_COMBAT_BUFFS.find((b) => b.id === buffId);
  if (!preset) return character;
  const ids = new Set(preset.modifiers.map((m) => m.id));
  const isActive = (character.customModifiers || []).some((m) => ids.has(m.id));
  if (isActive) {
    return {
      ...character,
      customModifiers: (character.customModifiers || []).filter((m) => !ids.has(m.id))
    };
  }
  return {
    ...character,
    customModifiers: [...(character.customModifiers || []), ...preset.modifiers.map((m) => ({ ...m, active: true }))]
  };
}

export function isCombatBuffActive(character: CharacterSheetData, buffId: string): boolean {
  const preset = STANDARD_COMBAT_BUFFS.find((b) => b.id === buffId);
  if (!preset) return false;
  const firstId = preset.modifiers[0]?.id;
  return Boolean(firstId && (character.customModifiers || []).some((m) => m.id === firstId && m.active !== false));
}
