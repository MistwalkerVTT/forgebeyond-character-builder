import { v4 as uuidv4 } from 'uuid';
import type { CharacterSheetData } from '../types/character';
import { computeCharacter } from './characterCalculator';

export function createBlankCharacter(ownerId: string, ownerName?: string): CharacterSheetData {
  const now = new Date().toISOString();
  return {
    id: uuidv4(),
    ownerId,
    ownerName,
    createdAt: now,
    updatedAt: now,
    name: 'Unnamed Hero',
    avatarUrl: '',
    xp: 0,
    preferences: {
      edition: 'both',
      sources: {
        core2024: true,
        legacy2014: true,
        expanded: true,
        homebrew: true,
        partnered: false
      },
      advancementType: 'milestone',
      hpType: 'fixed',
      usePrerequisites: true,
      encumbranceType: 'standard',
      ignoreCoinWeight: false,
      abilityDisplay: 'modifier-top',
      privacy: 'public'
    },
    speciesName: 'Human',
    speciesEdition: '2024',
    speciesSize: 'Medium',
    speciesSpeed: 30,
    speciesDarkvision: 0,
    speciesAbilityBonuses: {},
    speciesLanguages: ['Common'],
    speciesTraits: [
      {
        id: 'trait-resourceful',
        name: 'Resourceful',
        sourceType: 'species',
        sourceName: 'Human',
        snippet: 'Gain Heroic Inspiration after each Long Rest.',
        description: 'You gain Heroic Inspiration whenever you finish a Long Rest.'
      }
    ],
    backgroundName: 'Soldier',
    backgroundEdition: '2024',
    backgroundAbilityBonuses: { str: 2, con: 1 },
    backgroundSkills: ['athletics', 'intimidation'],
    backgroundTools: ['Gaming Set'],
    backgroundLanguages: [],
    backgroundOriginFeatName: 'Savage Attacker',
    backgroundFeature: {
      name: 'Military Rank',
      description: 'You have a military rank from your career as a soldier.'
    },
    classes: [
      {
        id: uuidv4(),
        classId: 'srd-2024-fighter',
        className: 'Fighter',
        edition: '2024',
        level: 1,
        hitDie: 10,
        isStartingClass: true,
        spellcastingAbility: null,
        casterProgression: 'none',
        chosenSkills: ['perception', 'survival'],
        chosenExpertise: [],
        fightingStyle: 'Defense',
        hpPerLevel: {},
        asiChoices: {}
      }
    ],
    abilityMethod: 'standard',
    baseAbilities: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    abilityOverrides: {},
    abilityBonusesManual: {},
    hpCurrent: 12,
    hpTemp: 0,
    hpMaxOverride: null,
    acOverride: null,
    initiativeOverride: null,
    speedOverride: null,
    heroicInspiration: false,
    deathSaves: { successes: 0, failures: 0 },
    hitDiceUsed: {},
    exhaustion: 0,
    activeConditions: [],
    concentratingOn: null,
    resistances: [],
    immunities: [],
    vulnerabilities: [],
    conditionImmunities: [],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: ['Gaming Set'],
    languages: ['Common'],
    skillOverrides: {},
    saveOverrides: {},
    spells: [],
    spellSlotsUsed: {},
    pactSlotsUsed: 0,
    currency: { cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 },
    containers: [
      { id: 'equipment', name: 'Equipment' },
      { id: 'backpack', name: 'Backpack' }
    ],
    inventory: [
      {
        id: uuidv4(),
        name: 'Chain Mail',
        category: 'armor',
        armorType: 'heavy',
        baseAc: 16,
        maxDexBonus: 0,
        strRequirement: 13,
        stealthDisadvantage: true,
        quantity: 1,
        weight: 55,
        equipped: true,
        containerId: 'equipment',
        description: 'Heavy Armor. AC = 16.'
      },
      {
        id: uuidv4(),
        name: 'Longsword',
        category: 'weapon',
        damageDice: '1d8',
        versatileDice: '1d10',
        damageType: 'Slashing',
        weaponRange: '5 ft.',
        properties: ['Versatile (1d10)', 'Sap'],
        quantity: 1,
        weight: 3,
        equipped: true,
        proficient: true,
        containerId: 'equipment',
        description: 'Martial melee weapon.'
      },
      {
        id: uuidv4(),
        name: 'Shield',
        category: 'shield',
        armorType: 'shield',
        baseAc: 2,
        quantity: 1,
        weight: 6,
        equipped: true,
        containerId: 'equipment',
        description: '+2 bonus to Armor Class.'
      }
    ],
    resources: [
      {
        id: uuidv4(),
        name: 'Second Wind',
        source: 'Fighter',
        max: 2,
        used: 0,
        resetOn: 'short',
        activationType: 'bonus',
        description: 'As a Bonus Action, regain 1d10 + Fighter level Hit Points.'
      }
    ],
    customActions: [],
    customModifiers: [],
    feats: [],
    customFeatures: [],
    extras: [],
    description: {
      alignment: 'Neutral Good',
      faith: '',
      lifestyle: 'Modest',
      gender: '',
      eyes: '',
      size: 'Medium',
      height: '',
      hair: '',
      skin: '',
      age: '',
      weight: '',
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      appearance: '',
      backstory: ''
    },
    notes: {
      organizations: '',
      allies: '',
      enemies: '',
      other: ''
    }
  };
}

// MistWalker-compatible JSON export so any character created here can drop directly into MistWalker's CharacterHUD
export function exportToMistWalkerJson(char: CharacterSheetData) {
  const c = computeCharacter(char);
  return {
    source: 'ForgeBeyond',
    id: char.id,
    name: char.name,
    race: char.speciesName,
    classSummary: c.classSummary,
    level: c.totalLevel,
    avatarUrl: char.avatarUrl || '',
    ac: c.ac.total,
    hp: {
      current: char.hpCurrent,
      max: c.maxHp.total,
      temp: char.hpTemp
    },
    speed: c.speed.total,
    initiative: c.initiative.total,
    proficiencyBonus: c.proficiencyBonus,
    abilities: {
      str: c.abilities.str.total,
      dex: c.abilities.dex.total,
      con: c.abilities.con.total,
      int: c.abilities.int.total,
      wis: c.abilities.wis.total,
      cha: c.abilities.cha.total
    },
    saves: {
      str: c.saves.str.total,
      dex: c.saves.dex.total,
      con: c.saves.con.total,
      int: c.saves.int.total,
      wis: c.saves.wis.total,
      cha: c.saves.cha.total
    },
    passives: c.passives,
    conditions: char.activeConditions,
    attacks: c.attacks.map((a) => ({
      name: a.name,
      toHit: a.toHit,
      damage: `${a.damageDice}${a.damageBonus >= 0 ? `+${a.damageBonus}` : a.damageBonus} ${a.damageType}`,
      range: a.range
    })),
    spellSaveDc: c.spellcasting.hasSpellcasting ? c.spellcasting.spellSaveDc : null,
    spellAttackBonus: c.spellcasting.hasSpellcasting ? c.spellcasting.spellAttackBonus : null,
    fullSheet: char
  };
}
