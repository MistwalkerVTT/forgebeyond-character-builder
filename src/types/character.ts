export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type RulesEdition = '2024' | '2014' | 'both';

export type ProficiencyLevel = 'none' | 'half' | 'proficient' | 'expertise';

export type SkillKey =
  | 'acrobatics'
  | 'animalHandling'
  | 'arcana'
  | 'athletics'
  | 'deception'
  | 'history'
  | 'insight'
  | 'intimidation'
  | 'investigation'
  | 'medicine'
  | 'nature'
  | 'perception'
  | 'performance'
  | 'persuasion'
  | 'religion'
  | 'sleightOfHand'
  | 'stealth'
  | 'survival';

export interface SkillDefinition {
  key: SkillKey;
  label: string;
  ability: AbilityKey;
}

export const SKILLS: SkillDefinition[] = [
  { key: 'acrobatics', label: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', label: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', label: 'Arcana', ability: 'int' },
  { key: 'athletics', label: 'Athletics', ability: 'str' },
  { key: 'deception', label: 'Deception', ability: 'cha' },
  { key: 'history', label: 'History', ability: 'int' },
  { key: 'insight', label: 'Insight', ability: 'wis' },
  { key: 'intimidation', label: 'Intimidation', ability: 'cha' },
  { key: 'investigation', label: 'Investigation', ability: 'int' },
  { key: 'medicine', label: 'Medicine', ability: 'wis' },
  { key: 'nature', label: 'Nature', ability: 'int' },
  { key: 'perception', label: 'Perception', ability: 'wis' },
  { key: 'performance', label: 'Performance', ability: 'cha' },
  { key: 'persuasion', label: 'Persuasion', ability: 'cha' },
  { key: 'religion', label: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', label: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', label: 'Stealth', ability: 'dex' },
  { key: 'survival', label: 'Survival', ability: 'wis' }
];

export const ABILITIES: { key: AbilityKey; label: string; short: string }[] = [
  { key: 'str', label: 'Strength', short: 'STR' },
  { key: 'dex', label: 'Dexterity', short: 'DEX' },
  { key: 'con', label: 'Constitution', short: 'CON' },
  { key: 'int', label: 'Intelligence', short: 'INT' },
  { key: 'wis', label: 'Wisdom', short: 'WIS' },
  { key: 'cha', label: 'Charisma', short: 'CHA' }
];

export const STANDARD_CONDITIONS = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious'
] as const;

export type ConditionName = (typeof STANDARD_CONDITIONS)[number];

export interface CharacterPreferences {
  edition: RulesEdition;
  sources: {
    core2024: boolean;
    legacy2014: boolean;
    expanded: boolean;
    homebrew: boolean;
    partnered: boolean;
  };
  advancementType: 'milestone' | 'xp';
  hpType: 'fixed' | 'manual';
  usePrerequisites: boolean;
  encumbranceType: 'none' | 'standard' | 'variant';
  ignoreCoinWeight: boolean;
  abilityDisplay: 'modifier-top' | 'score-top';
  privacy: 'public' | 'unlisted' | 'private';
}

export interface ClassChoiceEntry {
  id: string;
  classId: string;
  className: string;
  edition: '2024' | '2014';
  level: number;
  hitDie: number;
  isStartingClass: boolean;
  subclassId?: string;
  subclassName?: string;
  spellcastingAbility?: AbilityKey | null;
  casterProgression?: 'full' | 'half' | 'third' | 'pact' | 'none';
  chosenSkills: SkillKey[];
  chosenExpertise: SkillKey[];
  fightingStyle?: string;
  featureChoices?: Record<string, string | string[]>; // Data-driven builder choices (Invocations, Metamagic, Land Terrain, etc.)
  hpPerLevel: Record<number, number>; // manual HP rolls per class level
  asiChoices: Record<
    number,
    {
      type: 'asi' | 'feat';
      abilityBonuses?: Partial<Record<AbilityKey, number>>;
      featId?: string;
      featName?: string;
    }
  >;
}

