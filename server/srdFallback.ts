import type {
  CompendiumBackground,
  CompendiumClass,
  CompendiumFeat,
  CompendiumItem,
  CompendiumSpecies,
  CompendiumSpell
} from '../src/types/compendium';

// Rich built-in 5e SRD (2024 & 2014) baseline so the builder works out of the box even before Cobalt sync,
// and seamlessly merges with live Cobalt-synced D&D Beyond sourcebooks.

export const SRD_SPECIES: CompendiumSpecies[] = [
  {
    id: 'srd-2024-human',
    name: 'Human',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Medium',
    speed: 30,
    darkvision: 0,
    description: 'Found throughout the multiverse, humans are as varied as they are numerous.',
    languages: ['Common', 'One extra language'],
    traits: [
      { name: 'Resourceful', snippet: 'Gain Heroic Inspiration after each Long Rest.', description: 'You gain Heroic Inspiration whenever you finish a Long Rest.' },
      { name: 'Skillful', snippet: 'Gain proficiency in one skill of your choice.', description: 'You gain proficiency in one skill of your choice.' },
      { name: 'Versatile', snippet: 'Gain an Origin feat of your choice.', description: 'You gain an Origin feat of your choice. Skilled is recommended.' }
    ]
  },
  {
    id: 'srd-2024-elf',
    name: 'Elf',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    description: 'Created by the god Corellon, the first elves could change their forms at will and carry fey magic.',
    languages: ['Common', 'Elvish'],
    traits: [
      { name: 'Darkvision', snippet: '60 ft. darkvision.', description: 'You have Darkvision with a range of 60 feet.' },
      { name: 'Elven Lineage', snippet: 'Choose Drow, High Elf, or Wood Elf lineage.', description: 'You are part of a lineage that grants you supernatural abilities at levels 1, 3, and 5.' },
      { name: 'Fey Ancestry', snippet: 'Advantage on saves vs Charmed.', description: 'You have Advantage on saving throws you make to avoid or end the Charmed condition.' },
      { name: 'Keen Senses', snippet: 'Proficiency in Insight, Perception, or Survival.', description: 'You have proficiency in the Insight, Perception, or Survival skill.' },
      { name: 'Trance', snippet: '4-hour magical meditation Long Rest.', description: 'You do not need to sleep, and magic cannot put you to sleep. You can finish a Long Rest in 4 hours.' }
    ]
  },
  {
    id: 'srd-2024-dwarf',
    name: 'Dwarf',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Medium',
    speed: 30,
    darkvision: 120,
    description: 'Raised from the earth in the elder days by a deity of the forge, dwarves are resilient and steadfast.',
    languages: ['Common', 'Dwarvish'],
    traits: [
      { name: 'Darkvision', snippet: '120 ft. darkvision.', description: 'You have Darkvision with a range of 120 feet.' },
      { name: 'Dwarven Resilience', snippet: 'Resistance to Poison damage & Advantage vs Poisoned.', description: 'You have Resistance to Poison damage and Advantage on saving throws to avoid or end the Poisoned condition.' },
      { name: 'Dwarven Toughness', snippet: '+1 Max HP per level.', description: 'Your Hit Point maximum increases by 1, and it increases by 1 again whenever you gain a level.' },
      { name: 'Stonecunning', snippet: 'Bonus Action: Tremorsense 60 ft. on stone for 10 minutes (PB/LR).', description: 'As a Bonus Action, you gain Tremorsense with a range of 60 feet for 10 minutes while on a stone surface.' }
    ]
  },
  {
    id: 'srd-2024-halfling',
    name: 'Halfling',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Small',
    speed: 30,
    darkvision: 0,
    description: 'Cherished and guided by gods who value life, home, and hearth, halflings gravitate toward bucolic havens.',
    languages: ['Common', 'Halfling'],
    traits: [
      { name: 'Brave', snippet: 'Advantage on saves vs Frightened.', description: 'You have Advantage on saving throws you make to avoid or end the Frightened condition.' },
      { name: 'Halfling Nimbleness', snippet: 'Move through the space of any creature larger than you.', description: 'You can move through the space of any creature that is a size larger than you, but cannot stop there.' },
      { name: 'Luck', snippet: 'Reroll 1s on d20 tests.', description: 'When you roll a 1 on the d20 of a D20 Test, you can reroll the die, and you must use the new roll.' },
      { name: 'Naturally Stealthy', snippet: 'Hide even when obscured only by a larger creature.', description: 'You can take the Hide action even when you are obscured only by a creature that is at least one size larger than you.' }
    ]
  },
  {
    id: 'srd-2024-dragonborn',
    name: 'Dragonborn',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    description: 'The ancestors of dragonborn hatched from the eggs of chromatic and metallic dragons.',
    languages: ['Common', 'Draconic'],
    traits: [
      { name: 'Draconic Ancestry', snippet: 'Choose a dragon lineage for breath & resistance.', description: 'Your lineage stems from a dragon progenitor, determining your Breath Weapon and Damage Resistance.' },
      { name: 'Breath Weapon', snippet: 'Replace an attack with a 15-ft cone or 30-ft line (PB/LR).', description: 'When you take the Attack action, you can replace one attack with an exhalation of magical energy.' },
      { name: 'Damage Resistance', snippet: 'Resistance to your Draconic Ancestry damage type.', description: 'You have Resistance to the damage type determined by your Draconic Ancestry trait.' },
      { name: 'Draconic Flight', snippet: 'At level 5, sprout spectral wings for 10 min (1/LR).', description: 'When you reach character level 5, you can channel draconic magic to give yourself temporary flight.' }
    ]
  },
  {
    id: 'srd-2024-tiefling',
    name: 'Tiefling',
    edition: '2024',
    source: 'PHB (2024)',
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    description: 'Tieflings are either born in the Lower Planes or have fiendish ancestors who originated there.',
    languages: ['Common', 'Infernal'],
    traits: [
      { name: 'Darkvision', snippet: '60 ft. darkvision.', description: 'You have Darkvision with a range of 60 feet.' },
      { name: 'Fiendish Legacy', snippet: 'Choose Abyssal, Chthonic, or Infernal legacy.', description: 'You are the recipient of a legacy that grants you supernatural abilities and resistance.' },
      { name: 'Otherworldly Presence', snippet: 'You know the Thaumaturgy cantrip.', description: 'You know the Thaumaturgy cantrip.' }
    ]
  },
  {
    id: 'srd-2014-human',
    name: 'Human (Legacy 2014)',
    edition: '2014',
    source: 'PHB (2014)',
    size: 'Medium',
    speed: 30,
    darkvision: 0,
    abilityBonuses: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    description: 'Humans are the most adaptable and ambitious people among the common races (+1 to all ability scores).',
    languages: ['Common', 'One extra language'],
    traits: [
      { name: 'Ability Score Increase', snippet: '+1 to all six ability scores.', description: 'Your ability scores each increase by 1.' }
    ],
    isLegacy: true
  },
  {
    id: 'srd-2014-high-elf',
    name: 'High Elf (Legacy 2014)',
    edition: '2014',
    source: 'PHB (2014)',
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    abilityBonuses: { dex: 2, int: 1 },
    description: 'As a high elf, you have a keen mind and a mastery of at least the basics of magic.',
    languages: ['Common', 'Elvish', 'One extra language'],
    traits: [
      { name: 'Darkvision', snippet: '60 ft. darkvision.', description: 'Accustomed to twilit forests and the night sky, you have superior vision in dark and dim conditions.' },
      { name: 'Keen Senses', snippet: 'Proficiency in Perception.', description: 'You have proficiency in the Perception skill.' },
      { name: 'Fey Ancestry', snippet: 'Advantage vs Charmed; magic cannot put you to sleep.', description: 'You have advantage on saving throws against being charmed, and magic cannot put you to sleep.' },
      { name: 'Cantrip', snippet: 'Know one Wizard cantrip (INT).', description: 'You know one cantrip of your choice from the wizard spell list. Intelligence is your spellcasting ability for it.' }
    ],
    isLegacy: true
  }
];

