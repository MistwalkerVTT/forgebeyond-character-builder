import {
  ABILITIES,
  SKILLS,
  type AbilityKey,
  type CharacterSheetData,
  type InventoryItem,
  type ProficiencyLevel,
  type SkillKey,
  type StatModifier
} from '../types/character';
import { getBarbarianRageDamage, hasWarlockInvocation } from './classAutomation';

export interface BreakdownItem {
  label: string;
  value: number;
}

export interface ComputedAbility {
  key: AbilityKey;
  label: string;
  short: string;
  base: number;
  total: number;
  modifier: number;
  isOverridden: boolean;
  breakdown: BreakdownItem[];
}

export interface ComputedSave {
  ability: AbilityKey;
  proficient: boolean;
  total: number;
  breakdown: BreakdownItem[];
}

export interface ComputedSkill {
  key: SkillKey;
  label: string;
  ability: AbilityKey;
  proficiency: ProficiencyLevel;
  total: number;
  passive: number;
  breakdown: BreakdownItem[];
}

export interface ComputedAttack {
  id: string;
  name: string;
  sourceItem?: InventoryItem;
  range: string;
  toHit: number;
  damageDice: string;
  damageBonus: number;
  damageType: string;
  properties: string[];
  abilityUsed: AbilityKey;
  proficient: boolean;
  isMagical: boolean;
  notes?: string;
}

export interface ComputedSpellcasting {
  hasSpellcasting: boolean;
  primaryAbility: AbilityKey | null;
  spellSaveDc: number;
  spellAttackBonus: number;
  effectiveCasterLevel: number;
  spellSlots: Record<number, number>; // level 1..9 -> max slots
  pactSlots: number;
  pactSlotLevel: number;
  perClass: {
    className: string;
    ability: AbilityKey;
    saveDc: number;
    attackBonus: number;
  }[];
}

export interface ComputedCharacter {
  totalLevel: number;
  proficiencyBonus: number;
  abilities: Record<AbilityKey, ComputedAbility>;
  saves: Record<AbilityKey, ComputedSave>;
  skills: Record<SkillKey, ComputedSkill>;
  passives: {
    perception: number;
    investigation: number;
    insight: number;
  };
  ac: {
    total: number;
    formulaLabel: string;
    breakdown: BreakdownItem[];
  };
  maxHp: {
    total: number;
    breakdown: BreakdownItem[];
  };
  initiative: {
    total: number;
    breakdown: BreakdownItem[];
  };
  speed: {
    total: number;
    breakdown: BreakdownItem[];
  };
  hitDice: { die: number; total: number; used: number; remaining: number }[];
  attacks: ComputedAttack[];
  spellcasting: ComputedSpellcasting;
  defenses: {
    resistances: string[];
    immunities: string[];
    vulnerabilities: string[];
    advantages: string[];
    senses: string[];
  };
  encumbrance: {
    carriedWeight: number;
    coinWeight: number;
    carryingCapacity: number;
    pushDragLift: number;
    status: 'normal' | 'encumbered' | 'heavily-encumbered' | 'over-capacity';
  };
  attunement: {
    used: number;
    max: number;
  };
  classSummary: string;
}

// Official 5e Multiclass Spell Slot Table (indexed by effective caster level 0..20)
const MULTICLASS_SPELL_SLOTS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0], // 0
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 1
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 3
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 5
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 7
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 8
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 9
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 10
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 11
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 12
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 13
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 14
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 15
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 16
  [4, 3, 3, 3, 2, 1, 1, 1, 1], // 17
  [4, 3, 3, 3, 3, 1, 1, 1, 1], // 18
  [4, 3, 3, 3, 3, 2, 1, 1, 1], // 19
  [4, 3, 3, 3, 3, 2, 2, 1, 1]  // 20
];