export interface InventoryItem {
  id: string;
  compendiumId?: string;
  name: string;
  category: 'weapon' | 'armor' | 'shield' | 'gear' | 'potion' | 'wondrous' | 'ring' | 'rod' | 'staff' | 'wand' | 'tool' | 'ammunition' | 'container';
  quantity: number;
  weight: number; // lbs per unit
  cost?: string;
  equipped: boolean;
  requiresAttunement?: boolean;
  attuned?: boolean;
  containerId: string; // 'equipment' | 'backpack' | custom container id
  isMagical?: boolean;
  rarity?: string;
  description?: string;
  // Weapon fields
  damageDice?: string;
  damageType?: string;
  versatileDice?: string;
  weaponRange?: string;
  properties?: string[]; // Finesse, Light, Heavy, Two-Handed, Thrown, Reach, Ranged, Loading, Versatile
  attackBonus?: number;
  damageBonus?: number;
  abilityOverride?: AbilityKey | 'auto';
  proficient?: boolean;
  // Armor fields
  armorType?: 'light' | 'medium' | 'heavy' | 'shield';
  baseAc?: number;
  maxDexBonus?: number | null; // null = unlimited, 2 for medium, 0 for heavy
  stealthDisadvantage?: boolean;
  strRequirement?: number;
  // Additive stat modifiers when equipped (and attuned if required)
  modifiers?: StatModifier[];
  // Container fields
  ignoresContainedWeight?: boolean; // e.g. Bag of Holding
}

export interface StatModifier {
  id: string;
  source: string;
  kind?: 'bonus' | 'set' | 'resistance' | 'immunity' | 'vulnerability' | 'advantage' | 'proficiency' | 'expertise' | 'sense' | 'extraDamage';
  target:
    | 'ac'
    | 'initiative'
    | 'speed'
    | 'maxHp'
    | 'maxHpPerLevel'
    | 'spellSaveDc'
    | 'spellAttack'
    | 'allSaves'
    | `ability:${AbilityKey}`
    | `abilitySet:${AbilityKey}`
    | `save:${AbilityKey}`
    | `skill:${SkillKey}`
    | 'passivePerception'
    | 'resistance'
    | 'immunity'
    | 'vulnerability'
    | 'advantage'
    | 'extraDamage'
    | 'sense';
  value: number;
  label?: string; // e.g., "Fire", "Initiative", "Saving Throws", "Darkvision 60 ft."
  dice?: string; // e.g., "2d6" for Flame Tongue extra damage
  damageType?: string; // e.g., "Fire", "Radiant"
  restriction?: string;
  active?: boolean;
}

export interface SpellUpcastData {
  dicePerLevel?: string; // e.g. "1d8" or "1d6"
  flatPerLevel?: number;
  extraTargetsPerLevel?: number;
  notesByLevel?: Record<number, string>;
}

export interface CharacterSpell {
  id: string;
  compendiumId?: string;
  name: string;
  level: number; // 0 = cantrip
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  description: string;
  higherLevels?: string;
  upcastData?: SpellUpcastData;
  cantripScaling?: boolean;
  damageDice?: string;
  damageType?: string;
  saveAbility?: AbilityKey;
  isAttack?: boolean;
  prepared: boolean;
  alwaysPrepared?: boolean;
  sourceClass?: string;
  usesSlot?: boolean;
}

export interface ResourceTracker {
  id: string;
  name: string;
  source: string;
  max: number;
  used: number;
  resetOn: 'short' | 'long' | 'dawn' | 'manual';
  activationType?: 'action' | 'bonus' | 'reaction' | 'special' | 'none';
  description?: string;
}

export interface CustomAction {
  id: string;
  name: string;
  activation: 'action' | 'bonus' | 'reaction' | 'other';
  attackType?: 'melee' | 'ranged' | 'spell' | 'save' | 'none';
  ability?: AbilityKey | 'none';
  proficient?: boolean;
  toHitBonus?: number;
  saveAbility?: AbilityKey;
  saveDc?: number;
  damageDice?: string;
  damageBonus?: number;
  damageType?: string;
  range?: string;
  description?: string;
}