export const SRD_CLASSES: CompendiumClass[] = [
  {
    id: 'srd-2024-fighter',
    name: 'Fighter',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 10,
    primaryAbilities: ['str', 'dex'],
    savingThrows: ['str', 'con'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'persuasion', 'perception', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Fighter Subclass',
    canCastSpells: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    description: 'Fighters rule many battlefields. Questing knights, royal champions, elite soldiers, and hardened mercenaries—all share an unparalleled prowess with weapons and armor.',
    startingEquipmentOptions: [
      { label: 'Option A: Chain Mail & Greatsword', items: ['Chain Mail', 'Greatsword', 'Flail', 'Javelin', "Dungeoneer's Pack"] },
      { label: 'Option B: Studded Leather & Longbow', items: ['Studded Leather Armor', 'Scimitar', 'Shortsword', 'Longbow', 'Arrow', "Dungeoneer's Pack"] }
    ],
    startingGoldFormula: '155 GP',
    features: [
      { name: 'Fighting Style', level: 1, snippet: 'Gain a Fighting Style feat of your choice.', description: 'You have honed your martial prowess and gain a Fighting Style feat of your choice (e.g., Archery, Defense, Dueling, Great Weapon Fighting, Two-Weapon Fighting).' },
      { name: 'Second Wind', level: 1, snippet: 'Bonus Action: Regain 1d10 + Fighter level HP (2 uses; 1/SR, all/LR).', description: 'You have a limited well of physical and mental stamina that you can draw on. As a Bonus Action, you regain Hit Points equal to 1d10 plus your Fighter level.' },
      { name: 'Weapon Mastery', level: 1, snippet: 'Use mastery properties of 3 weapon types.', description: 'Your training with weapons allows you to use the mastery properties of three kinds of Simple or Martial weapons of your choice.' },
      { name: 'Action Surge', level: 2, snippet: 'Take one additional Action on your turn (1/SR).', description: 'You can push yourself beyond your normal limits for a moment. On your turn, you can take one additional action, except the Magic action.' },
      { name: 'Tactical Mind', level: 2, snippet: 'Expend Second Wind to add 1d10 to a failed ability check.', description: 'When you fail an ability check, you can expend a use of Second Wind to roll 1d10 and add it to the check.' },
      { name: 'Fighter Subclass', level: 3, snippet: 'Choose your Fighter archetype.', description: 'You gain a Fighter subclass of your choice.' },
      { name: 'Ability Score Improvement', level: 4, snippet: '+2 to one ability or +1 to two, or a Feat.', description: 'You gain the Ability Score Improvement feat or another feat of your choice.' },
      { name: 'Extra Attack', level: 5, snippet: 'Attack twice whenever you take the Attack action.', description: 'You can attack twice instead of once whenever you take the Attack action on your turn.' },
      { name: 'Indomitable', level: 9, snippet: 'Reroll a failed saving throw with +Fighter level bonus (1/LR).', description: 'If you fail a saving throw, you can reroll it with a bonus equal to your Fighter level.' }
    ],
    subclasses: [
      { id: 'sub-champion', classId: 'srd-2024-fighter', name: 'Champion', edition: '2024', source: 'PHB (2024)', description: 'Focuses on raw physical power and expanded critical hits (19–20).', features: [{ name: 'Improved Critical', level: 3, snippet: 'Crit on 19 or 20.', description: 'Your attack rolls with weapons and Unarmed Strikes can score a Critical Hit on a roll of 19 or 20.' }] },
      { id: 'sub-battlemaster', classId: 'srd-2024-fighter', name: 'Battle Master', edition: '2024', source: 'PHB (2024)', description: 'Uses Superiority Dice and tactical Maneuvers to control the battlefield.', features: [{ name: 'Combat Superiority', level: 3, snippet: '4d8 Superiority Dice (SR) & 3 Maneuvers.', description: 'You learn maneuvers fueled by Superiority Dice (d8), regaining all expended dice on a Short or Long Rest.' }] },
      { id: 'sub-eldritch-knight', classId: 'srd-2024-fighter', name: 'Eldritch Knight', edition: '2024', source: 'PHB (2024)', description: 'Weaves Wizard spells into martial combat.', features: [{ name: 'Spellcasting', level: 3, snippet: 'Cast Wizard spells using Intelligence.', description: 'You augment your martial prowess with the ability to cast Wizard spells.' }] },
      { id: 'sub-psi-warrior', classId: 'srd-2024-fighter', name: 'Psi Warrior', edition: '2024', source: 'PHB (2024)', description: 'Channels telekinetic psionic energy dice to shield allies and strike foes.', features: [{ name: 'Psionic Power', level: 3, snippet: 'Psionic Energy Dice (d6) for Protective Field, Psionic Strike & Telekinetic Movement.', description: 'You harbor a wellspring of psionic energy within yourself.' }] }
    ]
  },
  {
    id: 'srd-2024-wizard',
    name: 'Wizard',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 6,
    primaryAbilities: ['int'],
    savingThrows: ['int', 'wis'],
    armorProficiencies: [],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'],
    subclassLevel: 3,
    subclassTitle: 'Wizard Subclass',
    canCastSpells: true,
    spellcastingAbility: 'int',
    casterProgression: 'full',
    description: 'Wizards are defined by their exhaustive study of magic’s inner workings, casting spells from a cherished spellbook.',
    startingEquipmentOptions: [
      { label: 'Option A: Quarterstaff & Spellbook', items: ['Quarterstaff', 'Arcane Focus (Staff)', 'Spellbook', "Scholar's Pack"] }
    ],
    startingGoldFormula: '55 GP',
    features: [
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast arcane spells from your spellbook (INT).', description: 'As a student of arcane magic, you have learned to cast spells using Intelligence.' },
      { name: 'Ritual Adept', level: 1, snippet: 'Cast any Ritual spell in your spellbook as a ritual.', description: 'You can cast any spell as a Ritual if that spell has the Ritual tag and the spell is in your spellbook.' },
      { name: 'Arcane Recovery', level: 1, snippet: 'On a Short Rest, recover spell slots totaling half Wizard level (1/LR).', description: 'Once per day when you finish a Short Rest, you can recover expended spell slots with a combined level equal to no more than half your Wizard level (rounded up).' },
      { name: 'Scholar', level: 2, snippet: 'Gain Expertise in one academic skill.', description: 'While studying magic, you also specialized in another field of study, gaining Expertise in Arcana, History, Investigation, Medicine, Nature, or Religion.' },
      { name: 'Wizard Subclass', level: 3, snippet: 'Choose your Arcane Tradition.', description: 'You gain a Wizard subclass of your choice.' }
    ],
    subclasses: [
      { id: 'sub-abjurer', classId: 'srd-2024-wizard', name: 'Abjurer', edition: '2024', source: 'PHB (2024)', description: 'Protects allies with an Arcane Ward.', features: [{ name: 'Arcane Ward', level: 3, snippet: 'Magical ward absorbing damage (2 × Wizard lvl + INT).', description: 'Weave magic around yourself for protection whenever you cast an Abjuration spell.' }] },
      { id: 'sub-diviner', classId: 'srd-2024-wizard', name: 'Diviner', edition: '2024', source: 'PHB (2024)', description: 'Peers through time to replace d20 rolls with Portent dice.', features: [{ name: 'Portent', level: 3, snippet: 'Roll 2d20 after Long Rest; substitute either for any roll you see.', description: 'Glimpses of the future begin to press on your awareness.' }] },
      { id: 'sub-evoker', classId: 'srd-2024-wizard', name: 'Evoker', edition: '2024', source: 'PHB (2024)', description: 'Masters destructive elemental forces while sculpting spells around allies.', features: [{ name: 'Sculpt Spells', level: 3, snippet: 'Shield allies from your Evocation area spells.', description: 'Create pockets of relative safety within the effects of your Evocation spells.' }] },
      { id: 'sub-illusionist', classId: 'srd-2024-wizard', name: 'Illusionist', edition: '2024', source: 'PHB (2024)', description: 'Bends light, sound, and perception with enhanced illusions.', features: [{ name: 'Improved Illusions', level: 3, snippet: 'Cast Minor Illusion as a Bonus Action with both sound and image.', description: 'Your skill with illusions reaches new heights.' }] }
    ]
  },
  {
    id: 'srd-2024-cleric',
    name: 'Cleric',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['wis'],
    savingThrows: ['wis', 'cha'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['history', 'insight', 'medicine', 'persuasion', 'religion'],
    subclassLevel: 3,
    subclassTitle: 'Divine Domain',
    canCastSpells: true,
    spellcastingAbility: 'wis',
    casterProgression: 'full',
    description: 'Clerics draw power from the realms of the gods and harness it to work miracles.',
    startingEquipmentOptions: [
      { label: 'Option A: Chain Shirt, Shield & Mace', items: ['Chain Shirt', 'Shield', 'Mace', 'Holy Symbol', "Priest's Pack"] }
    ],
    startingGoldFormula: '110 GP',
    features: [
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast divine spells (WIS).', description: 'You have learned to cast spells through prayer and meditation using Wisdom.' },
      { name: 'Divine Order', level: 1, snippet: 'Choose Protector (Heavy Armor & Martial Weapons) or Thaumaturge (+1 Cantrip & +WIS to Arcana/Religion).', description: 'You have dedicated yourself to a sacred role: Protector or Thaumaturge.' },
      { name: 'Channel Divinity', level: 2, snippet: 'Divine Spark or Turn Undead (2 uses; 1/SR, all/LR).', description: 'You can channel divine energy directly from the Outer Planes to fuel magical effects.' }
    ],
    subclasses: [
      { id: 'sub-life', classId: 'srd-2024-cleric', name: 'Life Domain', edition: '2024', source: 'PHB (2024)', description: 'Focuses on vibrant positive energy and unmatched healing.', features: [{ name: 'Disciple of Life', level: 3, snippet: 'Healing spells restore an extra 2 + spell level HP.', description: 'When a spell you cast with a spell slot restores Hit Points to a creature, that creature regains additional Hit Points equal to 2 plus the spell’s level.' }] },
      { id: 'sub-light', classId: 'srd-2024-cleric', name: 'Light Domain', edition: '2024', source: 'PHB (2024)', description: 'Channels searing radiance and Warding Flare.', features: [{ name: 'Warding Flare', level: 3, snippet: 'Reaction: Impose Disadvantage on an attacker within 30 ft.', description: 'When a creature you can see within 30 feet makes an attack roll, you can use your Reaction to impose Disadvantage.' }] },
      { id: 'sub-trickery', classId: 'srd-2024-cleric', name: 'Trickery Domain', edition: '2024', source: 'PHB (2024)', description: 'Weaves deception, stealth blessings, and illusory duplicates.', features: [{ name: 'Invoke Duplicity', level: 3, snippet: 'Bonus Action: Summon an illusory duplicate and cast spells from its space.', description: 'As a Bonus Action, expend Channel Divinity to create a perfect visual illusion of yourself.' }] },
      { id: 'sub-war', classId: 'srd-2024-cleric', name: 'War Domain', edition: '2024', source: 'PHB (2024)', description: 'Champions of battle with War Priest bonus strikes and Guided Strike.', features: [{ name: 'War Priest', level: 3, snippet: 'Bonus Action: Make one weapon attack (WIS mod uses/SR or LR).', description: 'As a Bonus Action, you can make one attack with a weapon or Unarmed Strike.' }] }
    ]
  },
  {
    id: 'srd-2024-rogue',
    name: 'Rogue',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['dex'],
    savingThrows: ['dex', 'int'],
    armorProficiencies: ['Light Armor'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons (Finesse/Light)'],
    toolProficiencies: ["Thieves' Tools"],
    skillCount: 4,
    skillChoices: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'persuasion', 'sleightOfHand', 'stealth'],
    subclassLevel: 3,
    subclassTitle: 'Rogue Subclass',
    canCastSpells: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    description: 'Rogues rely on cunning, stealth, and their foes’ vulnerabilities to get the upper hand in any situation.',
    startingEquipmentOptions: [
      { label: 'Option A: Leather Armor, Shortsword & Shortbow', items: ['Leather Armor', 'Shortsword', 'Dagger', 'Shortbow', 'Arrow', "Thieves' Tools", "Burglar's Pack"] }
    ],
    startingGoldFormula: '100 GP',
    features: [
      { name: 'Expertise', level: 1, snippet: 'Double proficiency bonus for 2 chosen skills.', description: 'You gain Expertise in two of your skill proficiencies of your choice.' },
      { name: 'Sneak Attack', level: 1, snippet: 'Once per turn deal +1d6 (scales to 10d6) extra damage.', description: 'Once per turn, you can deal extra damage to one creature you hit with a Finesse or Ranged weapon if you have Advantage or an ally within 5 feet.' },
      { name: "Thieves' Cant", level: 1, snippet: 'Secret mix of dialect, jargon, and code.', description: 'You picked up various languages in the communities where you plied your roguish talents.' },
      { name: 'Cunning Action', level: 2, snippet: 'Bonus Action: Dash, Disengage, or Hide.', description: 'Your quick thinking and agility allow you to move and act quickly as a Bonus Action.' },
      { name: 'Uncanny Dodge', level: 5, snippet: 'Reaction: Halve damage from an attack that hits you.', description: 'When an attacker you can see hits you with an attack roll, you can take a Reaction to halve the attack’s damage against you.' }
    ],
    subclasses: [
      { id: 'sub-arcane-trickster', classId: 'srd-2024-rogue', name: 'Arcane Trickster', edition: '2024', source: 'PHB (2024)', description: 'Blends stealth and illusion/enchantment Wizard magic with Mage Hand Legerdemain.', features: [{ name: 'Spellcasting', level: 3, snippet: 'Cast Wizard spells using Intelligence & invisible Mage Hand.', description: 'You augment your roguish abilities with arcane spellcasting.' }] },
      { id: 'sub-assassin', classId: 'srd-2024-rogue', name: 'Assassin', edition: '2024', source: 'PHB (2024)', description: 'Lethal ambush specialist with Advantage on Initiative.', features: [{ name: 'Assassinate', level: 3, snippet: 'Advantage on Initiative & attacks vs creatures that haven’t acted.', description: 'You have Advantage on Initiative rolls and on attack rolls against any creature that hasn’t taken a turn yet in the first round.' }] },
      { id: 'sub-soulknife', classId: 'srd-2024-rogue', name: 'Soulknife', edition: '2024', source: 'PHB (2024)', description: 'Manifests Psychic Blades and telepathic Psionic Energy Dice.', features: [{ name: 'Psychic Blades', level: 3, snippet: 'Manifest shimmering 1d6 Psychic blades (plus 1d4 Bonus Action blade).', description: 'You can manifest your psionic power as shimmering blades of psychic energy.' }] },
      { id: 'sub-thief', classId: 'srd-2024-rogue', name: 'Thief', edition: '2024', source: 'PHB (2024)', description: 'Agile treasure hunter with Fast Hands and Second-Story Work.', features: [{ name: 'Fast Hands', level: 3, snippet: 'Use Cunning Action for Sleight of Hand or Utilize.', description: 'As a Bonus Action, make a Sleight of Hand check or take the Utilize action.' }] }
    ]
  },
  {
    id: 'srd-2024-barbarian',
    name: 'Barbarian',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 12,
    primaryAbilities: ['str'],
    savingThrows: ['str', 'con'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Primal Path',
    canCastSpells: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    description: 'Barbarians are mighty warriors powered by primal forces of the multiverse that manifest as a Rage.',
    startingEquipmentOptions: [
      { label: 'Option A: Greataxe & Handaxes', items: ['Greataxe', 'Handaxe', "Explorer's Pack"] }
    ],
    startingGoldFormula: '75 GP',
    features: [
      { name: 'Rage', level: 1, snippet: 'Bonus Action: Resistance to B/P/S, +2 Rage damage, Adv on STR checks/saves.', description: 'You can imbue yourself with a primal power called Rage as a Bonus Action.' },
      { name: 'Unarmored Defense', level: 1, snippet: 'While unarmored, AC = 10 + DEX + CON (+ Shield).', description: 'While you aren’t wearing any armor, your base Armor Class equals 10 plus your Dexterity and Constitution modifiers.' },
      { name: 'Reckless Attack', level: 2, snippet: 'Gain Advantage on STR melee attacks; attacks against you have Advantage.', description: 'You can throw aside all concern for defense to attack with increased ferocity.' },
      { name: 'Danger Sense', level: 2, snippet: 'Advantage on DEX saving throws unless Incapacitated.', description: 'You gain an uncanny sense of when things aren’t as they should be, giving you Advantage on Dexterity saving throws.' }
    ],
    subclasses: [
      { id: 'sub-berserker', classId: 'srd-2024-barbarian', name: 'Path of the Berserker', edition: '2024', source: 'PHB (2024)', description: 'Channels untrammeled fury into devastating Frenzy strikes.', features: [{ name: 'Frenzy', level: 3, snippet: 'Deal extra d6s equal to Rage Damage bonus on Reckless hit.', description: 'If you use Reckless Attack while Rage is active, deal extra damage to the first target you hit on your turn.' }] },
      { id: 'sub-wild-heart', classId: 'srd-2024-barbarian', name: 'Path of the Wild Heart', edition: '2024', source: 'PHB (2024)', description: 'Draws on primal animal spirits (Bear, Eagle, Wolf) during Rage.', features: [{ name: 'Rage of the Wilds', level: 3, snippet: 'Choose Bear (all resistances except Force/Psychic), Eagle, or Wolf.', description: 'Your Rage taps into the primal power of animals.' }] },
      { id: 'sub-world-tree', classId: 'srd-2024-barbarian', name: 'Path of the World Tree', edition: '2024', source: 'PHB (2024)', description: 'Channels the vitality and branches of Yggdrasil to shield allies.', features: [{ name: 'Vitality of the Tree', level: 3, snippet: 'Gain Temp HP on Rage and grant Temp HP to nearby allies each turn.', description: 'Your Rage taps into the life force of the World Tree.' }] },
      { id: 'sub-zealot', classId: 'srd-2024-barbarian', name: 'Path of the Zealot', edition: '2024', source: 'PHB (2024)', description: 'Radiates divine fury and shrugging off wounds while Raging.', features: [{ name: 'Divine Fury', level: 3, snippet: 'Deal extra 1d6 + half Barbarian level Radiant or Necrotic damage on first hit each turn.', description: 'You can channel divine fury into your weapon strikes.' }] }
    ]
  },
  {
    id: 'srd-2024-paladin',
    name: 'Paladin',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 10,
    primaryAbilities: ['str', 'cha'],
    savingThrows: ['wis', 'cha'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'],
    subclassLevel: 3,
    subclassTitle: 'Sacred Oath',
    canCastSpells: true,
    spellcastingAbility: 'cha',
    casterProgression: 'half',
    description: 'Paladins are united by their oaths to stand against the forces of annihilation and corruption.',
    startingEquipmentOptions: [
      { label: 'Option A: Chain Mail, Shield & Longsword', items: ['Chain Mail', 'Shield', 'Longsword', 'Javelin', 'Holy Symbol', "Priest's Pack"] }
    ],
    startingGoldFormula: '150 GP',
    features: [
      { name: 'Lay on Hands', level: 1, snippet: 'Healing pool of 5 × Paladin level HP (Bonus Action).', description: 'Your blessed touch can heal wounds. You have a pool of healing power equal to 5 times your Paladin level.' },
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast Paladin spells (CHA).', description: 'You have learned to cast spells through prayer and meditation using Charisma.' },
      { name: 'Paladin’s Smite', level: 2, snippet: 'Always have Divine Smite prepared; cast 1/LR without a slot.', description: 'You always have the Divine Smite spell prepared and can cast it once per Long Rest without expending a spell slot.' },
      { name: 'Aura of Protection', level: 6, snippet: 'You and allies within 10 ft. add +CHA mod to all saving throws.', description: 'You radiate a protective, unseeable aura in a 10-foot Emanation that adds your Charisma modifier to saving throws.' }
    ],
    subclasses: [
      { id: 'sub-devotion', classId: 'srd-2024-paladin', name: 'Oath of Devotion', edition: '2024', source: 'PHB (2024)', description: 'Upholds the loftiest ideals of justice and order.', features: [{ name: 'Sacred Weapon', level: 3, snippet: 'Add CHA modifier to weapon attack rolls for 10 minutes.', description: 'Imbue one melee weapon with positive energy, adding your Charisma modifier to attack rolls.' }] },
      { id: 'sub-glory', classId: 'srd-2024-paladin', name: 'Oath of Glory', edition: '2024', source: 'PHB (2024)', description: 'Destined for heroic deeds, athleticism, and inspiring smites.', features: [{ name: 'Inspiring Smite', level: 3, snippet: 'Grant 2d8 + Paladin level Temp HP split among allies after Smiting.', description: 'Immediately after you cast Divine Smite, expend Channel Divinity to distribute Temporary Hit Points.' }] },
      { id: 'sub-ancients', classId: 'srd-2024-paladin', name: 'Oath of the Ancients', edition: '2024', source: 'PHB (2024)', description: 'Fey-touched warden preserving light, life, and nature.', features: [{ name: 'Nature’s Wrath', level: 3, snippet: 'Spectral vines restrain foes within 15 ft.', description: 'Expend Channel Divinity to conjure spectral vines around nearby creatures.' }] },
      { id: 'sub-vengeance', classId: 'srd-2024-paladin', name: 'Oath of Vengeance', edition: '2024', source: 'PHB (2024)', description: 'Relentless hunter who swears a Vow of Enmity against wicked foes.', features: [{ name: 'Vow of Enmity', level: 3, snippet: 'Gain Advantage on attack rolls against one creature for 1 minute.', description: 'Expend Channel Divinity to utter a vow of enmity against a creature you can see.' }] }
    ]
  },
  {
    id: 'srd-2024-warlock',
    name: 'Warlock',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['cha'],
    savingThrows: ['wis', 'cha'],
    armorProficiencies: ['Light Armor'],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'],
    subclassLevel: 3,
    subclassTitle: 'Warlock Patron',
    canCastSpells: true,
    spellcastingAbility: 'cha',
    casterProgression: 'pact',
    description: 'Warlocks quest for knowledge that lies hidden in the fabric of the multiverse through pacts with enigmatic patrons.',
    startingEquipmentOptions: [
      { label: 'Option A: Leather Armor & Arcane Focus', items: ['Leather Armor', 'Sickle', 'Dagger', 'Arcane Focus (Orb)', "Scholar's Pack"] }
    ],
    startingGoldFormula: '100 GP',
    features: [
      { name: 'Eldritch Invocations', level: 1, snippet: 'Unearth fragments of forbidden knowledge (Agonizing Blast, Pact of the Blade, etc.).', description: 'You have unearthed Eldritch Invocations, pieces of forbidden knowledge that imbue you with abiding magical abilities.' },
      { name: 'Pact Magic', level: 1, snippet: 'Spell slots always cast at highest slot level & recharge on Short Rest.', description: 'Through occult ceremony, you have formed a pact to gain magic. Your Pact Magic spell slots recharge on a Short or Long Rest.' },
      { name: 'Magical Cunning', level: 2, snippet: '1-minute rite to regain half your Pact Magic slots (1/LR).', description: 'You can perform an esoteric rite for 1 minute to regain expended Pact Magic spell slots.' }
    ],
    subclasses: [
      { id: 'sub-archfey', classId: 'srd-2024-warlock', name: 'Archfey Patron', edition: '2024', source: 'PHB (2024)', description: 'Pact with a whimsical lord of the Feywild granting Steps of the Fey teleports.', features: [{ name: 'Steps of the Fey', level: 3, snippet: 'Cast Misty Step without a slot (CHA mod/LR) with bonus Fey effects.', description: 'Your patron grants you the ability to move between the boundaries of the planes.' }] },
      { id: 'sub-celestial', classId: 'srd-2024-warlock', name: 'Celestial Patron', edition: '2024', source: 'PHB (2024)', description: 'Pact with a radiant being of the Upper Planes granting Healing Light.', features: [{ name: 'Healing Light', level: 3, snippet: 'Bonus Action: Heal allies with a pool of (1 + Warlock lvl) d6s.', description: 'You gain the ability to channel celestial energy to heal wounds.' }] },
      { id: 'sub-fiend', classId: 'srd-2024-warlock', name: 'Fiend Patron', edition: '2024', source: 'PHB (2024)', description: 'Pact with a devil, demon, or other fiend of the Lower Planes.', features: [{ name: 'Dark One’s Blessing', level: 3, snippet: 'Gain CHA mod + Warlock level Temp HP when an enemy drops within 10 ft.', description: 'When you reduce an enemy to 0 Hit Points, you gain Temporary Hit Points equal to your Charisma modifier plus your Warlock level.' }] },
      { id: 'sub-goo', classId: 'srd-2024-warlock', name: 'Great Old One Patron', edition: '2024', source: 'PHB (2024)', description: 'Pact with an inscrutable Far Realm entity granting Awakened Mind telepathy.', features: [{ name: 'Awakened Mind', level: 3, snippet: 'Telepathy 30 ft. & subtle Psychic Spells.', description: 'You can form a telepathic connection between your mind and the mind of another.' }] }
    ]
  },
  {
    id: 'srd-2024-bard',
    name: 'Bard',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['cha'],
    savingThrows: ['dex', 'cha'],
    armorProficiencies: ['Light Armor'],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: ['Three Musical Instruments'],
    skillCount: 3,
    skillChoices: ['acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleightOfHand', 'stealth', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Bard College',
    canCastSpells: true,
    spellcastingAbility: 'cha',
    casterProgression: 'full',
    description: 'Invoking magic through music, dance, and verse, Bards are expert at inspiring others and weaving illusions.',
    startingEquipmentOptions: [
      { label: 'Option A: Leather Armor, Daggers & Lute', items: ['Leather Armor', 'Dagger', 'Lute', "Entertainer's Pack"] }
    ],
    startingGoldFormula: '90 GP',
    features: [
      { name: 'Bardic Inspiration', level: 1, snippet: 'Bonus Action: Grant an ally a d6 (scales to d12) Inspiration die (CHA mod uses).', description: 'You can supernaturally inspire others through words, music, or dance.' },
      { name: 'Spellcasting', level: 1, snippet: 'Cast Bard spells using Charisma.', description: 'You have learned to cast spells through your bardic arts using Charisma.' },
      { name: 'Expertise', level: 2, snippet: 'Double proficiency bonus for 2 skills.', description: 'You gain Expertise in two of your skill proficiencies.' },
      { name: 'Jack of All Trades', level: 2, snippet: 'Add half Proficiency Bonus to any non-proficient ability check (including Initiative).', description: 'You can add half your Proficiency Bonus (round down) to any ability check you make that uses a skill proficiency you lack.' }
    ],
    subclasses: [
      { id: 'sub-dance', classId: 'srd-2024-bard', name: 'College of Dance', edition: '2024', source: 'PHB (2024)', description: 'Channels the harmony of motion with Unarmored Defense and Dazzling Footwork.', features: [{ name: 'Dazzling Footwork', level: 3, snippet: 'Unarmored AC = 10 + DEX + CHA & Bardic Damage unarmed strikes.', description: 'While wearing no armor and no shield, your AC equals 10 + DEX + CHA.' }] },
      { id: 'sub-glamour', classId: 'srd-2024-bard', name: 'College of Glamour', edition: '2024', source: 'PHB (2024)', description: 'Wields Feywild majesty to charm foes and grant allies Temp HP & movement.', features: [{ name: 'Mantle of Inspiration', level: 3, snippet: 'Bonus Action: Grant allies Temp HP and reaction movement without opportunity attacks.', description: 'Weave fey magic into a song or dance to fill others with vigor.' }] },
      { id: 'sub-lore', classId: 'srd-2024-bard', name: 'College of Lore', edition: '2024', source: 'PHB (2024)', description: 'Collects spells and secrets from diverse sources.', features: [{ name: 'Cutting Words', level: 3, snippet: 'Reaction: Subtract Bardic Inspiration die from an enemy roll.', description: 'Use your wit to distract and sap the confidence of others.' }] },
      { id: 'sub-valor', classId: 'srd-2024-bard', name: 'College of Valor', edition: '2024', source: 'PHB (2024)', description: 'Skalds and battle-singers with Medium Armor, Shields, Martial Weapons, and Combat Inspiration.', features: [{ name: 'Combat Inspiration', level: 3, snippet: 'Allies can add Bardic Inspiration to weapon damage or AC.', description: 'You can use your wit to turn the tide of battle.' }] }
    ]
  },
  {
    id: 'srd-2024-ranger',
    name: 'Ranger',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 10,
    primaryAbilities: ['dex', 'wis'],
    savingThrows: ['str', 'dex'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: [],
    skillCount: 3,
    skillChoices: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Ranger Subclass',
    canCastSpells: true,
    spellcastingAbility: 'wis',
    casterProgression: 'half',
    description: 'Far from bustling cities, Rangers keep their unending watch in the wilderness.',
    startingEquipmentOptions: [
      { label: 'Option A: Studded Leather, Longbow & Scimitar', items: ['Studded Leather Armor', 'Scimitar', 'Shortsword', 'Longbow', 'Arrow', "Explorer's Pack"] }
    ],
    startingGoldFormula: '150 GP',
    features: [
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast Ranger spells (WIS).', description: 'You have learned to channel the magical essence of nature to cast spells.' },
      { name: 'Favored Enemy', level: 1, snippet: 'Always have Hunter’s Mark prepared; cast 2/LR without a slot.', description: 'You always have the Hunter’s Mark spell prepared and can cast it without expending a spell slot.' },
      { name: 'Deft Explorer', level: 2, snippet: 'Gain Expertise in 1 skill and 2 extra languages.', description: 'Thanks to your travels, you gain Expertise in one skill and learn two languages.' }
    ],
    subclasses: [
      { id: 'sub-beast-master', classId: 'srd-2024-ranger', name: 'Beast Master', edition: '2024', source: 'PHB (2024)', description: 'Bonds with a Primal Companion (Beast of the Land, Sea, or Sky).', features: [{ name: 'Primal Companion', level: 3, snippet: 'Summon a loyal Primal Beast that acts on your turn.', description: 'You magically summon a primal beast, which draws strength from your bond with nature.' }] },
      { id: 'sub-fey-wanderer', classId: 'srd-2024-ranger', name: 'Fey Wanderer', edition: '2024', source: 'PHB (2024)', description: 'Blends Feywild mirth and Dreadful Strikes (+1d4 Psychic damage).', features: [{ name: 'Dreadful Strikes', level: 3, snippet: 'Deal +1d4 Psychic damage (1d6 at Lvl 11) to each target you hit once/turn.', description: 'You can augment your weapon strikes with mind-scarring magic drawn from the Feywild.' }] },
      { id: 'sub-gloom-stalker', classId: 'srd-2024-ranger', name: 'Gloom Stalker', edition: '2024', source: 'PHB (2024)', description: 'Ambush predator of the shadows with +WIS Initiative and Dread Ambusher.', features: [{ name: 'Dread Ambusher', level: 3, snippet: '+WIS to Initiative, +10 ft. speed & extra Psychic strike on turn 1.', description: 'You master the art of creating fearsome ambushes.' }] },
      { id: 'sub-hunter', classId: 'srd-2024-ranger', name: 'Hunter', edition: '2024', source: 'PHB (2024)', description: 'Master of stalking and slaying deadly prey.', features: [{ name: 'Hunter’s Prey', level: 3, snippet: 'Colossus Slayer (+1d8 vs wounded target) or Horde Breaker.', description: 'Choose Colossus Slayer or Horde Breaker.' }] }
    ]
  },
  {
    id: 'srd-2024-druid',
    name: 'Druid',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['wis'],
    savingThrows: ['int', 'wis'],
    armorProficiencies: ['Light Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: ['Herbalism Kit'],
    skillCount: 2,
    skillChoices: ['arcana', 'animalHandling', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Druid Circle',
    canCastSpells: true,
    spellcastingAbility: 'wis',
    casterProgression: 'full',
    description: 'Druids call on the forces of nature, harnessing magic to heal, transform into animals, and wield elemental destruction.',
    startingEquipmentOptions: [
      { label: 'Option A: Leather Armor, Shield & Sickle', items: ['Leather Armor', 'Shield', 'Sickle', 'Quarterstaff', "Explorer's Pack"] }
    ],
    startingGoldFormula: '50 GP',
    features: [
      { name: 'Druidic', level: 1, snippet: 'Know Druidic, the secret language of druids, and leave hidden messages.', description: 'You know Druidic, the secret language of druids. You can speak the language and use it to leave hidden messages. You and others who know this language automatically spot such a message.' },
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast primal spells (WIS) + Ritual Casting.', description: 'You have learned to cast spells through studying the mystical forces of nature. You prepare Druid Level + WIS modifier spells daily and can cast prepared Ritual spells without a slot.' },
      { name: 'Primal Order', level: 1, snippet: 'Choose Magician (+1 Cantrip & +WIS to Arcana/Nature) or Warden (Medium Armor & Martial Weapons).', description: 'Dedicate yourself to the Magician or Warden primal role.' },
      { name: 'Wild Shape', level: 2, snippet: 'Transform into a seen Beast (2/SR; Lvl 2: CR 1/4, Lvl 4: CR 1/2 + Swim, Lvl 8: CR 1 + Fly; duration = half Druid level hours).', description: 'The power of nature allows you to assume the form of a beast you have seen before. You can use this feature twice per Short or Long Rest.' },
      { name: 'Timeless Body', level: 18, snippet: 'Age only 1 year for every 10 years that pass.', description: 'Starting at 18th level, the primal magic that you wield causes you to age more slowly. For every 10 years that pass, your body ages only 1 year.' },
      { name: 'Beast Spells', level: 18, snippet: 'Cast Druid spells (V/S components) while in Wild Shape.', description: 'Beginning at 18th level, you can cast many of your druid spells in any shape you assume using Wild Shape.' },
      { name: 'Archdruid', level: 20, snippet: 'Unlimited Wild Shape uses; ignore V, S, and non-costly M components.', description: 'At 20th level, you can use your Wild Shape an unlimited number of times and ignore verbal, somatic, and non-costly material components of your druid spells.' }
    ],
    subclasses: [
      {
        id: 'sub-land',
        classId: 'srd-2024-druid',
        name: 'Circle of the Land',
        edition: '2024',
        source: 'PHB / Basic Rules',
        description: 'Mystics and sages who safeguard ancient knowledge and draw magic from specific lands (Arctic, Coast, Desert, Forest, Grassland, Mountain, Swamp, Underdark / 2024: Arid, Polar, Temperate, Tropical).',
        features: [
          { name: 'Bonus Cantrip', level: 2, snippet: 'Learn 1 additional Druid cantrip (does not count against cantrips known).', description: 'When you choose this circle at 2nd level, you learn one additional druid cantrip of your choice. This cantrip doesn’t count against the number of druid cantrips you know.' },
          { name: 'Natural Recovery', level: 2, snippet: 'Short Rest (1/LR): Recover expended spell slots with combined level ≤ half Druid level (rounded up; max 5th-level slots).', description: 'During a Short Rest, you choose expended spell slots to recover with a combined level equal to or less than half your druid level (rounded up), and none can be 6th level or higher (1/Long Rest).' },
          { name: 'Circle Spells', level: 3, snippet: 'Always-prepared terrain spells at Druid levels 3, 5, 7, and 9 (do not count against prepared limit).', description: 'Your mystical connection to your chosen land grants Always-Prepared spells that do not count against the number of spells you can prepare each day.' },
          { name: "Land's Stride", level: 6, snippet: 'No extra movement cost in nonmagical difficult terrain; ignore nonmagical thorn hazards; Adv on saves vs magical plants.', description: 'Moving through nonmagical difficult terrain costs you no extra movement. You can pass through nonmagical plants without being slowed or taking damage, and you have Advantage on saving throws against plants magically created or manipulated to impede movement.' },
          { name: "Nature's Ward", level: 10, snippet: 'Immune to Poison & Disease; cannot be Charmed or Frightened by Elementals or Fey.', description: 'When you reach 10th level, you can’t be charmed or frightened by elementals or fey, and you are immune to poison and disease.' },
          { name: "Nature's Sanctuary", level: 14, snippet: 'Beasts & Plants must pass a WIS save vs your Spell Save DC to attack you.', description: 'When a beast or plant creature attacks you, that creature must make a Wisdom saving throw against your druid spell save DC. On a failed save, it must choose a different target or the attack automatically misses.' }
        ]
      },
      { id: 'sub-moon', classId: 'srd-2024-druid', name: 'Circle of the Moon', edition: '2024', source: 'PHB (2024)', description: 'Fierce guardian who transforms into powerful combat beasts.', features: [{ name: 'Circle Forms', level: 3, snippet: 'Transform into higher-CR beasts & gain Temp HP.', description: 'You can channel lunar magic when you assume a Wild Shape form.' }] },
      { id: 'sub-sea', classId: 'srd-2024-druid', name: 'Circle of the Sea', edition: '2024', source: 'PHB (2024)', description: 'Draws on the tempestuous forces of oceans and storms.', features: [{ name: 'Wrath of the Sea', level: 3, snippet: 'Bonus Action: Spend Wild Shape to summon a 5-ft ocean spray aura.', description: 'As a Bonus Action, expend a use of Wild Shape to manifest a 5-foot Emanation of ocean spray that deals Cold damage and pushes foes.' }] },
      { id: 'sub-stars', classId: 'srd-2024-druid', name: 'Circle of the Stars', edition: '2024', source: 'PHB (2024)', description: 'Harnesses the power of starlight and constellations.', features: [{ name: 'Starry Form', level: 3, snippet: 'Bonus Action: Assume Archer, Chalice, or Dragon constellation.', description: 'As a Bonus Action, expend a use of Wild Shape to take on a Starry Form rather than transforming into a beast.' }] }
    ]
  },
  {
    id: 'srd-2024-monk',
    name: 'Monk',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 8,
    primaryAbilities: ['dex', 'wis'],
    savingThrows: ['str', 'dex'],
    armorProficiencies: [],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons (Light)'],
    toolProficiencies: ["One Artisan's Tool or Musical Instrument"],
    skillCount: 2,
    skillChoices: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'],
    subclassLevel: 3,
    subclassTitle: 'Monastic Tradition',
    canCastSpells: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    description: 'Monks use rigorous combat training and mental discipline to align themselves with the multiverse and focus their internal reservoirs of power.',
    startingEquipmentOptions: [
      { label: 'Option A: Spear & Daggers', items: ['Spear', 'Dagger', "Explorer's Pack"] }
    ],
    startingGoldFormula: '50 GP',
    features: [
      { name: 'Martial Arts', level: 1, snippet: 'Use DEX for Unarmed/Monk weapons; Bonus Action Unarmed Strike (1d6 scaling).', description: 'Your practice of martial arts gives you mastery of combat styles that use Unarmed Strikes and Monk weapons.' },
      { name: 'Unarmored Defense', level: 1, snippet: 'While unarmored with no shield, AC = 10 + DEX + WIS.', description: 'While you aren’t wearing armor or wielding a Shield, your base Armor Class equals 10 plus your Dexterity and Wisdom modifiers.' },
      { name: 'Monk’s Focus', level: 2, snippet: 'Focus Points = Monk level (SR): Flurry of Blows, Patient Defense, Step of the Wind.', description: 'Your focus and martial training allow you to harness a well of extraordinary energy within yourself.' },
      { name: 'Unarmored Movement', level: 2, snippet: '+10 ft. speed while unarmored (scales with level).', description: 'Your speed increases by 10 feet while you aren’t wearing armor or wielding a Shield.' }
    ],
    subclasses: [
      { id: 'sub-mercy', classId: 'srd-2024-monk', name: 'Warrior of Mercy', edition: '2024', source: 'PHB (2024)', description: 'Balances life and death with Hand of Healing and Hand of Harm.', features: [{ name: 'Hands of Healing & Harm', level: 3, snippet: 'Spend 1 Focus Point to heal (Martial Arts die + WIS) or deal Necrotic damage.', description: 'You manipulate the life force of others to bring aid or harm.' }] },
      { id: 'sub-shadow', classId: 'srd-2024-monk', name: 'Warrior of Shadow', edition: '2024', source: 'PHB (2024)', description: 'Masters Darkness, stealth, and Shadow Step teleports.', features: [{ name: 'Shadow Arts', level: 3, snippet: 'Cast Darkness (1 Focus Point) & see through your own magical darkness.', description: 'You have learned to draw on the power of the Shadowfell.' }] },
      { id: 'sub-elements', classId: 'srd-2024-monk', name: 'Warrior of the Elements', edition: '2024', source: 'PHB (2024)', description: 'Infuses unarmed strikes with elemental reach and Acid/Cold/Fire/Lightning/Thunder damage.', features: [{ name: 'Elemental Attunement', level: 3, snippet: 'Spend 1 Focus Point for +10 ft. reach, elemental unarmed strikes & push/pull.', description: 'At the start of your turn, imbue yourself with elemental energy for 10 minutes.' }] },
      { id: 'sub-open-hand', classId: 'srd-2024-monk', name: 'Warrior of the Open Hand', edition: '2024', source: 'PHB (2024)', description: 'Master of unarmed combat techniques.', features: [{ name: 'Open Hand Technique', level: 3, snippet: 'Addle, Push, or Topple foes with Flurry of Blows.', description: 'Whenever you hit a creature with an attack granted by Flurry of Blows, you can impose an Open Hand effect.' }] }
    ]
  },
  {
    id: 'srd-2024-sorcerer',
    name: 'Sorcerer',
    edition: '2024',
    source: 'PHB (2024)',
    hitDie: 6,
    primaryAbilities: ['cha'],
    savingThrows: ['con', 'cha'],
    armorProficiencies: [],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: [],
    skillCount: 2,
    skillChoices: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'],
    subclassLevel: 3,
    subclassTitle: 'Sorcerous Origin',
    canCastSpells: true,
    spellcastingAbility: 'cha',
    casterProgression: 'full',
    description: 'Sorcerers wield innate magic that is stamped into their being.',
    startingEquipmentOptions: [
      { label: 'Option A: Spear, Daggers & Arcane Focus', items: ['Spear', 'Dagger', 'Arcane Focus (Crystal)', "Dungeoneer's Pack"] }
    ],
    startingGoldFormula: '50 GP',
    features: [
      { name: 'Spellcasting', level: 1, snippet: 'Cast innate arcane spells using Charisma.', description: 'Drawing from your innate magic, you can cast Sorcerer spells.' },
      { name: 'Innate Sorcery', level: 1, snippet: 'Bonus Action: +1 Spell Save DC & Adv on Sorcerer spell attacks for 1 min (2/LR).', description: 'An event in your past left an indelible mark on you, infusing you with simmering magic.' },
      { name: 'Font of Magic', level: 2, snippet: 'Sorcery Points = Sorcerer level (LR).', description: 'Tap into the wellspring of magic within yourself, represented by Sorcery Points.' },
      { name: 'Metamagic', level: 2, snippet: 'Twist spells (Quickened, Twinned, Subtle, Careful, etc.).', description: 'Because your magic flows from within you, you can alter your spells to suit your needs.' }
    ],
    subclasses: [
      { id: 'sub-aberrant', classId: 'srd-2024-sorcerer', name: 'Aberrant Sorcery', edition: '2024', source: 'PHB (2024)', description: 'Touched by Far Realm psionics with Telepathic Speech and Psionic Spells.', features: [{ name: 'Telepathic Speech', level: 3, snippet: 'Bonus Action: Form a telepathic link with a creature within 30 ft.', description: 'You can form a telepathic connection between your mind and the mind of another.' }] },
      { id: 'sub-clockwork', classId: 'srd-2024-sorcerer', name: 'Clockwork Sorcery', edition: '2024', source: 'PHB (2024)', description: 'Channels the cosmic order of Mechanus to cancel Advantage/Disadvantage.', features: [{ name: 'Restore Balance', level: 3, snippet: 'Reaction: Cancel Advantage or Disadvantage on a d20 roll within 60 ft.', description: 'Your connection to the plane of absolute order allows you to equalize chaotic moments.' }] },
      { id: 'sub-draconic', classId: 'srd-2024-sorcerer', name: 'Draconic Sorcery', edition: '2024', source: 'PHB (2024)', description: 'Innate magic inherited from dragons (+1 HP/lvl & 10 + DEX + CHA AC).', features: [{ name: 'Draconic Resilience', level: 3, snippet: '+1 Max HP/level; unarmored AC = 10 + DEX + CHA.', description: 'The magic in your body manifests physical traits of your draconic gift.' }] },
      { id: 'sub-wild-magic', classId: 'srd-2024-sorcerer', name: 'Wild Magic Sorcery', edition: '2024', source: 'PHB (2024)', description: 'Harnesses unpredictable surges of raw chaos and Tides of Chaos.', features: [{ name: 'Tides of Chaos', level: 3, snippet: 'Gain Advantage on one D20 Test (recharges on Wild Magic Surge or LR).', description: 'You can manipulate the forces of chance and chaos to gain Advantage.' }] }
    ]
  },
  {
    id: 'srd-2024-artificer',
    name: 'Artificer',
    edition: '2024',
    source: 'Eberron / TCoE',
    hitDie: 8,
    primaryAbilities: ['int'],
    savingThrows: ['con', 'int'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons'],
    toolProficiencies: ["Thieves' Tools", "Tinker's Tools"],
    skillCount: 2,
    skillChoices: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'perception', 'sleightOfHand'],
    subclassLevel: 3,
    subclassTitle: 'Artificer Specialist',
    canCastSpells: true,
    spellcastingAbility: 'int',
    casterProgression: 'half',
    description: 'Masters of invention who use ingenuity and magic to unlock extraordinary capabilities in objects.',
    startingEquipmentOptions: [
      { label: 'Option A: Scale Mail, Light Crossbow & Tools', items: ['Scale Mail', 'Light Crossbow', "Thieves' Tools", "Dungeoneer's Pack"] }
    ],
    startingGoldFormula: '150 GP',
    features: [
      { name: 'Magical Tinkering', level: 1, snippet: 'Imbue tiny mundane objects with light, sound, odor, or static illusions.', description: 'You learn how to invest a spark of magic into mundane objects.' },
      { name: 'Spellcasting', level: 1, snippet: 'Prepare and cast Artificer spells using Intelligence.', description: 'You have studied the workings of magic and how to channel it through objects.' },
      { name: 'Infuse Item', level: 2, snippet: 'Imbue mundane items with magical infusions (+1 Weapon, Bag of Holding, etc.).', description: 'You gain the ability to imbue mundane items with certain magical infusions.' }
    ],
    subclasses: [
      { id: 'sub-alchemist', classId: 'srd-2024-artificer', name: 'Alchemist', edition: '2024', source: 'TCoE', description: 'Brews Experimental Elixirs for healing, speed, resilience, and flight.', features: [{ name: 'Experimental Elixir', level: 3, snippet: 'Create magical elixirs after each Long Rest or by spending a spell slot.', description: 'Whenever you finish a Long Rest, you can magically produce an experimental elixir.' }] },
      { id: 'sub-armorer', classId: 'srd-2024-artificer', name: 'Armorer', edition: '2024', source: 'TCoE', description: 'Forges Arcane Armor in Guardian (Thunder Gauntlets) or Infiltrator (Lightning Launcher) models.', features: [{ name: 'Arcane Armor', level: 3, snippet: 'Heavy Armor with no STR requirement, INT-based armor weapons & Armor Model.', description: 'Your metallurgical pursuits have led to you making armor a conduit for your magic.' }] },
      { id: 'sub-artillerist', classId: 'srd-2024-artificer', name: 'Artillerist', edition: '2024', source: 'TCoE', description: 'Deploys magical Eldritch Cannons (Flamethrower, Force Ballista, Protector).', features: [{ name: 'Eldritch Cannon', level: 3, snippet: 'Summon a Small or Tiny magical cannon activated via Bonus Action.', description: 'You have learned how to create a magical cannon.' }] },
      { id: 'sub-battle-smith', classId: 'srd-2024-artificer', name: 'Battle Smith', edition: '2024', source: 'TCoE', description: 'Fights alongside a loyal Steel Defender and uses INT for magic weapon attacks.', features: [{ name: 'Battle Ready & Steel Defender', level: 3, snippet: 'Martial Weapons, use INT for magic weapon attacks, and command a Steel Defender.', description: 'Your combat training and your experiments with magic have paid off.' }] }
    ]
  },
  {
    id: 'srd-2014-blood-hunter',
    name: 'Blood Hunter',
    edition: '2014',
    source: 'Critical Role (2014)',
    hitDie: 10,
    primaryAbilities: ['str', 'dex', 'int'],
    savingThrows: ['dex', 'int'],
    armorProficiencies: ['Light Armor', 'Medium Armor', 'Shields'],
    weaponProficiencies: ['Simple Weapons', 'Martial Weapons'],
    toolProficiencies: ["Alchemist's Supplies"],
    skillCount: 3,
    skillChoices: ['acrobatics', 'arcana', 'athletics', 'history', 'insight', 'investigation', 'religion', 'survival'],
    subclassLevel: 3,
    subclassTitle: 'Blood Hunter Order',
    canCastSpells: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    description: 'Clever warriors driven by an unending determination to destroy evils old and new through forbidden hemocraft.',
    startingEquipmentOptions: [
      { label: 'Option A: Studded Leather & Martial Weapon', items: ['Studded Leather Armor', 'Longsword', 'Light Crossbow', "Explorer's Pack"] }
    ],
    startingGoldFormula: '125 GP',
    features: [
      { name: "Hunter's Bane", level: 1, snippet: 'Advantage on Survival checks to track & INT checks to recall lore on Fey, Fiends, and Undead.', description: 'You have survived the Hunter’s Bane, a dangerous, long-guarded ritual.' },
      { name: 'Blood Maledict', level: 1, snippet: 'Invoke Blood Curses (1/SR, amplifies by taking Hemocraft die damage).', description: 'You gain the ability to channel—or sometimes sacrifice—a part of your vital essence to curse and manipulate creatures.' },
      { name: 'Crimson Rite', level: 2, snippet: 'Bonus Action: Imbue weapon with extra Hemocraft die (1d4–1d10) elemental damage.', description: 'You learn to invoke a rite of hemocraft that infuses your weapon strikes with elemental energy.' }
    ],
    subclasses: [
      { id: 'sub-ghostslayer', classId: 'srd-2014-blood-hunter', name: 'Order of the Ghostslayer', edition: '2014', source: 'Critical Role', description: 'Ancient order wielding Rite of the Dawn (Radiant) and Curse Specialist.', features: [{ name: 'Rite of the Dawn', level: 3, snippet: 'Radiant Crimson Rite that deals extra damage to Undead.', description: 'You learn the Rite of the Dawn as part of your Crimson Rite feature.' }] },
      { id: 'sub-lycan', classId: 'srd-2014-blood-hunter', name: 'Order of the Lycan', edition: '2014', source: 'Critical Role', description: 'Harnesses controlled Hybrid Transformation for claws, AC bonus, and B/P/S resistance.', features: [{ name: 'Hybrid Transformation', level: 3, snippet: 'Bonus Action: Transform for +1 AC, unarmed Predatory Strikes & B/P/S resistance.', description: 'You begin to learn to control the lycanthropic curse that now lives in your blood.' }] },
      { id: 'sub-mutant', classId: 'srd-2014-blood-hunter', name: 'Order of the Mutant', edition: '2014', source: 'Critical Role', description: 'Brews alchemical Mutagens to alter physical and mental abilities.', features: [{ name: 'Mutagencraft', level: 3, snippet: 'Concoct Mutagens on a Short/Long Rest for custom stat boosts.', description: 'You discover the forbidden art of mutagencraft.' }] },
      { id: 'sub-profane-soul', classId: 'srd-2014-blood-hunter', name: 'Order of the Profane Soul', edition: '2014', source: 'Critical Role', description: 'Strikes a lesser Pact Magic bargain to weave Warlock spells into hemocraft.', features: [{ name: 'Pact Magic', level: 3, snippet: 'Cast Warlock spells using Hemocraft ability (INT or WIS).', description: 'You augment your combat prowess with the ability to cast spells.' }] }
    ]
  }
];

export const SRD_BACKGROUNDS: CompendiumBackground[] = [
  {
    id: 'srd-bg-acolyte',
    name: 'Acolyte',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You devoted yourself to service in a temple, either nestled in a town or secluded in a sacred grove.',
    skills: ['insight', 'religion'],
    tools: ["Calligrapher's Supplies"],
    abilityOptions: ['int', 'wis', 'cha'],
    originFeatName: 'Magic Initiate (Cleric)',
    featureName: 'Shelter of the Faithful',
    featureDescription: 'You and your companions can expect free healing and care at a temple, shrine, or other established presence of your faith.',
    equipmentDescription: "Calligrapher's Supplies, Book (prayers), Holy Symbol, Parchment (10 sheets), Robe, 8 GP",
    startingGold: 50
  },
  {
    id: 'srd-bg-soldier',
    name: 'Soldier',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You began training for war as soon as you reached adulthood and carry precious few memories of life before taking up arms.',
    skills: ['athletics', 'intimidation'],
    tools: ['Gaming Set'],
    abilityOptions: ['str', 'dex', 'con'],
    originFeatName: 'Savage Attacker',
    featureName: 'Military Rank',
    featureDescription: 'You have a military rank from your career as a soldier. Soldiers loyal to your former military organization still recognize your authority.',
    equipmentDescription: 'Spear, Shortbow, 20 Arrows, Gaming Set, Healer’s Kit, Quiver, Traveler’s Clothes, 14 GP',
    startingGold: 50
  },
  {
    id: 'srd-bg-sage',
    name: 'Sage',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You spent your formative years traveling between manors and monasteries, performing various odd jobs and services in exchange for access to their libraries.',
    skills: ['arcana', 'history'],
    tools: ["Calligrapher's Supplies"],
    abilityOptions: ['con', 'int', 'wis'],
    originFeatName: 'Magic Initiate (Wizard)',
    featureName: 'Researcher',
    featureDescription: 'When you attempt to learn or recall a piece of lore, if you do not know that information, you often know where and from whom you can obtain it.',
    equipmentDescription: "Quarterstaff, Calligrapher's Supplies, Book (history), Parchment (8 sheets), Robe, 8 GP",
    startingGold: 50
  },
  {
    id: 'srd-bg-criminal',
    name: 'Criminal',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You eked out a living in dark alleyways, cutting purses or burgling shops.',
    skills: ['sleightOfHand', 'stealth'],
    tools: ["Thieves' Tools"],
    abilityOptions: ['dex', 'con', 'int'],
    originFeatName: 'Alert',
    featureName: 'Criminal Contact',
    featureDescription: 'You have a reliable and trustworthy contact who acts as your liaison to a network of other criminals.',
    equipmentDescription: "2 Daggers, Thieves' Tools, Crowbar, 2 Pouches, Traveler's Clothes, 16 GP",
    startingGold: 50
  },
  {
    id: 'srd-bg-noble',
    name: 'Noble',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You were raised in a castle, surrounded by wealth, power, and privilege.',
    skills: ['history', 'persuasion'],
    tools: ['Gaming Set'],
    abilityOptions: ['str', 'int', 'cha'],
    originFeatName: 'Skilled',
    featureName: 'Position of Privilege',
    featureDescription: 'Thanks to your noble birth, people are inclined to think the best of you. You are welcome in high society.',
    equipmentDescription: 'Gaming Set, Fine Clothes, Perfume, 29 GP',
    startingGold: 50
  },
  {
    id: 'srd-bg-wayfarer',
    name: 'Wayfarer',
    edition: '2024',
    source: 'PHB (2024)',
    description: 'You grew up on the streets surrounded by similarly ill-fated castoffs, a few of them friends and a few of them rivals.',
    skills: ['insight', 'stealth'],
    tools: ["Thieves' Tools"],
    abilityOptions: ['dex', 'wis', 'cha'],
    originFeatName: 'Lucky',
    featureName: 'Streetwise',
    featureDescription: 'You know the secret patterns and flow to cities and can find passages through urban sprawl.',
    equipmentDescription: "2 Daggers, Thieves' Tools, Gaming Set, Bedroll, 2 Pouches, Traveler's Clothes, 16 GP",
    startingGold: 50
  }
];

export const SRD_FEATS: CompendiumFeat[] = [
  { id: 'feat-alert', name: 'Alert', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: 'Add Proficiency Bonus to Initiative & swap Initiative with a willing ally.', description: 'Always on the lookout for danger, you gain Proficiency Bonus to Initiative rolls and can swap your Initiative with one willing ally.' },
  { id: 'feat-tough', name: 'Tough', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: '+2 Max HP per character level.', description: 'Your Hit Point maximum increases by an amount equal to twice your character level when you gain this feat, and by +2 every time you gain a level thereafter.' },
  { id: 'feat-lucky', name: 'Lucky', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: 'Gain Luck Points equal to PB (LR) to grant Advantage or impose Disadvantage.', description: 'You have a number of Luck Points equal to your Proficiency Bonus and can spend them to give yourself Advantage on a d20 Test or impose Disadvantage on an attack roll against you.' },
  { id: 'feat-skilled', name: 'Skilled', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: 'Gain proficiency in any combination of 3 skills or tools.', description: 'You gain proficiency in any combination of three skills or tools of your choice.' },
  { id: 'feat-savage-attacker', name: 'Savage Attacker', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: 'Once per turn, roll weapon damage twice and use either roll.', description: 'You have trained to deal particularly damaging strikes. Once per turn when you hit a target with a weapon, you can roll the weapon’s damage dice twice and use either roll.' },
  { id: 'feat-magic-initiate', name: 'Magic Initiate', edition: '2024', category: 'Origin', source: 'PHB (2024)', snippet: 'Learn 2 cantrips and 1 level-1 spell (cast 1/LR free).', description: 'Choose Cleric, Druid, or Wizard. You learn two cantrips and one level 1 spell from that class’s spell list.' },
  { id: 'feat-war-caster', name: 'War Caster', edition: '2024', category: 'General', source: 'PHB (2024)', prerequisite: 'Spellcasting or Pact Magic', snippet: '+1 INT/WIS/CHA, Advantage on Concentration saves, cast spells as Opportunity Attacks.', description: 'You have Advantage on Constitution saving throws to maintain Concentration, can perform somatic components with weapons/shield, and cast spells as Opportunity Attacks.' },
  { id: 'feat-great-weapon-master', name: 'Great Weapon Master', edition: '2024', category: 'General', source: 'PHB (2024)', prerequisite: 'Strength 13+', abilityBonuses: { str: 1 }, snippet: '+1 STR, +PB damage on Heavy weapon hits, Bonus Action attack on crit/kill.', description: 'Increase your Strength by 1. When you hit with a Heavy weapon during your Attack action, deal extra damage equal to your Proficiency Bonus.' },
  { id: 'feat-sharpshooter', name: 'Sharpshooter', edition: '2024', category: 'General', source: 'PHB (2024)', prerequisite: 'Dexterity 13+', abilityBonuses: { dex: 1 }, snippet: '+1 DEX, ignore Half/Three-Quarters Cover, no Disadvantage at long range or 5 ft.', description: 'Increase your Dexterity by 1. Your ranged weapon attacks bypass cover and suffer no Disadvantage at long range.' },
  { id: 'feat-sentinel', name: 'Sentinel', edition: '2024', category: 'General', source: 'PHB (2024)', prerequisite: 'STR or DEX 13+', snippet: '+1 STR/DEX, Opportunity Attacks reduce target speed to 0 & trigger on Disengage.', description: 'You master techniques to take advantage of every drop in any enemy’s guard.' },
  { id: 'feat-resilient', name: 'Resilient', edition: '2024', category: 'General', source: 'PHB (2024)', snippet: '+1 to one ability score and proficiency in its saving throws.', description: 'Choose one ability in which you lack saving throw proficiency. Increase it by 1 and gain proficiency in saving throws using that ability.' },
  { id: 'feat-observant', name: 'Observant', edition: '2014', category: 'General', source: 'PHB (2014)', snippet: '+1 INT/WIS, +5 to Passive Perception and Passive Investigation.', description: 'Quick to notice details of your environment, you gain a +5 bonus to your passive Wisdom (Perception) and passive Intelligence (Investigation) scores.' }
];

export const SRD_SPELLS: CompendiumSpell[] = [
  { id: 'sp-fire-bolt', name: 'Fire Bolt', level: 0, school: 'Evocation', castingTime: '1 Action', range: '120 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Sorcerer', 'Wizard'], description: 'Hurl a mote of fire at a creature or object within range. Make a ranged spell attack; on a hit, the target takes 1d10 Fire damage.', damageDice: '1d10', damageType: 'Fire', isAttack: true, edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-eldritch-blast', name: 'Eldritch Blast', level: 0, school: 'Evocation', castingTime: '1 Action', range: '120 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Warlock'], description: 'A beam of crackling energy streaks toward a creature within range. Make a ranged spell attack; on a hit, the target takes 1d10 Force damage.', damageDice: '1d10', damageType: 'Force', isAttack: true, edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-sacred-flame', name: 'Sacred Flame', level: 0, school: 'Evocation', castingTime: '1 Action', range: '60 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Cleric'], description: 'Flame-like radiance descends on a creature you can see within range. The target must succeed on a Dexterity saving throw or take 1d8 Radiant damage.', damageDice: '1d8', damageType: 'Radiant', saveAbility: 'dex', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-guidance', name: 'Guidance', level: 0, school: 'Divination', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, classes: ['Cleric', 'Druid'], description: 'Touch a willing creature and choose a skill. Until the spell ends, the creature adds 1d4 to any ability check using the chosen skill.', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-vicious-mockery', name: 'Vicious Mockery', level: 0, school: 'Enchantment', castingTime: '1 Action', range: '60 ft.', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Bard'], description: 'Unleash a string of insults laced with subtle enchantments. Target makes a Wisdom save or takes 1d6 Psychic damage and has Disadvantage on its next attack.', damageDice: '1d6', damageType: 'Psychic', saveAbility: 'wis', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-mage-hand', name: 'Mage Hand', level: 0, school: 'Conjuration', castingTime: '1 Action', range: '30 ft.', components: 'V, S', duration: '1 minute', concentration: false, ritual: false, classes: ['Bard', 'Sorcerer', 'Warlock', 'Wizard'], description: 'A spectral, floating hand appears at a point you choose within range.', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-shield', name: 'Shield', level: 1, school: 'Abjuration', castingTime: '1 Reaction', range: 'Self', components: 'V, S', duration: '1 round', concentration: false, ritual: false, classes: ['Sorcerer', 'Wizard'], description: 'An invisible barrier of magical force appears and protects you. Until the start of your next turn, you have a +5 bonus to AC, including against the triggering attack.', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-magic-missile', name: 'Magic Missile', level: 1, school: 'Evocation', castingTime: '1 Action', range: '120 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Sorcerer', 'Wizard'], description: 'Create three glowing darts of magical force. Each dart automatically hits a creature of your choice and deals 1d4 + 1 Force damage.', damageDice: '3d4+3', damageType: 'Force', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-cure-wounds', name: 'Cure Wounds', level: 1, school: 'Abjuration', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger'], description: 'A creature you touch regains Hit Points equal to 2d8 plus your spellcasting ability modifier.', damageDice: '2d8', damageType: 'Healing', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-healing-word', name: 'Healing Word', level: 1, school: 'Abjuration', castingTime: '1 Bonus Action', range: '60 ft.', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Bard', 'Cleric', 'Druid'], description: 'A creature of your choice that you can see within range regains Hit Points equal to 2d4 plus your spellcasting ability modifier.', damageDice: '2d4', damageType: 'Healing', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-bless', name: 'Bless', level: 1, school: 'Enchantment', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, classes: ['Cleric', 'Paladin'], description: 'Bless up to three creatures of your choice within range. Whenever a target makes an attack roll or saving throw, it adds 1d4 to the roll.', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-hunters-mark', name: "Hunter's Mark", level: 1, school: 'Divination', castingTime: '1 Bonus Action', range: '90 ft.', components: 'V', duration: 'Concentration, up to 1 hour', concentration: true, ritual: false, classes: ['Ranger'], description: 'Mystically mark a creature as your quarry. Deal an extra 1d6 Force damage whenever you hit it with an attack roll.', damageDice: '1d6', damageType: 'Force', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-divine-smite', name: 'Divine Smite', level: 1, school: 'Evocation', castingTime: '1 Bonus Action', range: 'Self', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Paladin'], description: 'Immediately after hitting a target with a Melee weapon or Unarmed Strike, deal an extra 2d8 Radiant damage (+1d8 vs Fiend/Undead).', damageDice: '2d8', damageType: 'Radiant', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-hex', name: 'Hex', level: 1, school: 'Enchantment', castingTime: '1 Bonus Action', range: '90 ft.', components: 'V, S, M', duration: 'Concentration, up to 1 hour', concentration: true, ritual: false, classes: ['Warlock'], description: 'Curse a creature you can see within range. Deal an extra 1d6 Necrotic damage whenever you hit it with an attack roll.', damageDice: '1d6', damageType: 'Necrotic', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-misty-step', name: 'Misty Step', level: 2, school: 'Conjuration', castingTime: '1 Bonus Action', range: 'Self', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Sorcerer', 'Warlock', 'Wizard'], description: 'Briefly surrounded by silvery mist, you teleport up to 30 feet to an unoccupied space you can see.', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-spiritual-weapon', name: 'Spiritual Weapon', level: 2, school: 'Evocation', castingTime: '1 Bonus Action', range: '60 ft.', components: 'V, S', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, classes: ['Cleric'], description: 'Create a floating spectral force weapon that makes melee spell attacks dealing 1d8 + spellcasting modifier Force damage.', damageDice: '1d8', damageType: 'Force', isAttack: true, edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-fireball', name: 'Fireball', level: 3, school: 'Evocation', castingTime: '1 Action', range: '150 ft.', components: 'V, S, M', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Sorcerer', 'Wizard'], description: 'A bright streak flashes from your pointing finger to a point within range and blossoms into a 20-foot-radius Sphere. Each creature makes a Dexterity save or takes 8d6 Fire damage (half on success).', damageDice: '8d6', damageType: 'Fire', saveAbility: 'dex', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-counterspell', name: 'Counterspell', level: 3, school: 'Abjuration', castingTime: '1 Reaction', range: '60 ft.', components: 'S', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Sorcerer', 'Warlock', 'Wizard'], description: 'Attempt to interrupt a creature in the process of casting a spell. The creature must make a Constitution saving throw or its spell dissipates.', saveAbility: 'con', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-spirit-guardians', name: 'Spirit Guardians', level: 3, school: 'Conjuration', castingTime: '1 Action', range: 'Self (15-ft. Emanation)', components: 'V, S, M', duration: 'Concentration, up to 10 minutes', concentration: true, ritual: false, classes: ['Cleric'], description: 'Protective spirits flit around you in a 15-foot Emanation. Enemies make a Wisdom save or take 3d8 Radiant or Necrotic damage (half on success).', damageDice: '3d8', damageType: 'Radiant', saveAbility: 'wis', edition: '2024', source: 'PHB (2024)' },
  { id: 'sp-revivify', name: 'Revivify', level: 3, school: 'Necromancy', castingTime: '1 Action', range: 'Touch', components: 'V, S, M (300 GP diamond)', duration: 'Instantaneous', concentration: false, ritual: false, classes: ['Cleric', 'Druid', 'Paladin', 'Ranger'], description: 'Touch a creature that has died within the last minute. That creature returns to life with 1 Hit Point.', edition: '2024', source: 'PHB (2024)' }
];

export const SRD_ITEMS: CompendiumItem[] = [
  // Weapons
  { id: 'itm-longsword', name: 'Longsword', category: 'weapon', weight: 3, cost: '15 GP', damageDice: '1d8', versatileDice: '1d10', damageType: 'Slashing', weaponRange: '5 ft.', properties: ['Versatile (1d10)', 'Sap'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-greatsword', name: 'Greatsword', category: 'weapon', weight: 6, cost: '50 GP', damageDice: '2d6', damageType: 'Slashing', weaponRange: '5 ft.', properties: ['Heavy', 'Two-Handed', 'Graze'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-greataxe', name: 'Greataxe', category: 'weapon', weight: 7, cost: '30 GP', damageDice: '1d12', damageType: 'Slashing', weaponRange: '5 ft.', properties: ['Heavy', 'Two-Handed', 'Cleave'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-rapier', name: 'Rapier', category: 'weapon', weight: 2, cost: '25 GP', damageDice: '1d8', damageType: 'Piercing', weaponRange: '5 ft.', properties: ['Finesse', 'Vex'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-shortsword', name: 'Shortsword', category: 'weapon', weight: 2, cost: '10 GP', damageDice: '1d6', damageType: 'Piercing', weaponRange: '5 ft.', properties: ['Finesse', 'Light', 'Vex'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-scimitar', name: 'Scimitar', category: 'weapon', weight: 3, cost: '25 GP', damageDice: '1d6', damageType: 'Slashing', weaponRange: '5 ft.', properties: ['Finesse', 'Light', 'Nick'], description: 'Martial melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-dagger', name: 'Dagger', category: 'weapon', weight: 1, cost: '2 GP', damageDice: '1d4', damageType: 'Piercing', weaponRange: '20/60 ft.', properties: ['Finesse', 'Light', 'Thrown', 'Nick'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-mace', name: 'Mace', category: 'weapon', weight: 4, cost: '5 GP', damageDice: '1d6', damageType: 'Bludgeoning', weaponRange: '5 ft.', properties: ['Sap'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-quarterstaff', name: 'Quarterstaff', category: 'weapon', weight: 4, cost: '2 SP', damageDice: '1d6', versatileDice: '1d8', damageType: 'Bludgeoning', weaponRange: '5 ft.', properties: ['Versatile (1d8)', 'Topple'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-spear', name: 'Spear', category: 'weapon', weight: 3, cost: '1 GP', damageDice: '1d6', versatileDice: '1d8', damageType: 'Piercing', weaponRange: '20/60 ft.', properties: ['Thrown', 'Versatile (1d8)', 'Sap'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-javelin', name: 'Javelin', category: 'weapon', weight: 2, cost: '5 SP', damageDice: '1d6', damageType: 'Piercing', weaponRange: '30/120 ft.', properties: ['Thrown', 'Slow'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-handaxe', name: 'Handaxe', category: 'weapon', weight: 2, cost: '5 GP', damageDice: '1d6', damageType: 'Slashing', weaponRange: '20/60 ft.', properties: ['Light', 'Thrown', 'Vex'], description: 'Simple melee weapon.', source: 'PHB (2024)' },
  { id: 'itm-longbow', name: 'Longbow', category: 'weapon', weight: 2, cost: '50 GP', damageDice: '1d8', damageType: 'Piercing', weaponRange: '150/600 ft.', properties: ['Ranged', 'Heavy', 'Two-Handed', 'Ammunition', 'Slow'], description: 'Martial ranged weapon.', source: 'PHB (2024)' },
  { id: 'itm-shortbow', name: 'Shortbow', category: 'weapon', weight: 2, cost: '25 GP', damageDice: '1d6', damageType: 'Piercing', weaponRange: '80/320 ft.', properties: ['Ranged', 'Two-Handed', 'Ammunition', 'Vex'], description: 'Simple ranged weapon.', source: 'PHB (2024)' },
  { id: 'itm-light-crossbow', name: 'Light Crossbow', category: 'weapon', weight: 5, cost: '25 GP', damageDice: '1d8', damageType: 'Piercing', weaponRange: '80/320 ft.', properties: ['Ranged', 'Loading', 'Two-Handed', 'Ammunition'], description: 'Simple ranged weapon.', source: 'PHB (2024)' },
  // Armor & Shields
  { id: 'itm-leather', name: 'Leather Armor', category: 'armor', armorType: 'light', baseAc: 11, maxDexBonus: null, weight: 10, cost: '10 GP', description: 'Light Armor. AC = 11 + DEX modifier.', source: 'PHB (2024)' },
  { id: 'itm-studded-leather', name: 'Studded Leather Armor', category: 'armor', armorType: 'light', baseAc: 12, maxDexBonus: null, weight: 13, cost: '45 GP', description: 'Light Armor. AC = 12 + DEX modifier.', source: 'PHB (2024)' },
  { id: 'itm-chain-shirt', name: 'Chain Shirt', category: 'armor', armorType: 'medium', baseAc: 13, maxDexBonus: 2, weight: 20, cost: '50 GP', description: 'Medium Armor. AC = 13 + DEX (max 2).', source: 'PHB (2024)' },
  { id: 'itm-scale-mail', name: 'Scale Mail', category: 'armor', armorType: 'medium', baseAc: 14, maxDexBonus: 2, stealthDisadvantage: true, weight: 45, cost: '50 GP', description: 'Medium Armor. AC = 14 + DEX (max 2). Disadvantage on Stealth.', source: 'PHB (2024)' },
  { id: 'itm-breastplate', name: 'Breastplate', category: 'armor', armorType: 'medium', baseAc: 14, maxDexBonus: 2, weight: 20, cost: '400 GP', description: 'Medium Armor. AC = 14 + DEX (max 2).', source: 'PHB (2024)' },
  { id: 'itm-half-plate', name: 'Half Plate Armor', category: 'armor', armorType: 'medium', baseAc: 15, maxDexBonus: 2, stealthDisadvantage: true, weight: 40, cost: '750 GP', description: 'Medium Armor. AC = 15 + DEX (max 2). Disadvantage on Stealth.', source: 'PHB (2024)' },
  { id: 'itm-chain-mail', name: 'Chain Mail', category: 'armor', armorType: 'heavy', baseAc: 16, maxDexBonus: 0, strRequirement: 13, stealthDisadvantage: true, weight: 55, cost: '75 GP', description: 'Heavy Armor. AC = 16. Requires STR 13. Disadvantage on Stealth.', source: 'PHB (2024)' },
  { id: 'itm-plate', name: 'Plate Armor', category: 'armor', armorType: 'heavy', baseAc: 18, maxDexBonus: 0, strRequirement: 15, stealthDisadvantage: true, weight: 65, cost: '1,500 GP', description: 'Heavy Armor. AC = 18. Requires STR 15. Disadvantage on Stealth.', source: 'PHB (2024)' },
  { id: 'itm-shield', name: 'Shield', category: 'shield', armorType: 'shield', baseAc: 2, weight: 6, cost: '10 GP', description: '+2 bonus to Armor Class while wielded.', source: 'PHB (2024)' },
  // Magic Items
  { id: 'itm-longsword-p1', name: 'Longsword, +1', category: 'weapon', weight: 3, rarity: 'Uncommon', isMagical: true, damageDice: '1d8', versatileDice: '1d10', damageType: 'Slashing', weaponRange: '5 ft.', properties: ['Versatile (1d10)'], attackBonus: 1, damageBonus: 1, description: 'You have a +1 bonus to attack and damage rolls made with this magic weapon.', source: 'DMG (2024)' },
  { id: 'itm-cloak-protection', name: 'Cloak of Protection', category: 'wondrous', weight: 1, rarity: 'Uncommon', isMagical: true, requiresAttunement: true, acBonus: 1, description: 'You gain a +1 bonus to Armor Class and saving throws while you wear this cloak.', source: 'DMG (2024)' },
  { id: 'itm-ring-protection', name: 'Ring of Protection', category: 'ring', weight: 0, rarity: 'Rare', isMagical: true, requiresAttunement: true, acBonus: 1, description: 'You gain a +1 bonus to Armor Class and saving throws while wearing this ring.', source: 'DMG (2024)' },
  { id: 'itm-bag-holding', name: 'Bag of Holding', category: 'container', weight: 15, rarity: 'Uncommon', isMagical: true, description: 'Extradimensional space holding up to 500 lbs while always weighing 15 lbs.', source: 'DMG (2024)' },
  { id: 'itm-potion-healing', name: 'Potion of Healing', category: 'potion', weight: 0.5, cost: '50 GP', rarity: 'Common', isMagical: true, description: 'As a Bonus Action, drink this potion to regain 2d4 + 2 Hit Points.', source: 'PHB (2024)' },
  // Gear & Packs
  { id: 'itm-explorers-pack', name: "Explorer's Pack", category: 'gear', weight: 55, cost: '10 GP', description: 'Backpack, Bedroll, 2 Oil flasks, 10 Rations, Rope, Tinderbox, 10 Torches, Waterskin.', source: 'PHB (2024)' },
  { id: 'itm-dungeoneers-pack', name: "Dungeoneer's Pack", category: 'gear', weight: 55, cost: '12 GP', description: 'Backpack, Caltrops, Crowbar, 2 Oil flasks, 10 Rations, Rope, Tinderbox, 10 Torches, Waterskin.', source: 'PHB (2024)' },
  { id: 'itm-scholars-pack', name: "Scholar's Pack", category: 'gear', weight: 22, cost: '40 GP', description: 'Backpack, Book, Ink, Ink Pen, Lamp, 10 Oil flasks, 10 Parchment sheets, Tinderbox.', source: 'PHB (2024)' },
  { id: 'itm-priests-pack', name: "Priest's Pack", category: 'gear', weight: 29, cost: '33 GP', description: 'Backpack, Blanket, Holy Water, Lamp, 7 Rations, Robe, Tinderbox.', source: 'PHB (2024)' },
  { id: 'itm-thieves-tools', name: "Thieves' Tools", category: 'tool', weight: 1, cost: '25 GP', description: 'File, lock picks, small mirror, narrow-bladed scissors, and pliers.', source: 'PHB (2024)' },
  { id: 'itm-arrow', name: 'Arrow (20)', category: 'ammunition', weight: 1, cost: '1 GP', description: 'Ammunition for bows.', source: 'PHB (2024)' },
  { id: 'itm-spellbook', name: 'Spellbook', category: 'gear', weight: 3, cost: '50 GP', description: 'Leather-bound tome with 100 blank vellum pages suitable for recording spells.', source: 'PHB (2024)' },
  { id: 'itm-holy-symbol', name: 'Holy Symbol', category: 'gear', weight: 1, cost: '5 GP', description: 'Amulet, emblem, or reliquary used as a spellcasting focus.', source: 'PHB (2024)' }
];
