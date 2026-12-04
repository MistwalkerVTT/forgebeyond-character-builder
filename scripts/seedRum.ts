import { computeCharacter } from '../src/engine/characterCalculator';
import type { CharacterSheetData } from '../src/types/character';

const now = new Date().toISOString();

const rum: CharacterSheetData = {
  id: 'rum-coastal-crusher',
  ownerId: 'public',
  ownerName: 'Scott',
  createdAt: now,
  updatedAt: now,

  name: 'Rum ("Rumble")',
  avatarUrl: '',
  xp: 34000,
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
    usePrerequisites: false, // Homebrew species & custom skill count
    encumbranceType: 'standard',
    ignoreCoinWeight: false,
    abilityDisplay: 'modifier-top',
    privacy: 'public'
  },

  speciesId: 'homebrew-cursed-polar-bear',
  speciesName: 'Cursed Wild Shape — Awakened Polar Bear',
  speciesEdition: '2014',
  speciesSize: 'Large',
  speciesSpeed: 40,
  speciesDarkvision: 0,
  speciesAbilityBonuses: { wis: 2, con: 1 },
  speciesLanguages: [
    'Common (understands, cannot speak)',
    'Druidic (understands, cannot speak)'
  ],
  speciesTraits: [
    {
      id: 'rum-trait-smell',
      name: 'Keen Smell',
      sourceType: 'species',
      sourceName: 'Awakened Polar Bear',
      snippet: 'Advantage on Wisdom (Perception) checks that rely on smell (Passive 23).',
      description: 'You have Advantage on Wisdom (Perception) checks that rely on smell. Swim Speed: 30 ft.'
    },
    {
      id: 'rum-trait-arctic',
      name: 'Arctic Resilience',
      sourceType: 'species',
      sourceName: 'Awakened Polar Bear',
      snippet: 'Advantage on saving throws against extreme cold and cold-weather hazards.',
      description: 'Adapted to frozen coasts and icy seas, you have Advantage on saving throws against extreme cold and cold-weather hazards.'
    },
    {
      id: 'rum-trait-casting',
      name: 'Bear Casting & Limitations',
      sourceType: 'species',
      sourceName: 'Awakened Polar Bear',
      snippet: 'Cast Druid spells via glowing blue fur runes & arctic vest; cannot wear standard humanoid armor or wield weapons.',
      description: 'You can cast Druid spells in your polar bear form using the glowing blue runes in your fur and your arctic vest as your druidic focus. You cannot wear standard humanoid armor, wield weapons/shields, or use items requiring human hands unless custom-fitted.'
    },
    {
      id: 'rum-trait-locked',
      name: 'Locked Form',
      sourceType: 'species',
      sourceName: 'Awakened Polar Bear',
      snippet: 'Polar bear body is your permanent HP pool; Wild Shape turns you into other beasts (up to CR 1).',
      description: 'Your polar bear body is your permanent, single HP pool. You can still expend Wild Shape charges to turn into other beasts (up to CR 1, including flying and swimming forms like a Giant Eagle, Reef Shark, or Octopus), reverting back to your polar bear form when they end.'
    }
  ],

  backgroundId: 'bg-gladiator',
  backgroundName: 'Entertainer (Gladiator)',
  backgroundEdition: '2014',
  backgroundAbilityBonuses: {},
  backgroundSkills: ['athletics', 'performance'],
  backgroundTools: ['Disguise Kit (or Vehicles: Water)'],
  backgroundLanguages: [],
  backgroundFeature: {
    name: 'By Popular Demand (Arena Veteran)',
    description: 'Reflecting years as an exhibition arena beast ("Rumble, the Coastal Crusher"), you can always find a place to perform or draw a crowd.'
  },

  classes: [
    {
      id: 'rum-druid-8',
      classId: 'srd-2024-druid',
      className: 'Druid',
      edition: '2014',
      level: 8,
      hitDie: 8,
      isStartingClass: true,
      subclassId: 'sub-land-coast',
      subclassName: 'Circle of the Land: Coast',
      spellcastingAbility: 'wis',
      casterProgression: 'full',
      chosenSkills: ['perception', 'survival', 'nature'],
      chosenExpertise: [],
      hpPerLevel: {},
      asiChoices: {
        4: {
          type: 'feat',
          featId: 'feat-resilient',
          featName: 'Resilient (Constitution)',
          abilityBonuses: { con: 1 }
        },
        8: {
          type: 'asi',
          abilityBonuses: { wis: 2 }
        }
      }
    }
  ],

  abilityMethod: 'manual',
  baseAbilities: { str: 14, dex: 12, con: 14, int: 10, wis: 16, cha: 8 },
  abilityOverrides: {},
  abilityBonusesManual: {},

  hpCurrent: 67,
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
  armorProficiencies: ['Natural Thick Hide (Custom Arctic Vest)'],
  weaponProficiencies: ['Natural Weapons (Bite, Claws)'],
  toolProficiencies: ['Herbalism Kit', 'Disguise Kit (or Vehicles: Water)'],
  languages: [
    'Common (understands, cannot speak)',
    'Druidic (understands, cannot speak) — Only Wulken Haverstaad fully understands him'
  ],
  skillOverrides: {},
  saveOverrides: {
    con: { proficient: true }
  },

  spells: [
    // Cantrips (3)
    { id: 'sp-shape-water', name: 'Shape Water', level: 0, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'S', duration: 'Instantaneous / 1 hour', concentration: false, ritual: false, description: "Rum's signature everyday trick—freezing ice sculptures, steering small skiffs, testing drinks, and shaping a 5-ft cube of water.", prepared: true, alwaysPrepared: true },
    { id: 'sp-guidance', name: 'Guidance', level: 0, school: 'Divination', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, description: "A reassuring paw pat on Wulken's shoulder. Target adds 1d4 to one ability check.", prepared: true, alwaysPrepared: true },
    { id: 'sp-thorn-whip', name: 'Thorn Whip', level: 0, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: 'Instantaneous', concentration: false, ritual: false, damageDice: '2d6', damageType: 'Piercing', isAttack: true, description: 'Flavored as a spectral kelp lash used to pull allies out of danger or yank enemies 10 ft. closer. Melee spell attack dealing 2d6 piercing at level 8.', prepared: true, alwaysPrepared: true },

    // Circle of the Land (Coast) — Always Prepared (6)
    { id: 'sp-mirror-image', name: 'Mirror Image', level: 2, school: 'Illusion', castingTime: '1 Action', range: 'Self', components: 'V, S', duration: '1 minute', concentration: false, ritual: false, description: 'Circle of the Land (Coast) — Always Prepared. Your ultimate panic button: creates 3 illusory duplicates of yourself.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },
    { id: 'sp-misty-step', name: 'Misty Step', level: 2, school: 'Conjuration', castingTime: '1 Bonus Action', range: 'Self', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, description: 'Circle of the Land (Coast) — Always Prepared. Briefly surrounded by sea mist, teleport up to 30 feet to an unoccupied space you can see.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },
    { id: 'sp-water-breathing', name: 'Water Breathing', level: 3, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: '24 hours', concentration: false, ritual: true, description: 'Circle of the Land (Coast) — Always Prepared. Cast on the whole party (up to 10 creatures) every morning as a ritual so they can breathe underwater for 24 hours.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },
    { id: 'sp-water-walk', name: 'Water Walk', level: 3, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: '1 hour', concentration: false, ritual: true, description: 'Circle of the Land (Coast) — Always Prepared. Cast on the party as a ritual so heavy-armored Wulken does not sink.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },
    { id: 'sp-control-water', name: 'Control Water', level: 4, school: 'Transmutation', castingTime: '1 Action', range: '300 ft.', components: 'V, S, M', duration: 'Concentration, up to 10 minutes', concentration: true, ritual: false, description: 'Circle of the Land (Coast) — Always Prepared. Control freestanding water in a 100-ft cube: Flood, Part Water, Redirect Flow, or Whirlpool.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },
    { id: 'sp-freedom-of-movement', name: 'Freedom of Movement', level: 4, school: 'Abjuration', castingTime: '1 Action', range: 'Touch', components: 'V, S, M', duration: '1 hour', concentration: false, ritual: false, description: 'Circle of the Land (Coast) — Always Prepared. Target ignores difficult terrain, cannot be paralyzed or restrained by magic, and moves/attacks freely underwater.', prepared: true, alwaysPrepared: true, sourceClass: 'Circle (Coast)' },

    // Daily Prepared Spells (13)
    { id: 'sp-absorb-elements', name: 'Absorb Elements', level: 1, school: 'Abjuration', castingTime: '1 Reaction', range: 'Self', components: 'S', duration: '1 round', concentration: false, ritual: false, description: 'Gain resistance to the triggering acid, cold, fire, lightning, or thunder damage until your next turn, and add 1d6 of that type to your next melee hit.', prepared: true },
    { id: 'sp-create-water', name: 'Create or Destroy Water', level: 1, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: 'Instantaneous', concentration: false, ritual: false, description: 'Create up to 10 gallons of clean water or destroy up to 10 gallons / clear fog in a 30-ft cube.', prepared: true },
    { id: 'sp-cure-wounds', name: 'Cure Wounds', level: 1, school: 'Evocation', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, damageDice: '1d8+5', damageType: 'Healing', description: 'Restore 1d8 + 5 HP by touch (or swap for Goodberry — dried coastal kelp snacks).', prepared: true },
    { id: 'sp-healing-word', name: 'Healing Word', level: 1, school: 'Evocation', castingTime: '1 Bonus Action', range: '60 ft.', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, damageDice: '1d4+5', damageType: 'Healing', description: 'A creature you can see within 60 ft. regains 1d4 + 5 Hit Points.', prepared: true },
    { id: 'sp-speak-animals', name: 'Speak with Animals', level: 1, school: 'Divination', castingTime: '1 Action', range: 'Self', components: 'V, S', duration: '10 minutes', concentration: false, ritual: true, description: 'Comprehend and verbally communicate with beasts for 10 minutes.', prepared: true },
    { id: 'sp-lesser-restoration', name: 'Lesser Restoration', level: 2, school: 'Abjuration', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, description: 'End one disease or one condition (blinded, deafened, paralyzed, or poisoned) on a creature you touch.', prepared: true },
    { id: 'sp-pass-without-trace', name: 'Pass Without Trace', level: 2, school: 'Abjuration', castingTime: '1 Action', range: 'Self (30 ft.)', components: 'V, S, M', duration: 'Concentration, up to 1 hour', concentration: true, ritual: false, description: 'You and allies within 30 feet gain +10 to Dexterity (Stealth) checks and leave no tracks.', prepared: true },
    { id: 'sp-hold-person', name: 'Hold Person', level: 2, school: 'Enchantment', castingTime: '1 Action', range: '60 ft.', components: 'V, S, M', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, saveAbility: 'wis', description: 'Target humanoid must succeed on a Wisdom saving throw (DC 16) or be Paralyzed.', prepared: true },
    { id: 'sp-dispel-magic', name: 'Dispel Magic', level: 3, school: 'Abjuration', castingTime: '1 Action', range: '120 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, description: 'End spells of 3rd level or lower on a target; for higher-level spells make a WIS check (DC 10 + spell level).', prepared: true },
    { id: 'sp-tidal-wave', name: 'Tidal Wave', level: 3, school: 'Conjuration', castingTime: '1 Action', range: '120 ft.', components: 'V, S, M', duration: 'Instantaneous', concentration: false, ritual: false, damageDice: '4d8', damageType: 'Bludgeoning', saveAbility: 'dex', description: 'Conjure a 30×10×10 ft. wave of water. DEX save (DC 16) or take 4d8 bludgeoning and be knocked Prone (non-lethal area knock-prone).', prepared: true },
    { id: 'sp-wall-of-water', name: 'Wall of Water', level: 3, school: 'Evocation', castingTime: '1 Action', range: '60 ft.', components: 'V, S, M', duration: 'Concentration, up to 10 minutes', concentration: true, ritual: false, description: 'Create a 30-ft long, 10-ft high wall of rushing water that imposes Disadvantage on ranged attacks and halves fire damage passing through it.', prepared: true },
    { id: 'sp-polymorph', name: 'Polymorph', level: 4, school: 'Transmutation', castingTime: '1 Action', range: '60 ft.', components: 'V, S, M', duration: 'Concentration, up to 1 hour', concentration: true, ritual: false, saveAbility: 'wis', description: 'Transform a creature into a new beast form (e.g., turn a low-HP ally into a Giant Ape or Killer Whale).', prepared: true },
    { id: 'sp-watery-sphere', name: 'Watery Sphere', level: 4, school: 'Conjuration', castingTime: '1 Action', range: '90 ft.', components: 'V, S, M', duration: 'Concentration, up to 1 minute', concentration: true, ritual: false, saveAbility: 'str', description: 'Conjure a 5-ft-radius sphere of water that traps up to four Medium creatures (STR save DC 16) in floating bubbles instead of hurting them.', prepared: true }
  ],
  spellSlotsUsed: {},
  pactSlotsUsed: 0,

  currency: { cp: 0, sp: 0, ep: 0, gp: 50, pp: 0 },
  containers: [
    { id: 'equipment', name: 'Equipped / Harness' },
    { id: 'backpack', name: 'Waterproof Satchel' }
  ],
  inventory: [
    {
      id: 'rum-armor-vest',
      name: "Arctic Traveler's Harness & Vest (Natural Thick Hide)",
      category: 'armor',
      armorType: 'light',
      baseAc: 13,
      maxDexBonus: null,
      quantity: 1,
      weight: 12,
      equipped: true,
      containerId: 'equipment',
      description: 'Natural Thick Hide + Reinforced leather and quilted blue wool lined with white fur (AC 13 + DEX = 14). Fitted with waterproof pouches for coastal herbs, loose-leaf tea tins, and a whetstone.'
    },
    {
      id: 'rum-wpn-bite',
      name: 'Bite (Natural Weapon)',
      category: 'weapon',
      damageDice: '1d8',
      damageType: 'Piercing',
      weaponRange: '5 ft.',
      properties: ['Natural Weapon', 'Emergency Only'],
      abilityOverride: 'str',
      proficient: true,
      quantity: 1,
      weight: 0,
      equipped: true,
      containerId: 'equipment',
      description: 'Natural bear bite. Used only in dire emergencies, since Rum swore off violence.'
    },
    {
      id: 'rum-wpn-claws',
      name: 'Claws (Filed Blunt)',
      category: 'weapon',
      damageDice: '2d6',
      damageType: 'Bludgeoning / Slashing',
      weaponRange: '5 ft.',
      properties: ['Natural Weapon', 'Non-Lethal'],
      abilityOverride: 'str',
      proficient: true,
      quantity: 1,
      weight: 0,
      equipped: true,
      containerId: 'equipment',
      description: 'Filed blunt with a whetstone daily. Rum pulls his punches to deal non-lethal damage whenever forced to swipe.'
    },
    {
      id: 'rum-focus',
      name: 'Druidic Focus (Driftwood & Bone Talismans)',
      category: 'gear',
      quantity: 1,
      weight: 1,
      equipped: true,
      containerId: 'equipment',
      description: 'Carved driftwood and bone talismans woven directly into his vest and braided fur, glowing faintly blue when he channels water magic.'
    },
    {
      id: 'rum-whetstone',
      name: 'Heavy Whetstone',
      category: 'gear',
      quantity: 1,
      weight: 2,
      equipped: false,
      containerId: 'equipment',
      description: 'Used daily by Rum to file his claws blunt and keep them non-lethal.'
    },
    {
      id: 'rum-paints',
      name: 'Waterproof Satchel (Watercolor Paints, Thick Brush & Seascapes)',
      category: 'gear',
      quantity: 1,
      weight: 4,
      equipped: false,
      containerId: 'backpack',
      description: 'Contains watercolor paints, a thick wooden brush he holds in his teeth, and rolled-up seascapes.'
    },
    {
      id: 'rum-tea',
      name: 'Tin of Salted Mackerel & Chamomile Tea Leaves',
      category: 'gear',
      quantity: 1,
      weight: 2,
      equipped: false,
      containerId: 'backpack',
      description: 'Comfort rations and calming chamomile tea.'
    },
    {
      id: 'rum-medal',
      name: 'Bent Tin Championship Souvenir Medal',
      category: 'gear',
      quantity: 1,
      weight: 0.2,
      equipped: true,
      containerId: 'equipment',
      description: 'A slightly bent, tin championship souvenir medal from the tourney circuit ("Rumble, the Coastal Crusher") tucked secretly inside his vest lining.'
    },
    {
      id: 'rum-herbalism',
      name: 'Herbalism Kit',
      category: 'tool',
      quantity: 1,
      weight: 3,
      equipped: false,
      containerId: 'backpack',
      description: 'Coastal herbs, pouches, mortar, and salves.'
    }
  ],

  resources: [
    {
      id: 'rum-res-wildshape',
      name: 'Wild Shape (CR 1, 4 hrs, Swim/Fly)',
      source: 'Druid',
      max: 2,
      used: 0,
      resetOn: 'short',
      activationType: 'action',
      description: 'Transform into beasts up to CR 1 (including flying and swimming forms like Giant Eagle, Reef Shark, or Octopus). Lasts up to 4 hours.'
    },
    {
      id: 'rum-res-natrec',
      name: 'Natural Recovery (4 Slot Levels)',
      source: 'Circle of the Land',
      max: 1,
      used: 0,
      resetOn: 'long',
      activationType: 'special',
      description: 'During a Short Rest, recover expended spell slots with a combined level equal to or less than 4.'
    }
  ],

  customActions: [],
  customModifiers: [],
  feats: [
    {
      id: 'rum-feat-resilient-con',
      name: 'Resilient (Constitution)',
      sourceType: 'feat',
      sourceName: 'Level 4 Feat',
      snippet: '+1 CON (16) and proficiency in Constitution saving throws (+6 total).',
      description: 'Increase your Constitution score by 1 and gain proficiency in Constitution saving throws so you rarely lose concentration on water/control spells.'
    }
  ],
  customFeatures: [
    {
      id: 'rum-feat-lands-stride',
      name: "Land's Stride (Level 6)",
      sourceType: 'subclass',
      sourceName: 'Circle of the Land: Coast',
      levelRequired: 6,
      snippet: 'Ignore nonmagical difficult terrain; pass through nonmagical plants unharmed; Adv on saves vs magical plants.',
      description: 'Moving through nonmagical difficult terrain costs no extra movement. You can also pass through nonmagical plants without being slowed by them and without taking damage from them if they have thorns, spines, or a similar hazard.'
    }
  ],
  extras: [
    {
      id: 'rum-ws-eagle',
      name: 'Giant Eagle (Wild Shape — CR 1)',
      category: 'wildshape',
      creatureType: 'Large Beast',
      ac: 13,
      hpCurrent: 26,
      hpMax: 26,
      speed: '10 ft., fly 80 ft.',
      cr: '1',
      attacks: [
        { name: 'Beak', toHit: 5, damage: '1d6+3 piercing' },
        { name: 'Talons', toHit: 5, damage: '2d6+3 slashing' }
      ],
      notes: 'Keen Sight (Adv on Perception relying on sight). Multiattack: 1 Beak + 1 Talons.'
    },
    {
      id: 'rum-ws-shark',
      name: 'Reef Shark (Wild Shape — CR 1/2)',
      category: 'wildshape',
      creatureType: 'Medium Beast',
      ac: 12,
      hpCurrent: 22,
      hpMax: 22,
      speed: 'swim 40 ft.',
      cr: '1/2',
      attacks: [{ name: 'Bite', toHit: 4, damage: '1d8+2 piercing' }],
      notes: 'Pack Tactics & Water Breathing.'
    },
    {
      id: 'rum-ws-octopus',
      name: 'Octopus (Wild Shape — CR 0)',
      category: 'wildshape',
      creatureType: 'Small Beast',
      ac: 12,
      hpCurrent: 3,
      hpMax: 3,
      speed: '5 ft., swim 30 ft.',
      cr: '0',
      attacks: [{ name: 'Tentacles', toHit: 4, damage: '1 bludgeoning (grapple DC 10)' }],
      notes: 'Underwater Camouflage, Ink Cloud (1/SR), Hold Breath 30 min.'
    }
  ],

  description: {
    alignment: 'Neutral Good',
    faith: 'The Coastal Tides',
    lifestyle: 'Modest',
    gender: 'Male',
    eyes: 'Deep coastal blue (glowing when casting)',
    size: 'Large',
    height: '8 ft. (standing)',
    hair: 'Thick white fur with braided coastal runes',
    skin: 'Arctic hide',
    age: 'Adult',
    weight: '900 lb.',
    personalityTraits: 'Polite, gentle, guilt-ridden over his arena past, and fiercely protective of his friends.',
    ideals: 'Use strength to shield and calm the waters, never to bully or spill blood.',
    bonds: 'Wulken Haverstaad — the only one who fully understands my bear grunts, coastal runes, and quiet heart.',
    flaws: 'Anxious in crowds and deeply ashamed of his old arena fame as "Rumble, the Coastal Crusher".',
    appearance: 'A massive white polar bear wearing a quilted blue-wool and reinforced leather Arctic Traveler\'s Harness & Vest lined with white fur, driftwood talismans braided into his coat, and claws carefully filed blunt.',
    backstory: 'Once forced to fight in exhibition arenas as "Rumble, the Coastal Crusher", Rum swore off violence after escaping into the sea. Now he travels with Wulken Haverstaad, painting watercolors with a brush held in his teeth, filing his claws blunt every morning, and using coastal druidic magic to keep his friends safe.'
  },
  notes: {
    organizations: 'Former Exhibition Arena Circuit ("Rumble, the Coastal Crusher")',
    allies: 'Wulken Haverstaad (only person who fully understands Rum)',
    enemies: 'Former arena promoters & handlers',
    other: 'SESSION 1 CHECKLIST FOR TREVOR:\n1. Confirm AC 14 (13 Natural Thick Hide + 1 DEX, or flat 14 with quilted arctic vest).\n2. Confirm Size: Large (10x10 ft., great for blocking hallways & carrying Wulken) vs Medium (easier navigation below deck on the Osmorton).\n3. Confirm swapping Disguise Kit for Vehicles (Water) / Navigator\'s Tools.\n4. Swim Speed: 30 ft. | Passive Perception: 18 (23 relying on smell).'
  }
};

const comp = computeCharacter(rum);
console.log('VERIFIED STATS:', {
  level: comp.totalLevel,
  pb: comp.proficiencyBonus,
  ac: comp.ac.total,
  maxHp: comp.maxHp.total,
  init: comp.initiative.total,
  speed: comp.speed.total,
  abilities: Object.fromEntries(Object.entries(comp.abilities).map(([k, v]) => [k, `${v.total}(${v.modifier >= 0 ? '+' : ''}${v.modifier})`])),
  saves: Object.fromEntries(Object.entries(comp.saves).map(([k, v]) => [k, v.total])),
  passivePerception: comp.passives.perception,
  spellSaveDc: comp.spellcasting.spellSaveDc,
  spellAtk: comp.spellcasting.spellAttackBonus,
  slots: comp.spellcasting.spellSlots,
  attacks: comp.attacks.map((a) => `${a.name}: +${a.toHit} (${a.damageDice}+${a.damageBonus})`)
});

const res = await fetch('https://forgebeyond-character-builder.onrender.com/api/characters/rum-coastal-crusher', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ character: rum })
});
console.log('SAVED_TO_LIVE_SERVER:', res.status);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
const saved = await res.json();
console.log('LIVE_SHEET_URL: https://forgebeyond-character-builder.onrender.com/sheet/' + saved.character.id);