export interface ExtraCreature {
  id: string;
  name: string;
  category: 'familiar' | 'wildshape' | 'mount' | 'companion' | 'sidekick';
  creatureType: string;
  ac: number;
  hpCurrent: number;
  hpMax: number;
  speed: string;
  cr?: string;
  abilities?: Record<AbilityKey, number>;
  attacks: { name: string; toHit: number; damage: string; notes?: string }[];
  notes?: string;
}

export interface CharacterFeature {
  id: string;
  name: string;
  sourceType: 'class' | 'subclass' | 'species' | 'background' | 'feat' | 'custom';
  sourceName: string;
  levelRequired?: number;
  snippet?: string;
  description: string;
}

export interface CharacterSheetData {
  id: string;
  ownerId: string;
  ownerName?: string;
  ddbCharacterId?: string;
  createdAt: string;
  updatedAt: string;

  // Identity
  name: string;
  avatarUrl?: string;
  sheetTheme?: 'classic' | 'arctic' | 'crimson' | 'emerald' | 'arcane';
  xp: number;
  preferences: CharacterPreferences;

  // Core Choices
  speciesId?: string;
  speciesName: string;
  speciesEdition?: '2024' | '2014';
  speciesSize: 'Tiny' | 'Small' | 'Medium' | 'Large';
  speciesSpeed: number;
  speciesDarkvision: number;
  speciesAbilityBonuses: Partial<Record<AbilityKey, number>>;
  speciesLanguages: string[];
  speciesTraits: CharacterFeature[];

  backgroundId?: string;
  backgroundName: string;
  backgroundEdition?: '2024' | '2014';
  backgroundAbilityBonuses: Partial<Record<AbilityKey, number>>;
  backgroundSkills: SkillKey[];
  backgroundTools: string[];
  backgroundLanguages: string[];
  backgroundOriginFeatId?: string;
  backgroundOriginFeatName?: string;
  backgroundFeature?: { name: string; description: string };

  classes: ClassChoiceEntry[];

  // Abilities
  abilityMethod: 'standard' | 'pointBuy' | 'manual';
  baseAbilities: Record<AbilityKey, number>;
  abilityOverrides: Partial<Record<AbilityKey, number | null>>;
  abilityBonusesManual: Partial<Record<AbilityKey, number>>;

  // Combat & Live State
  hpCurrent: number;
  hpTemp: number;
  hpMaxOverride?: number | null;
  acOverride?: number | null;
  initiativeOverride?: number | null;
  speedOverride?: number | null;
  heroicInspiration: boolean;
  deathSaves: { successes: number; failures: number };
  hitDiceUsed: Record<number, number>; // keyed by die size e.g. { 8: 1, 10: 2 }
  exhaustion: number; // 0-6
  activeConditions: ConditionName[];
  concentratingOn?: string | null;
  activeWildShapeId?: string | null;

  // Defenses & Proficiencies
  resistances: string[];
  immunities: string[];
  vulnerabilities: string[];
  conditionImmunities: string[];
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  languages: string[];
  skillOverrides: Partial<Record<SkillKey, { proficiency?: ProficiencyLevel; bonus?: number }>>;
  saveOverrides: Partial<Record<AbilityKey, { proficient?: boolean; bonus?: number }>>;

  // Spells
  spells: CharacterSpell[];
  spellSlotsUsed: Record<number, number>; // level 1..9 -> used count
  pactSlotsUsed: number;

  // Inventory & Currency
  currency: { cp: number; sp: number; ep: number; gp: number; pp: number };
  containers: { id: string; name: string; ignoresWeight?: boolean }[];
  inventory: InventoryItem[];

  // Actions, Features, Modifiers, Extras
  resources: ResourceTracker[];
  customActions: CustomAction[];
  customModifiers: StatModifier[];
  feats: CharacterFeature[];
  customFeatures: CharacterFeature[];
  extras: ExtraCreature[];

  // Description & Notes
  description: {
    alignment: string;
    faith: string;
    lifestyle: string;
    gender: string;
    eyes: string;
    size: string;
    height: string;
    hair: string;
    skin: string;
    age: string;
    weight: string;
    personalityTraits: string;
    ideals: string;
    bonds: string;
    flaws: string;
    appearance: string;
    backstory: string;
  };
  notes: {
    organizations: string;
    allies: string;
    enemies: string;
    other: string;
  };
}
