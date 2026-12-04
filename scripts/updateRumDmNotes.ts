import { computeCharacter } from '../src/engine/characterCalculator';
import type { CharacterSheetData } from '../src/types/character';

const BASE = 'https://forgebeyond-character-builder.onrender.com';
const res = await fetch(`${BASE}/api/characters/rum-coastal-crusher`);
if (!res.ok) {
  console.error('FETCH_RUM_FAILED:', res.status);
  process.exit(1);
}
const { character }: { character: CharacterSheetData } = await res.json();

// 1. Polar Bear d10 Hit Dice (8d10 -> 76 Max HP with +3 CON fixed average)
character.classes = character.classes.map((c) => ({
  ...c,
  hitDie: 10
}));
character.hpCurrent = 76;

// 2. Cold Damage Resistance
character.resistances = ['Cold'];

// 3. Confirmed Size (Large 10x10 ft.), Speed (40 ft. walk / 30 ft. swim), Natural Armor (13 + DEX = 14)
character.speciesSize = 'Large';
character.speciesSpeed = 40;

// 4. Update Species Traits with Trevor's exact rulings (including Multiattack + Cold Resistance + Standard Spellcasting Components)
character.speciesTraits = [
  {
    id: 'rum-trait-multiattack',
    name: 'Multiattack (Polar Bear)',
    sourceType: 'species',
    sourceName: 'Awakened Polar Bear',
    snippet: 'Make two Rend attacks when taking the Attack action.',
    description: 'Using modern Polar Bear attacks approved by Trevor: when you take the Attack action, you can make two Rend attacks (STR + PB = +5 to hit, 1d8 + STR = 1d8+2 Slashing damage).'
  },
  {
    id: 'rum-trait-cold-res',
    name: 'Cold Resistance',
    sourceType: 'species',
    sourceName: 'Awakened Polar Bear',
    snippet: 'Resistance to Cold damage.',
    description: 'You have Resistance to Cold damage and Advantage on saving throws against extreme cold and cold-weather hazards.'
  },
  {
    id: 'rum-trait-smell',
    name: 'Keen Smell',
    sourceType: 'species',
    sourceName: 'Awakened Polar Bear',
    snippet: 'Advantage on Wisdom (Perception) checks relying on smell (Passive 23).',
    description: 'You have Advantage on Wisdom (Perception) checks that rely on smell. Large size (10x10 ft. space). Walk 40 ft., Swim 30 ft.'
  },
  {
    id: 'rum-trait-casting',
    name: 'Bear Casting & Limitations',
    sourceType: 'species',
    sourceName: 'Awakened Polar Bear',
    snippet: 'Normal spellcasting via growls, gestures, runes & vest (standard restrictions & component costs apply). No conventional weapons, armor, or shields.',
    description: 'Natural Armor: 13 + DEX modifier (AC 14). No conventional weapons, armor, or shields. Normal spellcasting through your growls, gestures, runes, and vest—standard spellcasting restrictions and component costs still apply. You understand Common but cannot speak it normally, with Wulken acting as your interpreter.'
  },
  {
    id: 'rum-trait-locked',
    name: 'Locked Polar Bear Form & Wild Shape',
    sourceType: 'species',
    sourceName: 'Awakened Polar Bear',
    snippet: 'Polar bear body uses d10 Hit Dice (76 HP at Lvl 8); Wild Shape transforms into other beasts (up to CR 1).',
    description: 'Your polar bear body is your permanent chassis (d10 Hit Dice). You retain all normal Level 8 Coast Druid spellcasting and class features, including Wild Shape into other beasts up to CR 1.'
  }
];

// 5. Replace old Bite/Claws with Trevor's modern Polar Bear Rend attack (keeps all other gear intact)
const nonWeaponGear = character.inventory.filter(
  (it) => it.id !== 'rum-wpn-bite' && it.id !== 'rum-wpn-claws' && it.id !== 'rum-wpn-rend'
);
character.inventory = [
  ...nonWeaponGear,
  {
    id: 'rum-wpn-rend',
    name: 'Rend (Multiattack ×2)',
    category: 'weapon',
    damageDice: '1d8',
    damageType: 'Slashing',
    weaponRange: '5 ft.',
    properties: ['Natural Weapon', 'Multiattack (2× Rend)', 'Non-Lethal Option'],
    abilityOverride: 'str',
    proficient: true,
    quantity: 1,
    weight: 0,
    equipped: true,
    containerId: 'equipment',
    description: 'Modern Polar Bear attack (approved by Trevor): Multiattack — make two Rend attacks. Melee Attack Roll: STR + Proficiency (+5), reach 5 ft. Hit: 1d8 + STR (1d8+2) Slashing damage.'
  }
];

// 6. Update Notes with Trevor's confirmed rulings
character.notes = {
  ...character.notes,
  other:
    'DM (TREVOR) CONFIRMED POLAR BEAR RULINGS:\n' +
    '• Hit Dice: d10 (76 Max HP at Level 8 fixed average with +3 CON)\n' +
    '• Size: Large (10x10 ft. space)\n' +
    '• Speed: 40 ft. Walking / 30 ft. Swimming\n' +
    '• Natural Armor: 13 + DEX modifier (AC 14)\n' +
    '• Attacks: Multiattack (2× Rend) — +5 to hit (STR + PB), 1d8+2 Slashing (1d8 + STR)\n' +
    '• Defenses: Resistance to Cold damage\n' +
    '• Senses: Advantage on Perception checks relying on smell (Passive 18 / 23 by smell)\n' +
    '• Gear Limits: No conventional weapons, armor, or shields\n' +
    '• Spellcasting: Normal via growls, gestures, runes & vest (standard restrictions & component costs apply)\n' +
    '• Speech: Understands Common but cannot speak it normally; Wulken acts as interpreter.'
};

const comp = computeCharacter(character);
console.log('VERIFIED_UPDATED_RUM:', {
  level: comp.totalLevel,
  hitDice: comp.hitDice,
  maxHp: comp.maxHp.total,
  ac: comp.ac.total,
  size: character.speciesSize,
  speed: comp.speed.total,
  resistances: character.resistances,
  hasPortrait: Boolean(character.avatarUrl?.startsWith('data:image/')),
  attacks: comp.attacks.map((a) => `${a.name}: +${a.toHit} (${a.damageDice}+${a.damageBonus} ${a.damageType})`)
});

const putRes = await fetch(`${BASE}/api/characters/rum-coastal-crusher`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ character })
});
console.log('SAVED_UPDATED_RUM:', putRes.status);
if (!putRes.ok) process.exit(1);
