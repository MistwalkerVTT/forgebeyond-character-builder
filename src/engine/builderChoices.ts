import type { ClassChoiceEntry } from '../types/character';

export interface BuilderFeatureChoiceDef {
  id: string;
  label: string;
  minLevel: number;
  maxSelections: number;
  options: string[];
  hint?: string;
}

const FIGHTING_STYLES = [
  'Archery (+2 ranged attack)',
  'Defense (+1 AC in armor)',
  'Dueling (+2 damage with one-handed melee)',
  'Great Weapon Fighting (reroll 1–2 damage)',
  'Protection (Reaction impose disadvantage)',
  'Two-Weapon Fighting (add mod to off-hand)',
  'Blind Fighting (Blindsight 10 ft.)',
  'Interception (reduce ally damage by 1d10+PB)',
  'Thrown Weapon Fighting (+2 thrown damage)',
  'Unarmed Fighting (1d6/1d8 unarmed strikes)'
];

const LAND_TERRAINS_2014 = ['Arctic', 'Coast', 'Desert', 'Forest', 'Grassland', 'Mountain', 'Swamp', 'Underdark'];
const LAND_TERRAINS_2024 = ['Arid', 'Polar', 'Temperate', 'Tropical'];

const METAMAGIC_OPTIONS = [
  'Careful Spell',
  'Distant Spell',
  'Empowered Spell',
  'Extended Spell',
  'Heightened Spell',
  'Quickened Spell',
  'Seeking Spell',
  'Subtle Spell',
  'Transmuted Spell',
  'Twinned Spell'
];

const ELDRITCH_INVOCATIONS = [
  'Agonizing Blast',
  'Armor of Shadows',
  'Devil\'s Sight',
  'Eldritch Mind',
  'Fiendish Vigor',
  'Lessons of the First Ones',
  'Mask of Many Faces',
  'Misty Visions',
  'Pact of the Blade',
  'Pact of the Chain',
  'Pact of the Tome',
  'Repelling Blast',
  'Thirsting Blade'
];

const DRACONIC_ANCESTRIES = [
  'Black (Acid)',
  'Blue (Lightning)',
  'Brass (Fire)',
  'Bronze (Lightning)',
  'Copper (Acid)',
  'Gold (Fire)',
  'Green (Poison)',
  'Red (Fire)',
  'Silver (Cold)',
  'White (Cold)'
];

export function getBuilderChoicesForClass(cls: ClassChoiceEntry): BuilderFeatureChoiceDef[] {
  const name = cls.className.toLowerCase();
  const sub = (cls.subclassName || '').toLowerCase();
  const lvl = cls.level;
  const out: BuilderFeatureChoiceDef[] = [];

  if (name.includes('fighter') && lvl >= 1) {
    out.push({
      id: 'fighting-style',
      label: 'Fighting Style',
      minLevel: 1,
      maxSelections: 1,
      options: FIGHTING_STYLES,
      hint: 'Applies automatically to AC / attacks where applicable.'
    });
  }
  if ((name.includes('paladin') || name.includes('ranger')) && lvl >= 2) {
    out.push({
      id: 'fighting-style',
      label: 'Fighting Style',
      minLevel: 2,
      maxSelections: 1,
      options: FIGHTING_STYLES
    });
  }
  if (name.includes('druid') && sub.includes('land') && lvl >= 3) {
    const is2024 = cls.edition === '2024';
    out.push({
      id: 'land-terrain',
      label: is2024 ? 'Circle of the Land — Land Type (2024)' : 'Circle of the Land — Terrain (2014)',
      minLevel: 3,
      maxSelections: 1,
      options: is2024 ? LAND_TERRAINS_2024 : LAND_TERRAINS_2014,
      hint: is2024
        ? 'Grants Always Prepared Circle Spells (may be changed after each Long Rest).'
        : 'Automatically grants Always Prepared Circle Spells for your terrain.'
    });
  }
  if (name.includes('sorcerer') && lvl >= 2) {
    const count = lvl >= 17 ? 4 : lvl >= 10 ? 3 : 2;
    out.push({
      id: 'metamagic',
      label: `Metamagic Options (Choose ${count})`,
      minLevel: 2,
      maxSelections: count,
      options: METAMAGIC_OPTIONS
    });
  }
  if (name.includes('sorcerer') && sub.includes('draconic') && lvl >= 1) {
    out.push({
      id: 'draconic-ancestry',
      label: 'Draconic Ancestry',
      minLevel: 1,
      maxSelections: 1,
      options: DRACONIC_ANCESTRIES
    });
  }
  if (name.includes('cleric') && lvl >= 1 && cls.edition === '2024') {
    out.push({
      id: 'divine-order',
      label: 'Divine Order',
      minLevel: 1,
      maxSelections: 1,
      options: ['Protector (Heavy Armor & Martial Weapons)', 'Thaumaturge (+1 Cantrip & +WIS to Arcana/Religion)']
    });
  }
  if (name.includes('druid') && lvl >= 1 && cls.edition === '2024') {
    out.push({
      id: 'primal-order',
      label: 'Primal Order',
      minLevel: 1,
      maxSelections: 1,
      options: ['Magician (+1 Cantrip & +WIS to Arcana/Nature)', 'Warden (Medium Armor & Martial Weapons)']
    });
  }
  if (name.includes('warlock')) {
    const is2024 = cls.edition === '2024';
    const minInvLvl = is2024 ? 1 : 2;
    if (lvl >= minInvLvl) {
      const count = is2024
        ? lvl >= 18 ? 10 : lvl >= 15 ? 9 : lvl >= 12 ? 8 : lvl >= 9 ? 7 : lvl >= 7 ? 6 : lvl >= 5 ? 5 : lvl >= 2 ? 3 : 1
        : lvl >= 18 ? 8 : lvl >= 15 ? 7 : lvl >= 12 ? 6 : lvl >= 9 ? 5 : lvl >= 7 ? 4 : lvl >= 5 ? 3 : 2;
      out.push({
        id: 'eldritch-invocations',
        label: `Eldritch Invocations (Choose ${count})`,
        minLevel: minInvLvl,
        maxSelections: count,
        options: ELDRITCH_INVOCATIONS
      });
    }
  }

  return out;
}