// Warlock Pact Magic Table: [slots, slotLevel]
const WARLOCK_PACT_TABLE: [number, number][] = [
  [0, 0], [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
  [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5]
];

export const POINT_BUY_COSTS: Record<number, number> = {
  8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9
};

export function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatSigned(val: number): string {
  return val >= 0 ? `+${val}` : `${val}`;
}

export function getPointBuySpent(baseAbilities: Record<AbilityKey, number>): number {
  return (Object.values(baseAbilities) as number[]).reduce((sum, score) => {
    return sum + (POINT_BUY_COSTS[score] ?? 0);
  }, 0);
}

const CLASS_SAVING_THROWS: Record<string, AbilityKey[]> = {
  barbarian: ['str', 'con'],
  bard: ['dex', 'cha'],
  cleric: ['wis', 'cha'],
  druid: ['int', 'wis'],
  fighter: ['str', 'con'],
  monk: ['str', 'dex'],
  paladin: ['wis', 'cha'],
  ranger: ['str', 'dex'],
  rogue: ['dex', 'int'],
  sorcerer: ['con', 'cha'],
  warlock: ['wis', 'cha'],
  wizard: ['int', 'wis'],
  artificer: ['con', 'int'],
  'blood hunter': ['dex', 'int']
};

function collectActiveModifiers(char: CharacterSheetData): StatModifier[] {
  const mods: StatModifier[] = [];
  for (const m of char.customModifiers || []) {
    if (m.active !== false) mods.push(m);
  }
  for (const item of char.inventory || []) {
    if (!item.equipped) continue;
    if (item.requiresAttunement && !item.attuned) continue;
    if (Array.isArray(item.modifiers)) {
      for (const m of item.modifiers) {
        if (m.active !== false) mods.push(m);
      }
    }
    // Auto-recognize Cloak/Ring of Protection if no explicit modifiers attached
    const lower = item.name.toLowerCase();
    if ((!item.modifiers || item.modifiers.length === 0) && (lower.includes('cloak of protection') || lower.includes('ring of protection'))) {
      mods.push({ id: `${item.id}-ac`, source: item.name, target: 'ac', value: 1 });
      mods.push({ id: `${item.id}-sv`, source: item.name, target: 'allSaves', value: 1 });
    }
  }
  return mods;
}

export function computeCharacter(char: CharacterSheetData): ComputedCharacter {
  const totalLevel = Math.max(
    1,
    char.classes.reduce((sum, c) => sum + Math.max(1, c.level), 0)
  );
  const proficiencyBonus = Math.ceil(totalLevel / 4) + 1;
  const activeMods = collectActiveModifiers(char);

  const hasFeat = (needle: string) => {
    const q = needle.toLowerCase();
    if ((char.backgroundOriginFeatName || '').toLowerCase().includes(q)) return true;
    if (char.feats.some((f) => f.name.toLowerCase().includes(q))) return true;
    for (const c of char.classes) {
      for (const asi of Object.values(c.asiChoices || {})) {
        if (asi.type === 'feat' && (asi.featName || '').toLowerCase().includes(q)) return true;
      }
    }
    return false;
  };

  const getClassLevel = (nameNeedle: string) =>
    char.classes
      .filter((c) => c.className.toLowerCase().includes(nameNeedle.toLowerCase()))
      .reduce((sum, c) => sum + c.level, 0);

  const hasFightingStyle = (style: string) =>
    char.classes.some((c) => (c.fightingStyle || '').toLowerCase().includes(style.toLowerCase()));

  // 1. Abilities
  const abilities = {} as Record<AbilityKey, ComputedAbility>;
  for (const ab of ABILITIES) {
    const k = ab.key;
    const base = char.baseAbilities[k] ?? 10;
    const breakdown: BreakdownItem[] = [{ label: 'Base Score', value: base }];

    const spBonus = char.speciesAbilityBonuses?.[k] || 0;
    if (spBonus) breakdown.push({ label: char.speciesName || 'Species', value: spBonus });

    const bgBonus = char.backgroundAbilityBonuses?.[k] || 0;
    if (bgBonus) breakdown.push({ label: char.backgroundName || 'Background', value: bgBonus });

    for (const c of char.classes) {
      for (const [lvl, asi] of Object.entries(c.asiChoices || {})) {
        const b = asi.abilityBonuses?.[k] || 0;
        if (b) breakdown.push({ label: `${c.className} Lvl ${lvl} (${asi.type === 'feat' ? asi.featName || 'Feat' : 'ASI'})`, value: b });
      }
    }

    const manualB = char.abilityBonusesManual?.[k] || 0;
    if (manualB) breakdown.push({ label: 'Manual Bonus', value: manualB });

    for (const m of activeMods) {
      if (m.target === `ability:${k}`) {
        breakdown.push({ label: m.source, value: m.value });
      }
    }

    let computedTotal = breakdown.reduce((s, b) => s + b.value, 0);

    // Check item "Set score" modifiers (e.g., Gauntlets of Ogre Power -> 19)
    for (const m of activeMods) {
      if (m.target === `abilitySet:${k}` && m.value > computedTotal) {
        computedTotal = m.value;
        breakdown.push({ label: `${m.source} (Set to ${m.value})`, value: 0 });
      }
    }

    const overrideVal = char.abilityOverrides?.[k];
    const isOverridden = typeof overrideVal === 'number' && !Number.isNaN(overrideVal);
    const total = isOverridden ? overrideVal! : computedTotal;

    abilities[k] = {
      key: k,
      label: ab.label,
      short: ab.short,
      base,
      total,
      modifier: getAbilityModifier(total),
      isOverridden,
      breakdown
    };
  }

  // 2. Saving Throws
  const startingClass = char.classes.find((c) => c.isStartingClass) || char.classes[0];
  const baseSaveProfs = new Set<AbilityKey>(
    startingClass ? CLASS_SAVING_THROWS[startingClass.className.toLowerCase()] || [] : []
  );
  const paladinLevel = getClassLevel('paladin');
  const auraOfProtection = paladinLevel >= 6 ? Math.max(1, abilities.cha.modifier) : 0;

  const saves = {} as Record<AbilityKey, ComputedSave>;
  for (const ab of ABILITIES) {
    const k = ab.key;
    const override = char.saveOverrides?.[k];
    const proficient = override?.proficient !== undefined ? override.proficient : baseSaveProfs.has(k);
    const breakdown: BreakdownItem[] = [{ label: `${ab.short} Modifier`, value: abilities[k].modifier }];
    if (proficient) breakdown.push({ label: 'Proficiency Bonus', value: proficiencyBonus });
    if (auraOfProtection > 0) breakdown.push({ label: 'Aura of Protection', value: auraOfProtection });
    if (override?.bonus) breakdown.push({ label: 'Custom Bonus', value: override.bonus });
    for (const m of activeMods) {
      if (m.target === 'allSaves' || m.target === `save:${k}`) {
        breakdown.push({ label: m.source, value: m.value });
      }
    }
    saves[k] = {
      ability: k,
      proficient,
      total: breakdown.reduce((s, b) => s + b.value, 0),
      breakdown
    };
  }

  // 3. Skills
  const bardLevel = getClassLevel('bard');
  const hasJackOfAllTrades = bardLevel >= 2;
  const classSkillSet = new Set<SkillKey>();
  const classExpertiseSet = new Set<SkillKey>();
  for (const s of char.backgroundSkills || []) classSkillSet.add(s);
  for (const c of char.classes) {
    for (const s of c.chosenSkills || []) classSkillSet.add(s);
    for (const s of c.chosenExpertise || []) {
      classSkillSet.add(s);
      classExpertiseSet.add(s);
    }
  }

  const skills = {} as Record<SkillKey, ComputedSkill>;
  for (const sk of SKILLS) {
    const override = char.skillOverrides?.[sk.key];
    let prof: ProficiencyLevel = 'none';
    if (classExpertiseSet.has(sk.key)) prof = 'expertise';
    else if (classSkillSet.has(sk.key)) prof = 'proficient';
    else if (hasJackOfAllTrades) prof = 'half';

    if (override?.proficiency) prof = override.proficiency;

    const breakdown: BreakdownItem[] = [{ label: `${sk.ability.toUpperCase()} Modifier`, value: abilities[sk.ability].modifier }];
    if (prof === 'proficient') breakdown.push({ label: 'Proficiency', value: proficiencyBonus });
    else if (prof === 'expertise') breakdown.push({ label: 'Expertise (2× PB)', value: proficiencyBonus * 2 });
    else if (prof === 'half') breakdown.push({ label: hasJackOfAllTrades ? 'Jack of All Trades' : 'Half Proficiency', value: Math.floor(proficiencyBonus / 2) });

    if (override?.bonus) breakdown.push({ label: 'Custom Bonus', value: override.bonus });
    // 2024 Cleric Divine Order (Thaumaturge: +WIS to Arcana & Religion) & Druid Primal Order (Magician: +WIS to Arcana & Nature)
    const hasThaumaturge = char.classes.some(
      (c) =>
        c.className.toLowerCase().includes('cleric') &&
        typeof c.featureChoices?.['divine-order'] === 'string' &&
        c.featureChoices['divine-order'].toLowerCase().includes('thaumaturge')
    );
    const hasMagician = char.classes.some(
      (c) =>
        c.className.toLowerCase().includes('druid') &&
        typeof c.featureChoices?.['primal-order'] === 'string' &&
        c.featureChoices['primal-order'].toLowerCase().includes('magician')
    );
    if (hasThaumaturge && (sk.key === 'arcana' || sk.key === 'religion')) {
      breakdown.push({ label: 'Divine Order: Thaumaturge', value: Math.max(1, abilities.wis.modifier) });
    }
    if (hasMagician && (sk.key === 'arcana' || sk.key === 'nature')) {
      breakdown.push({ label: 'Primal Order: Magician', value: Math.max(1, abilities.wis.modifier) });
    }
    for (const m of activeMods) {
      if (m.target === `skill:${sk.key}`) breakdown.push({ label: m.source, value: m.value });
    }

    const total = breakdown.reduce((s, b) => s + b.value, 0);
    let passiveBonus = 0;
    if ((sk.key === 'perception' || sk.key === 'investigation') && hasFeat('observant')) {
      passiveBonus += 5;
    }
    if (sk.key === 'perception') {
      for (const m of activeMods) {
        if (m.target === 'passivePerception') passiveBonus += m.value;
      }
    }

    skills[sk.key] = {
      key: sk.key,
      label: sk.label,
      ability: sk.ability,
      proficiency: prof,
      total,
      passive: 10 + total + passiveBonus,
      breakdown
    };
  }

  // 4. Armor Class
  const equippedArmor = char.inventory.find((i) => i.equipped && i.category === 'armor');
  const equippedShield = char.inventory.find((i) => i.equipped && (i.category === 'shield' || i.armorType === 'shield'));
  const acBreakdown: BreakdownItem[] = [];
  let acFormulaLabel = 'Unarmored';

  if (equippedArmor && typeof equippedArmor.baseAc === 'number') {
    acFormulaLabel = equippedArmor.name;
    acBreakdown.push({ label: equippedArmor.name, value: equippedArmor.baseAc });
    const maxDex = equippedArmor.maxDexBonus;
    if (maxDex === null || maxDex === undefined) {
      acBreakdown.push({ label: 'DEX Modifier', value: abilities.dex.modifier });
    } else if (maxDex > 0) {
      acBreakdown.push({ label: `DEX Modifier (max ${maxDex})`, value: Math.min(abilities.dex.modifier, maxDex) });
    }
    if (hasFightingStyle('defense')) {
      acBreakdown.push({ label: 'Fighting Style: Defense', value: 1 });
    }
  } else {
    // Evaluate best Unarmored formula (Standard, Barbarian, Monk, Draconic)
    const barbLvl = getClassLevel('barbarian');
    const monkLvl = getClassLevel('monk');
    const isDraconic = char.classes.some((c) => (c.subclassName || '').toLowerCase().includes('draconic'));

    const candidates: { label: string; items: BreakdownItem[]; total: number }[] = [
      {
        label: 'Unarmored (10 + DEX)',
        items: [{ label: 'Base', value: 10 }, { label: 'DEX Modifier', value: abilities.dex.modifier }],
        total: 10 + abilities.dex.modifier
      }
    ];
    if (barbLvl > 0) {
      candidates.push({
        label: 'Barbarian Unarmored Defense',
        items: [
          { label: 'Base', value: 10 },
          { label: 'DEX Modifier', value: abilities.dex.modifier },
          { label: 'CON Modifier', value: abilities.con.modifier }
        ],
        total: 10 + abilities.dex.modifier + abilities.con.modifier
      });
    }
    if (monkLvl > 0 && !equippedShield) {
      candidates.push({
        label: 'Monk Unarmored Defense',
        items: [
          { label: 'Base', value: 10 },
          { label: 'DEX Modifier', value: abilities.dex.modifier },
          { label: 'WIS Modifier', value: abilities.wis.modifier }
        ],
        total: 10 + abilities.dex.modifier + abilities.wis.modifier
      });
    }
    const draconicCls = char.classes.find((c) => (c.subclassName || '').toLowerCase().includes('draconic'));
    if (draconicCls) {
      if (draconicCls.edition === '2024') {
        candidates.push({
          label: 'Draconic Resilience (2024)',
          items: [
            { label: 'Base', value: 10 },
            { label: 'DEX Modifier', value: abilities.dex.modifier },
            { label: 'CHA Modifier', value: abilities.cha.modifier }
          ],
          total: 10 + abilities.dex.modifier + abilities.cha.modifier
        });
      } else {
        candidates.push({
          label: 'Draconic Resilience',
          items: [
            { label: 'Draconic Scales', value: 13 },
            { label: 'DEX Modifier', value: abilities.dex.modifier }
          ],
          total: 13 + abilities.dex.modifier
        });
      }
    }
    const isDanceBard = char.classes.some((c) => (c.subclassName || '').toLowerCase().includes('dance'));
    if (isDanceBard && !equippedShield) {
      candidates.push({
        label: 'College of Dance (Dazzling Footwork)',
        items: [
          { label: 'Base', value: 10 },
          { label: 'DEX Modifier', value: abilities.dex.modifier },
          { label: 'CHA Modifier', value: abilities.cha.modifier }
        ],
        total: 10 + abilities.dex.modifier + abilities.cha.modifier
      });
    }
    if (getClassLevel('warlock') > 0 && hasWarlockInvocation(char, 'armor of shadows')) {
      candidates.push({
        label: 'Armor of Shadows (Mage Armor)',
        items: [
          { label: 'Armor of Shadows', value: 13 },
          { label: 'DEX Modifier', value: abilities.dex.modifier }
        ],
        total: 13 + abilities.dex.modifier
      });
    }
    candidates.sort((a, b) => b.total - a.total);
    acFormulaLabel = candidates[0].label;
    acBreakdown.push(...candidates[0].items);
  }

  if (equippedShield) {
    const shieldVal = equippedShield.baseAc || 2;
    acBreakdown.push({ label: equippedShield.name, value: shieldVal });
  }
  for (const m of activeMods) {
    if (m.target === 'ac') acBreakdown.push({ label: m.source, value: m.value });
  }
  const computedAc = acBreakdown.reduce((s, b) => s + b.value, 0);
  const finalAc = typeof char.acOverride === 'number' ? char.acOverride : computedAc;
  if (typeof char.acOverride === 'number') {
    acFormulaLabel = 'Manual Override';
  }

  // 5. Max Hit Points
  const hpBreakdown: BreakdownItem[] = [];
  let runningHp = 0;
  char.classes.forEach((cls, idx) => {
    const avgPerLevel = Math.floor(cls.hitDie / 2) + 1;
    let classHp = 0;
    for (let lvl = 1; lvl <= cls.level; lvl++) {
      if (idx === 0 && lvl === 1) {
        classHp += cls.hitDie;
      } else if (char.preferences.hpType === 'manual' && typeof cls.hpPerLevel?.[lvl] === 'number') {
        classHp += cls.hpPerLevel[lvl];
      } else {
        classHp += avgPerLevel;
      }
    }
    runningHp += classHp;
    hpBreakdown.push({ label: `${cls.className} (Lvl ${cls.level}, d${cls.hitDie})`, value: classHp });
  });
  const conHp = abilities.con.modifier * totalLevel;
  runningHp += conHp;
  hpBreakdown.push({ label: `CON Modifier (${formatSigned(abilities.con.modifier)} × ${totalLevel})`, value: conHp });

  if (hasFeat('tough')) {
    runningHp += totalLevel * 2;
    hpBreakdown.push({ label: 'Tough Feat (+2/lvl)', value: totalLevel * 2 });
  }
  if ((char.speciesName || '').toLowerCase().includes('dwarf') && char.speciesTraits.some((t) => t.name.toLowerCase().includes('toughness'))) {
    runningHp += totalLevel;
    hpBreakdown.push({ label: 'Dwarven Toughness (+1/lvl)', value: totalLevel });
  }
  if (char.classes.some((c) => (c.subclassName || '').toLowerCase().includes('draconic'))) {
    const sorcLvl = getClassLevel('sorcerer');
    if (sorcLvl > 0) {
      runningHp += sorcLvl;
      hpBreakdown.push({ label: 'Draconic Resilience (+1/lvl)', value: sorcLvl });
    }
  }
  for (const m of activeMods) {
    if (m.target === 'maxHp') {
      runningHp += m.value;
      hpBreakdown.push({ label: m.source, value: m.value });
    } else if (m.target === 'maxHpPerLevel') {
      runningHp += m.value * totalLevel;
      hpBreakdown.push({ label: `${m.source} (${formatSigned(m.value)}/lvl)`, value: m.value * totalLevel });
    }
  }
  const finalMaxHp = typeof char.hpMaxOverride === 'number' ? char.hpMaxOverride : Math.max(1, runningHp);

  // 6. Initiative
  const initBreakdown: BreakdownItem[] = [{ label: 'DEX Modifier', value: abilities.dex.modifier }];
  if (hasJackOfAllTrades) {
    initBreakdown.push({ label: 'Jack of All Trades', value: Math.floor(proficiencyBonus / 2) });
  }
  if (hasFeat('alert')) {
    const alertVal = char.preferences.edition === '2014' ? 5 : proficiencyBonus;
    initBreakdown.push({ label: 'Alert Feat', value: alertVal });
  }
  for (const m of activeMods) {
    if (m.target === 'initiative') initBreakdown.push({ label: m.source, value: m.value });
  }
  const finalInit =
    typeof char.initiativeOverride === 'number'
      ? char.initiativeOverride
      : initBreakdown.reduce((s, b) => s + b.value, 0);

  // 7. Speed (includes Variant Encumbrance penalty when enabled)
  const ignoredContainerIds = new Set(
    (char.containers || []).filter((c) => c.ignoresWeight).map((c) => c.id)
  );
  const itemWeight = (char.inventory || []).reduce((sum, item) => {
    if (ignoredContainerIds.has(item.containerId)) return sum;
    return sum + (item.weight || 0) * Math.max(0, item.quantity || 0);
  }, 0);
  const totalCoins =
    (char.currency?.cp || 0) +
    (char.currency?.sp || 0) +
    (char.currency?.ep || 0) +
    (char.currency?.gp || 0) +
    (char.currency?.pp || 0);
  const coinWeight = char.preferences.ignoreCoinWeight ? 0 : +(totalCoins / 50).toFixed(2);
  const carriedWeight = +(itemWeight + coinWeight).toFixed(2);
  const carryingCapacity = abilities.str.total * 15;
  const pushDragLift = abilities.str.total * 30;

  let encStatus: ComputedCharacter['encumbrance']['status'] = 'normal';
  if (char.preferences.encumbranceType !== 'none') {
    if (carriedWeight > carryingCapacity) encStatus = 'over-capacity';
    else if (char.preferences.encumbranceType === 'variant' && carriedWeight > abilities.str.total * 10) encStatus = 'heavily-encumbered';
    else if (char.preferences.encumbranceType === 'variant' && carriedWeight > abilities.str.total * 5) encStatus = 'encumbered';
  }

  const speedBreakdown: BreakdownItem[] = [{ label: char.speciesName || 'Species Base', value: char.speciesSpeed || 30 }];
  const monkLevel = getClassLevel('monk');
  if (monkLevel >= 2 && !equippedArmor && !equippedShield) {
    const monkSpeed = monkLevel >= 18 ? 30 : monkLevel >= 14 ? 25 : monkLevel >= 10 ? 20 : monkLevel >= 6 ? 15 : 10;
    speedBreakdown.push({ label: 'Unarmored Movement', value: monkSpeed });
  }
  const barbLevel = getClassLevel('barbarian');
  if (barbLevel >= 5 && equippedArmor?.armorType !== 'heavy') {
    speedBreakdown.push({ label: 'Fast Movement', value: 10 });
  }
  for (const m of activeMods) {
    if (m.target === 'speed') speedBreakdown.push({ label: m.source, value: m.value });
  }
  if (encStatus === 'encumbered') {
    speedBreakdown.push({ label: 'Encumbered (Variant)', value: -10 });
  } else if (encStatus === 'heavily-encumbered') {
    speedBreakdown.push({ label: 'Heavily Encumbered (Variant)', value: -20 });
  }
  const rawSpeed = Math.max(0, speedBreakdown.reduce((s, b) => s + b.value, 0));
  const finalSpeed =
    typeof char.speedOverride === 'number'
      ? char.speedOverride
      : encStatus === 'over-capacity'
        ? Math.min(5, rawSpeed)
        : rawSpeed;

  // 8. Hit Dice
  const hdMap = new Map<number, number>();
  for (const c of char.classes) {
    hdMap.set(c.hitDie, (hdMap.get(c.hitDie) || 0) + c.level);
  }
  const hitDice = Array.from(hdMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([die, total]) => {
      const used = Math.min(total, char.hitDiceUsed?.[die] || 0);
      return { die, total, used, remaining: total - used };
    });

  // 9. Attacks (Equipped Weapons + Unarmed Strike + Custom Attack Actions)
  const attacks: ComputedAttack[] = [];
  const equippedWeapons = char.inventory.filter((i) => i.equipped && i.category === 'weapon');
  const hasArchery = hasFightingStyle('archery');
  const hasDueling = hasFightingStyle('dueling') && equippedWeapons.length === 1;

  const isRaging = (char.customModifiers || []).some(
    (m) => (m.id === 'rage-b' || m.id.startsWith('buff-rage') || m.source.toLowerCase() === 'rage') && m.active !== false
  );
  const rageDamageBonus = isRaging && barbLevel > 0 ? getBarbarianRageDamage(barbLevel) : 0;

  for (const w of equippedWeapons) {
    const props = w.properties || [];
    const lowerProps = props.map((p) => p.toLowerCase());
    const isRanged = lowerProps.some((p) => p.includes('ranged') || p.includes('ammunition'));
    const isFinesse = lowerProps.some((p) => p.includes('finesse'));
    const isMonkWeapon = monkLevel > 0 && !lowerProps.some((p) => p.includes('heavy') || p.includes('two-handed'));

    let abilityUsed: AbilityKey = 'str';
    if (w.abilityOverride && w.abilityOverride !== 'auto') {
      abilityUsed = w.abilityOverride;
    } else if (isRanged) {
      abilityUsed = 'dex';
    } else if (isFinesse || isMonkWeapon) {
      abilityUsed = abilities.dex.modifier >= abilities.str.modifier ? 'dex' : 'str';
    }

    const proficient = w.proficient !== false;
    const toHit =
      abilities[abilityUsed].modifier +
      (proficient ? proficiencyBonus : 0) +
      (w.attackBonus || 0) +
      (isRanged && hasArchery ? 2 : 0);

    const applyRage = !isRanged && abilityUsed === 'str' && rageDamageBonus > 0;
    const damageBonus =
      abilities[abilityUsed].modifier +
      (w.damageBonus || 0) +
      (!isRanged && hasDueling && !lowerProps.some((p) => p.includes('two-handed')) ? 2 : 0) +
      (applyRage ? rageDamageBonus : 0);

    attacks.push({
      id: w.id,
      name: w.name,
      sourceItem: w,
      range: w.weaponRange || (isRanged ? '80/320 ft.' : '5 ft.'),
      toHit,
      damageDice: w.damageDice || '1d4',
      damageBonus,
      damageType: w.damageType || 'Bludgeoning',
      properties: props,
      abilityUsed,
      proficient,
      isMagical: Boolean(w.isMagical),
      notes: applyRage ? `Rage +${rageDamageBonus}` : undefined
    });
  }

  // Always include Unarmed Strike (scales with Monk Martial Arts & Barbarian Rage!)
  const unarmedAbility: AbilityKey = monkLevel > 0 && abilities.dex.modifier > abilities.str.modifier ? 'dex' : 'str';
  const monkDie = monkLevel >= 17 ? '1d12' : monkLevel >= 11 ? '1d10' : monkLevel >= 5 ? '1d8' : monkLevel >= 1 ? '1d6' : '1';
  const unarmedRage = unarmedAbility === 'str' && rageDamageBonus > 0 ? rageDamageBonus : 0;
  attacks.push({
    id: 'builtin-unarmed',
    name: 'Unarmed Strike',
    range: '5 ft.',
    toHit: abilities[unarmedAbility].modifier + proficiencyBonus,
    damageDice: monkDie,
    damageBonus: abilities[unarmedAbility].modifier + unarmedRage,
    damageType: 'Bludgeoning',
    properties: monkLevel > 0 ? ['Martial Arts'] : ['Melee'],
    abilityUsed: unarmedAbility,
    proficient: true,
    isMagical: monkLevel >= 6,
    notes: unarmedRage > 0 ? `Rage +${unarmedRage}` : undefined
  });

  // 10. Spellcasting & Multiclass Slot Table
  let effectiveCasterLevel = 0;
  let warlockLevel = 0;
  const perClassCasting: ComputedSpellcasting['perClass'] = [];
  const spellDcExtra = activeMods.filter((m) => m.target === 'spellSaveDc').reduce((s, m) => s + m.value, 0);
  const spellAtkExtra = activeMods.filter((m) => m.target === 'spellAttack').reduce((s, m) => s + m.value, 0);

  for (const c of char.classes) {
    const prog = c.casterProgression || 'none';
    if (prog === 'full') effectiveCasterLevel += c.level;
    else if (prog === 'half') effectiveCasterLevel += Math.floor(c.level / 2) + (c.edition === '2024' && c.level === 1 ? 1 : 0);
    else if (prog === 'third') effectiveCasterLevel += Math.floor(c.level / 3);
    else if (prog === 'pact') warlockLevel += c.level;

    if (c.spellcastingAbility) {
      const mod = abilities[c.spellcastingAbility].modifier;
      perClassCasting.push({
        className: c.className,
        ability: c.spellcastingAbility,
        saveDc: 8 + proficiencyBonus + mod + spellDcExtra,
        attackBonus: proficiencyBonus + mod + spellAtkExtra
      });
    }
  }

  const clampedCasterLvl = Math.min(20, Math.max(0, effectiveCasterLevel));
  const slotRow = MULTICLASS_SPELL_SLOTS[clampedCasterLvl] || MULTICLASS_SPELL_SLOTS[0];
  const spellSlots: Record<number, number> = {};
  for (let i = 0; i < 9; i++) {
    if (slotRow[i] > 0) spellSlots[i + 1] = slotRow[i];
  }
  const [pactSlots, pactSlotLevel] = WARLOCK_PACT_TABLE[Math.min(20, warlockLevel)] || [0, 0];

  const primaryCaster = perClassCasting[0] || null;
  const spellcasting: ComputedSpellcasting = {
    hasSpellcasting: perClassCasting.length > 0 || char.spells.length > 0,
    primaryAbility: primaryCaster?.ability || null,
    spellSaveDc: primaryCaster?.saveDc ?? 8 + proficiencyBonus,
    spellAttackBonus: primaryCaster?.attackBonus ?? proficiencyBonus,
    effectiveCasterLevel: clampedCasterLvl,
    spellSlots,
    pactSlots,
    pactSlotLevel,
    perClass: perClassCasting
  };

  // 11. Attunement (Encumbrance computed above for Variant Encumbrance speed penalties)
  const attunementUsed = (char.inventory || []).filter((i) => i.requiresAttunement && i.attuned).length;

  // 12. Derived Defenses, Advantages & Senses from Unified Modifier Engine
  const resSet = new Set<string>(char.resistances || []);
  const immSet = new Set<string>(char.immunities || []);
  const vulSet = new Set<string>(char.vulnerabilities || []);
  const advSet = new Set<string>();
  const senseSet = new Set<string>();
  if (char.speciesDarkvision > 0) senseSet.add(`Darkvision ${char.speciesDarkvision} ft.`);
  if (warlockLevel > 0 && hasWarlockInvocation(char, 'devil')) {
    senseSet.add("Devil's Sight 120 ft.");
  }
  // 2014 Circle of the Land (Level 10): Nature's Ward -> Immunity to Poison & Disease
  const hasNaturesWard = char.classes.some(
    (c) =>
      c.className.toLowerCase().includes('druid') &&
      (c.subclassName || '').toLowerCase().includes('land') &&
      c.level >= 10
  );
  if (hasNaturesWard) {
    immSet.add('Poison');
    immSet.add('Disease');
  }
  for (const m of activeMods) {
    if (m.target === 'resistance' && m.label) resSet.add(m.label);
    else if (m.target === 'immunity' && m.label) immSet.add(m.label);
    else if (m.target === 'vulnerability' && m.label) vulSet.add(m.label);
    else if (m.target === 'advantage' && m.label) advSet.add(`${m.label} (${m.source})`);
    else if (m.target === 'sense' && m.label) senseSet.add(m.label);
  }
  // Annotate weapon attacks with any item-granted extra elemental damage (e.g. Flame Tongue +2d6 Fire)
  for (const atk of attacks) {
    const itemMods = atk.sourceItem?.modifiers || [];
    const extraDmgs = itemMods.filter((m) => m.active !== false && m.target === 'extraDamage' && m.dice);
    if (extraDmgs.length > 0) {
      const extraTag = extraDmgs.map((e) => `+${e.dice} ${e.damageType || ''}`.trim()).join(', ');
      atk.notes = atk.notes ? `${atk.notes} • ${extraTag}` : extraTag;
    }
  }

  const classSummary =
    char.classes.length > 0
      ? char.classes
          .map((c) => `${c.className}${c.subclassName ? ` (${c.subclassName})` : ''} ${c.level}`)
          .join(' / ')
      : 'No Class Selected';

  return {
    totalLevel,
    proficiencyBonus,
    abilities,
    saves,
    skills,
    passives: {
      perception: skills.perception.passive,
      investigation: skills.investigation.passive,
      insight: skills.insight.passive
    },
    ac: {
      total: finalAc,
      formulaLabel: acFormulaLabel,
      breakdown: acBreakdown
    },
    maxHp: {
      total: finalMaxHp,
      breakdown: hpBreakdown
    },
    initiative: {
      total: finalInit,
      breakdown: initBreakdown
    },
    speed: {
      total: finalSpeed,
      breakdown: speedBreakdown
    },
    hitDice,
    attacks,
    spellcasting,
    defenses: {
      resistances: Array.from(resSet),
      immunities: Array.from(immSet),
      vulnerabilities: Array.from(vulSet),
      advantages: Array.from(advSet),
      senses: Array.from(senseSet)
    },
    encumbrance: {
      carriedWeight,
      coinWeight,
      carryingCapacity,
      pushDragLift,
      status: encStatus
    },
    attunement: {
      used: attunementUsed,
      max: 3
    },
    classSummary
  };
}
