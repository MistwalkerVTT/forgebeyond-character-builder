import type { AbilityKey, SkillKey, SpellUpcastData, StatModifier } from './character';

export interface CompendiumSpecies {
  id: string;
  name: string;
  baseRaceName?: string;
  edition: '2024' | '2014';
  source: string;
  size: 'Tiny' | 'Small' | 'Medium' | 'Large';
  speed: number;
  darkvision: number;
  description: string;
  avatarUrl?: string;
  abilityBonuses?: Partial<Record<AbilityKey, number>>;
  languages: string[];
  traits: { name: string; snippet?: string; description: string; activation?: string; requiredLevel?: number }[];
  isLegacy?: boolean;
}

export interface CompendiumSubclass {
  id: string;
  classId: string;
  name: string;
  edition: '2024' | '2014';
  source: string;
  description: string;
  features: { name: string; level: number; snippet?: string; description: string }[];
}

export interface CompendiumClass {
  id: string;
  name: string;
  edition: '2024' | '2014';
  source: string;
  hitDie: number;
  primaryAbilities: AbilityKey[];
  savingThrows: AbilityKey[];
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  skillCount: number;
  skillChoices: SkillKey[];
  subclassLevel: number;
  subclassTitle: string;
  canCastSpells: boolean;
  spellcastingAbility?: AbilityKey | null;
  casterProgression: 'full' | 'half' | 'third' | 'pact' | 'none';
  description: string;
  equipmentDescription?: string;
  startingEquipmentOptions?: { label: string; items: string[] }[];
  startingGoldFormula?: string;
  avatarUrl?: string;
  iconUrl?: string;
  features: { name: string; level: number; snippet?: string; description: string }[];
  subclasses: CompendiumSubclass[];
  isLegacy?: boolean;
}

export interface CompendiumBackground {
  id: string;
  name: string;
  edition: '2024' | '2014';
  source: string;
  description: string;
  skills: SkillKey[];
  tools: string[];
  languagesCount?: number;
  abilityOptions?: AbilityKey[]; // 2024 backgrounds grant +2/+1 or +1/+1/+1 among 3 abilities
  originFeatName?: string;
  featureName?: string;
  featureDescription?: string;
  equipmentDescription?: string;
  startingGold?: number;
  isLegacy?: boolean;
}

export interface CompendiumFeat {
  id: string;
  name: string;
  edition: '2024' | '2014';
  category?: 'Origin' | 'General' | 'Fighting Style' | 'Epic Boon';
  source: string;
  prerequisite?: string;
  snippet?: string;
  description: string;
  abilityBonuses?: Partial<Record<AbilityKey, number>>;
  activation?: string;
  isRepeatable?: boolean;
  modifiers?: StatModifier[];
  isLegacy?: boolean;
}

export interface CompendiumSpell {
  id: string;
  name: string;
  level: number; // 0..9
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes: string[];
  description: string;
  higherLevels?: string;
  upcastData?: SpellUpcastData;
  cantripScaling?: boolean;
  damageDice?: string;
  damageType?: string;
  saveAbility?: AbilityKey;
  isAttack?: boolean;
  edition: '2024' | '2014';
  source: string;
}

export interface CompendiumItem {
  id: string;
  name: string;
  category: 'weapon' | 'armor' | 'shield' | 'gear' | 'potion' | 'wondrous' | 'ring' | 'rod' | 'staff' | 'wand' | 'tool' | 'ammunition' | 'container';
  weight: number;
  cost?: string;
  rarity?: string;
  isMagical?: boolean;
  requiresAttunement?: boolean;
  description: string;
  damageDice?: string;
  damageType?: string;
  versatileDice?: string;
  weaponRange?: string;
  properties?: string[];
  armorType?: 'light' | 'medium' | 'heavy' | 'shield';
  baseAc?: number;
  maxDexBonus?: number | null;
  stealthDisadvantage?: boolean;
  strRequirement?: number;
  attackBonus?: number;
  damageBonus?: number;
  acBonus?: number;
  modifiers?: StatModifier[];
  source: string;
}

export interface CompendiumMonster {
  id: string;
  name: string;
  cr: number;
  crLabel: string;
  size: string;
  type: string;
  alignment?: string;
  ac: number;
  acNotes?: string;
  hp: number;
  hitDice?: string;
  speed: string;
  walkSpeed?: number;
  swimSpeed?: number;
  flySpeed?: number;
  climbSpeed?: number;
  burrowSpeed?: number;
  abilities: Record<AbilityKey, number>;
  senses?: string;
  languages?: string;
  resistances?: string[];
  immunities?: string[];
  traits?: { name: string; description: string }[];
  actions?: { name: string; description: string }[];
  avatarUrl?: string;
  edition: '2024' | '2014';
  source: string;
  isLegacy?: boolean;
}

export interface CompendiumRule {
  id: string;
  category: 'condition' | 'action' | 'weaponProperty' | 'rule';
  name: string;
  snippet?: string;
  description: string;
  source: string;
}

export interface CompendiumCatalog {
  syncedAt: string | null;
  cobaltConnected: boolean;
  counts: {
    species: number;
    classes: number;
    backgrounds: number;
    feats: number;
    spells: number;
    items: number;
    monsters?: number;
    rules?: number;
  };
  species: CompendiumSpecies[];
  classes: CompendiumClass[];
  backgrounds: CompendiumBackground[];
  feats: CompendiumFeat[];
  spells: CompendiumSpell[];
  items: CompendiumItem[];
  monsters?: CompendiumMonster[];
  rules?: CompendiumRule[];
}
