import assert from 'node:assert/strict';
import { createBlankCharacter, exportToMistWalkerJson } from '../src/engine/characterFactory';
import { computeCharacter, getPointBuySpent } from '../src/engine/characterCalculator';
import { evaluateDiceRoll } from '../src/engine/diceEngine';
import {
  assignStandardArrayScore,
  checkCanAddClass,
  getAllowedAsiBonusValues,
  getAllowedBackgroundBonusValues,
  getAllowedPointBuyScores,
  getMaxAttunementSlots,
  getMaxLevelForClass
} from '../src/engine/rulesValidator';
import { computeUpcastEffect, getClassSpellLimits, isHealingSpell } from '../src/engine/spellScaling';
import { getAutoResourcesForCharacter } from '../src/engine/classFeatureRules';
import { getUnlockedSubclassSpells } from '../src/engine/subclassSpells';
import { getBuilderChoicesForClass } from '../src/engine/builderChoices';
import { applyWildShapeDamage, doubleDiceForCrit, getConcentrationSaveDc, getConditionRollFlags } from '../src/engine/combatAutomation';
import { applyCurrencyTransaction, getWeaponMasteryForName, toggleCombatBuff } from '../src/engine/combatBuffs';
import { getClassAutomationSummary, getPaladinSmiteDice } from '../src/engine/classAutomation';

// 1. Default Fighter Lvl 1 check
const f = createBlankCharacter('u1', 'Tester');
const fc = computeCharacter(f);
assert.equal(fc.totalLevel, 1);
assert.equal(fc.proficiencyBonus, 2);
assert.equal(fc.abilities.str.total, 17); // 15 base + 2 bg
assert.equal(fc.abilities.str.modifier, 3);
assert.equal(fc.abilities.con.total, 15); // 14 base + 1 bg
assert.equal(fc.ac.total, 19); // Chain Mail 16 + Defense +1 + Shield +2
assert.equal(fc.maxHp.total, 12); // d10 max (10) + CON (+2)
assert.equal(fc.attacks[0].name, 'Longsword');
assert.equal(fc.attacks[0].toHit, 5); // +3 STR +2 PB
assert.equal(fc.attacks[0].damageBonus, 3);

// 2. Multiclass Paladin 6 / Sorcerer 4 / Warlock 2 + Cloak of Protection + Tough
const mc = createBlankCharacter('u1', 'Tester');
mc.baseAbilities = { str: 16, dex: 10, con: 14, int: 8, wis: 10, cha: 18 };
mc.backgroundAbilityBonuses = {};
mc.classes = [
  { id: 'c1', classId: 'pal', className: 'Paladin', edition: '2024', level: 6, hitDie: 10, isStartingClass: true, spellcastingAbility: 'cha', casterProgression: 'half', chosenSkills: ['athletics'], chosenExpertise: [], hpPerLevel: {}, asiChoices: {} },
  { id: 'c2', classId: 'sor', className: 'Sorcerer', edition: '2024', level: 4, hitDie: 6, isStartingClass: false, subclassName: 'Draconic Sorcery', spellcastingAbility: 'cha', casterProgression: 'full', chosenSkills: [], chosenExpertise: [], hpPerLevel: {}, asiChoices: { 4: { type: 'feat', featName: 'Tough' } } },
  { id: 'c3', classId: 'war', className: 'Warlock', edition: '2024', level: 2, hitDie: 8, isStartingClass: false, spellcastingAbility: 'cha', casterProgression: 'pact', chosenSkills: [], chosenExpertise: [], hpPerLevel: {}, asiChoices: {} }
];
mc.inventory = [
  { id: 'cloak', name: 'Cloak of Protection', category: 'wondrous', quantity: 1, weight: 1, equipped: true, requiresAttunement: true, attuned: true, containerId: 'equipment' }
];
const mcc = computeCharacter(mc);
assert.equal(mcc.totalLevel, 12);
assert.equal(mcc.proficiencyBonus, 4);
assert.equal(mcc.spellcasting.effectiveCasterLevel, 7);
assert.equal(mcc.spellcasting.spellSlots[4], 1);
assert.equal(mcc.spellcasting.pactSlots, 2);
assert.equal(mcc.spellcasting.pactSlotLevel, 1);
assert.equal(mcc.saves.cha.total, 13); // +4 mod +4 PB +4 Aura +1 Cloak
assert.equal(mcc.ac.total, 15); // 2024 Draconic 10 + 0 DEX + 4 CHA + 1 Cloak
assert.equal(mcc.attunement.used, 1);

// 3. Monk Unarmored Defense + Bard Jack of All Trades + Rogue Expertise
const mb = createBlankCharacter('u1', 'Tester');
mb.baseAbilities = { str: 10, dex: 16, con: 12, int: 10, wis: 16, cha: 14 };
mb.backgroundAbilityBonuses = {};
mb.classes = [
  { id: 'm1', classId: 'monk', className: 'Monk', edition: '2024', level: 5, hitDie: 8, isStartingClass: true, spellcastingAbility: null, casterProgression: 'none', chosenSkills: ['acrobatics'], chosenExpertise: [], hpPerLevel: {}, asiChoices: {} },
  { id: 'b1', classId: 'bard', className: 'Bard', edition: '2024', level: 2, hitDie: 8, isStartingClass: false, spellcastingAbility: 'cha', casterProgression: 'full', chosenSkills: [], chosenExpertise: ['stealth'], hpPerLevel: {}, asiChoices: {} }
];
mb.inventory = [];
const mbc = computeCharacter(mb);
assert.equal(mbc.ac.total, 16); // 10 + 3 DEX + 3 WIS
assert.equal(mbc.speed.total, 40); // 30 + 10 Monk Unarmored Movement
assert.equal(mbc.skills.stealth.total, 9); // +3 DEX + 6 (2x PB=3)
assert.equal(mbc.skills.arcana.total, 1); // +0 INT + 1 (Jack of All Trades floor(3/2))
assert.equal(mbc.initiative.total, 4); // +3 DEX + 1 (Jack of All Trades)

// 4. Point Buy + Dice Engine + MistWalker export
assert.equal(getPointBuySpent({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }), 27);
const critRoll = evaluateDiceRoll({ label: 'Longsword Crit', formula: '1d8+3', rollType: 'damage', isCrit: true });
assert.equal(critRoll.dice.length, 2);
const advRoll = evaluateDiceRoll({ label: 'Adv Check', formula: '1d20+5', mode: 'advantage' });
assert.equal(advRoll.dice.length, 2);
assert.equal(advRoll.dice.filter((d) => d.dropped).length, 1);
const mw = exportToMistWalkerJson(mc);
assert.equal(mw.level, 12);
assert.equal(mw.ac, 14);

// 5. PHB Character Creation Guardrails
// Background +2/+1 or +1/+1/+1 cap (cannot set +2 on all 6!)
assert.deepEqual(getAllowedBackgroundBonusValues({ str: 2 }, 'dex', 12, ['str', 'dex', 'con']), [0, 1]);
assert.deepEqual(getAllowedBackgroundBonusValues({ str: 2, dex: 1 }, 'con', 12, ['str', 'dex', 'con']), [0]);
assert.deepEqual(getAllowedBackgroundBonusValues({}, 'int', 12, ['str', 'dex', 'con']), [0]); // Not in Soldier options
assert.deepEqual(getAllowedBackgroundBonusValues({}, 'str', 19, ['str', 'dex', 'con']), [0, 1]); // Cap at 20

// Standard Array uniqueness (auto-swap)
const swapped = assignStandardArrayScore({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, 'dex', 15);
assert.equal(swapped.dex, 15);
assert.equal(swapped.str, 14);

// Point Buy budget cap (27 points)
const pbAllowed = getAllowedPointBuyScores({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }, 'int');
assert.deepEqual(pbAllowed, [8]); // 0 pts remaining

// ASI +2 cap & 20 max score
assert.deepEqual(getAllowedAsiBonusValues({ str: 1 }, 'dex', 14), [0, 1]);
assert.deepEqual(getAllowedAsiBonusValues({ str: 2 }, 'dex', 14), [0]);
assert.deepEqual(getAllowedAsiBonusValues({}, 'str', 19), [0, 1]);

// Multiclass prereqs & Level 20 cap
const lowWiz = createBlankCharacter('u1', 'Tester');
lowWiz.baseAbilities = { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 };
assert.equal(checkCanAddClass(lowWiz, 'Wizard').allowed, false); // INT 8 < 13
assert.equal(checkCanAddClass(lowWiz, 'Fighter').allowed, false); // duplicate
assert.equal(checkCanAddClass(lowWiz, 'Rogue').allowed, true); // STR 17 >= 13 (Fighter) & DEX 13 >= 13 (Rogue)
assert.equal(getMaxLevelForClass(mc, 'c1'), 14); // 20 - (4+2)
assert.equal(getMaxAttunementSlots(lowWiz), 3);

// 6. Spell Upcasting Engine
const cure = computeUpcastEffect(
  { id: 'cw', name: 'Cure Wounds', level: 1, school: 'Evocation', castingTime: '1 Action', range: 'Touch', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, description: '', damageDice: '1d8+5', damageType: 'Healing', prepared: true },
  4
);
assert.equal(cure.hasScaling, true);
assert.equal(cure.scaledDice, '4d8+5');

const hw = computeUpcastEffect(
  { id: 'hw', name: 'Healing Word', level: 1, school: 'Evocation', castingTime: '1 Bonus Action', range: '60 ft.', components: 'V', duration: 'Instantaneous', concentration: false, ritual: false, description: '', damageDice: '1d4+5', damageType: 'Healing', prepared: true },
  3
);
assert.equal(hw.scaledDice, '3d4+5');

const hp = computeUpcastEffect(
  { id: 'hp', name: 'Hold Person', level: 2, school: 'Enchantment', castingTime: '1 Action', range: '60 ft.', components: 'V, S, M', duration: '1 min', concentration: true, ritual: false, description: '', prepared: true },
  4
);
assert.equal(hp.bonusSummary, 'Targets 3 humanoids');

// 7. PHB Class Spell Preparation Limits (Druid 8 w/ WIS 20 -> 13 prepared, 3 cantrips, max lvl 4)
const druid8 = createBlankCharacter('u1', 'Tester');
druid8.baseAbilities = { str: 10, dex: 12, con: 14, int: 10, wis: 20, cha: 8 };
druid8.backgroundAbilityBonuses = {};
druid8.classes = [
  { id: 'd8', classId: 'srd-2024-druid', className: 'Druid', edition: '2014', level: 8, hitDie: 8, isStartingClass: true, spellcastingAbility: 'wis', casterProgression: 'full', chosenSkills: [], chosenExpertise: [], hpPerLevel: {}, asiChoices: {} }
];
const druidLimits = getClassSpellLimits(druid8, computeCharacter(druid8));
assert.equal(druidLimits.maxPrepared, 13);
assert.equal(druidLimits.maxCantrips, 3);
assert.equal(druidLimits.maxSpellLevel, 4);

// 8. Phase 1: Unified Modifier Engine (Resistances + Extra Weapon Damage)
const modTest = createBlankCharacter('u1', 'Tester');
modTest.inventory.push({
  id: 'ft-1',
  name: 'Flame Tongue Longsword',
  category: 'weapon',
  quantity: 1,
  weight: 3,
  equipped: true,
  requiresAttunement: true,
  attuned: true,
  containerId: 'equipment',
  damageDice: '1d8',
  damageType: 'Slashing',
  proficient: true,
  modifiers: [
    { id: 'm1', source: 'Flame Tongue', kind: 'extraDamage', target: 'extraDamage', value: 0, dice: '2d6', damageType: 'Fire' },
    { id: 'm2', source: 'Ring of Fire Resistance', kind: 'resistance', target: 'resistance', value: 1, label: 'Fire' }
  ]
});
const modComp = computeCharacter(modTest);
assert.equal(modComp.defenses.resistances.includes('Fire'), true);
assert.equal(modComp.attacks.some((a) => (a.notes || '').includes('+2d6 Fire')), true);

// 9. Phase 2: Cantrip Scaling (Level 8 Thorn Whip = 2d6) & Structured upcastData
const thornLvl8 = computeUpcastEffect(
  { id: 'tw', name: 'Thorn Whip', level: 0, school: 'Transmutation', castingTime: '1 Action', range: '30 ft.', components: 'V, S, M', duration: 'Instantaneous', concentration: false, ritual: false, description: 'Increases at 5th level.', cantripScaling: true, damageDice: '1d6', damageType: 'Piercing', isAttack: true, prepared: true },
  0,
  8
);
assert.equal(thornLvl8.scaledDice, '2d6');

const structuredUpcast = computeUpcastEffect(
  { id: 'custom-bolt', name: 'Arcane Surge', level: 1, school: 'Evocation', castingTime: '1 Action', range: '60 ft.', components: 'V, S', duration: 'Instantaneous', concentration: false, ritual: false, description: '', damageDice: '2d6', damageType: 'Force', upcastData: { dicePerLevel: '1d6' }, prepared: true },
  3,
  8
);
assert.equal(structuredUpcast.scaledDice, '4d6');

// 10. Phase 3, 4 & 5: Auto Class Resources, Subclass Always-Prepared Spells, Builder Choices
druid8.classes[0].subclassName = 'Circle of the Land: Coast';
const druidRes = getAutoResourcesForCharacter(druid8, computeCharacter(druid8));
assert.equal(druidRes.some((r) => r.name === 'Wild Shape' && r.resetOn === 'short'), true);
assert.equal(druidRes.some((r) => r.name === 'Natural Recovery' && r.resetOn === 'long'), true);
assert.equal(getUnlockedSubclassSpells('Circle of the Land: Coast', 8).length, 6);
assert.equal(getBuilderChoicesForClass(druid8.classes[0]).some((c) => c.id === 'land-terrain'), true);

// 11. Tier 1 Fluid Backbone: Concentration DC, Condition Flags, Crit Doubling
assert.equal(getConcentrationSaveDc(12), 10);
assert.equal(getConcentrationSaveDc(26), 13);
assert.equal(doubleDiceForCrit('1d8+2'), '2d8+2');
assert.equal(doubleDiceForCrit('2d6+3+1d6'), '4d6+3+2d6');
const condFlags = getConditionRollFlags(['Poisoned'], 2, '2024');
assert.equal(condFlags.attackRoll, 'dis');
assert.equal(condFlags.d20Penalty, -4);
assert.equal(condFlags.speedPenaltyFt, 10);

// 12. Tier 2: Active Wild Shape / Polymorph Overflow Damage & Auto-Revert
const wsChar = createBlankCharacter('u1', 'Tester');
wsChar.hpCurrent = 76;
wsChar.hpTemp = 0;
wsChar.extras = [
  { id: 'eagle-1', name: 'Giant Eagle', category: 'wildshape', creatureType: 'Large Beast', ac: 13, hpCurrent: 26, hpMax: 26, speed: '10 ft., fly 80 ft.', attacks: [] }
];
wsChar.activeWildShapeId = 'eagle-1';
const wsHit1 = applyWildShapeDamage(wsChar, 10)!;
assert.equal(wsHit1.reverted, false);
assert.equal(wsHit1.nextExtras[0].hpCurrent, 16);
assert.equal(wsHit1.nextHpCurrent, 76);

wsChar.extras = wsHit1.nextExtras;
const wsHit2 = applyWildShapeDamage(wsChar, 25)!; // 16 absorbed, 9 overflow -> 76 - 9 = 67 HP, auto-reverts!
assert.equal(wsHit2.reverted, true);
assert.equal(wsHit2.nextActiveWildShapeId, null);
assert.equal(wsHit2.overflowDamage, 9);
assert.equal(wsHit2.nextHpCurrent, 67);

// 13. DDB Full Parity: Active Buffs (+10 Stealth, +5 AC), Weapon Mastery & Currency Make Change
const buffed = toggleCombatBuff(druid8, 'buff-pass-without-trace');
assert.equal(computeCharacter(buffed).skills.stealth.total, computeCharacter(druid8).skills.stealth.total + 10);
const shielded = toggleCombatBuff(druid8, 'buff-shield');
assert.equal(computeCharacter(shielded).ac.total, computeCharacter(druid8).ac.total + 5);
assert.equal(getWeaponMasteryForName('Longsword')?.mastery, 'Sap');
const tx = applyCurrencyTransaction({ pp: 2, gp: 0, ep: 0, sp: 0, cp: 0 }, { gp: 15 }, 'spend');
assert.equal(tx.insufficient, false);
assert.equal(tx.next.gp, 5);
assert.equal(tx.next.pp, 0);

// 14. E2E QA Fix: Healing Spell Scaling (2024 vs 2014 Cure Wounds +WIS & isHealingSpell)
const cwSpell = {
  id: 'sp-cw',
  name: 'Cure Wounds',
  level: 1,
  school: 'Abjuration',
  castingTime: '1 Action',
  range: 'Touch',
  components: 'V, S',
  duration: 'Instantaneous',
  concentration: false,
  ritual: false,
  description: 'A creature you touch regains a number of Hit Points equal to 2d8 plus your spellcasting ability modifier.',
  damageDice: '2d8',
  damageType: 'Healing',
  prepared: true
};
assert.equal(isHealingSpell(cwSpell), true);
assert.equal(computeUpcastEffect(cwSpell, 2, 3, 3, '2024').scaledDice, '4d8+3'); // 2024 PHB: +2d8/slot
assert.equal(computeUpcastEffect({ ...cwSpell, damageDice: '1d8' }, 2, 3, 3, '2014').scaledDice, '2d8+3'); // 2014 PHB: +1d8/slot
assert.equal(computeUpcastEffect(cwSpell, 1, 3, 3, '2024').scaledDice, '2d8+3');

// 15. DDB Parity: Multiclass Paladin 6 / Warlock 3 (Aura, Pact Magic, Invocations, Smite)
const padlock = createBlankCharacter('u1', 'Tester');
padlock.inventory = [];
padlock.baseAbilities = { str: 16, dex: 14, con: 14, int: 8, wis: 10, cha: 18 };
padlock.backgroundAbilityBonuses = {};
padlock.classes = [
  {
    id: 'c-pal',
    classId: 'srd-2024-paladin',
    className: 'Paladin',
    edition: '2024',
    level: 6,
    hitDie: 10,
    isStartingClass: true,
    spellcastingAbility: 'cha',
    casterProgression: 'half',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  },
  {
    id: 'c-war',
    classId: 'srd-2024-warlock',
    className: 'Warlock',
    edition: '2024',
    level: 3,
    hitDie: 8,
    isStartingClass: false,
    spellcastingAbility: 'cha',
    casterProgression: 'pact',
    chosenSkills: [],
    chosenExpertise: [],
    featureChoices: { 'eldritch-invocations': ['Agonizing Blast', 'Armor of Shadows', "Devil's Sight"] },
    hpPerLevel: {},
    asiChoices: {}
  }
];
const padComp = computeCharacter(padlock);
assert.equal(padComp.ac.total, 15); // Armor of Shadows 13 + DEX (+2)
assert.equal(padComp.saves.dex.total, 2 + 4); // DEX +2 + Aura of Protection (+4 CHA)
assert.equal(padComp.spellcasting.pactSlots, 2);
assert.equal(padComp.spellcasting.pactSlotLevel, 2);
assert.equal(padComp.spellcasting.spellSlots[1], 4); // Half-caster lvl 6 -> effective caster lvl 3
assert.equal(padComp.spellcasting.spellSlots[2], 2);
assert.equal(padComp.defenses.senses.includes("Devil's Sight 120 ft."), true);
const padAuto = getClassAutomationSummary(padlock, padComp);
assert.equal(padAuto.agonizingBlastMod, 4);
const ebSpell = {
  id: 'sp-eb',
  name: 'Eldritch Blast',
  level: 0,
  school: 'Evocation',
  castingTime: '1 Action',
  range: '120 ft.',
  components: 'V, S',
  duration: 'Instantaneous',
  concentration: false,
  ritual: false,
  description: 'A beam of crackling energy.',
  damageDice: '1d10',
  damageType: 'Force',
  isAttack: true,
  prepared: true
};
assert.equal(computeUpcastEffect(ebSpell, 0, 9, 4, '2024', padAuto.agonizingBlastMod).scaledDice, '2d10+8'); // Lvl 9 = 2 beams, +4 CHA each
assert.equal(getPaladinSmiteDice(2, true), '4d8'); // 2nd-lvl slot (3d8) + 1d8 vs Undead/Fiend

// 16. DDB Parity: Barbarian 9 (Unarmored Defense, Fast Movement, Rage B/P/S + +3 STR Melee Damage)
let barb = createBlankCharacter('u1', 'Tester');
barb.baseAbilities = { str: 18, dex: 14, con: 16, int: 8, wis: 10, cha: 10 };
barb.backgroundAbilityBonuses = {};
barb.classes = [
  {
    id: 'c-barb',
    classId: 'srd-2024-barbarian',
    className: 'Barbarian',
    edition: '2024',
    level: 9,
    hitDie: 12,
    isStartingClass: true,
    spellcastingAbility: null,
    casterProgression: 'none',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  }
];
barb.inventory = [
  {
    id: 'w-axe',
    name: 'Greataxe',
    category: 'weapon',
    damageDice: '1d12',
    damageType: 'Slashing',
    properties: ['Heavy', 'Two-Handed'],
    quantity: 1,
    weight: 7,
    equipped: true,
    proficient: true,
    containerId: 'equipment'
  }
];
const barbCalm = computeCharacter(barb);
assert.equal(barbCalm.ac.total, 15); // 10 + DEX (+2) + CON (+3)
assert.equal(barbCalm.speed.total, 40); // 30 + 10 Fast Movement
assert.equal(barbCalm.attacks[0].damageBonus, 4); // +4 STR
barb = toggleCombatBuff(barb, 'buff-rage');
const barbRaging = computeCharacter(barb);
assert.equal(barbRaging.defenses.resistances.includes('Bludgeoning'), true);
assert.equal(barbRaging.attacks[0].damageBonus, 7); // +4 STR + 3 Rage

// 17. DDB Parity: Monk 11 & Rogue 7 (Martial Arts 1d10, Unarmored Defense, Sneak Attack 4d6)
const monkRogue = createBlankCharacter('u1', 'Tester');
monkRogue.inventory = [];
monkRogue.baseAbilities = { str: 10, dex: 18, con: 14, int: 10, wis: 16, cha: 8 };
monkRogue.backgroundAbilityBonuses = {};
monkRogue.classes = [
  {
    id: 'c-monk',
    classId: 'srd-2024-monk',
    className: 'Monk',
    edition: '2024',
    level: 11,
    hitDie: 8,
    isStartingClass: true,
    spellcastingAbility: null,
    casterProgression: 'none',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  },
  {
    id: 'c-rogue',
    classId: 'srd-2024-rogue',
    className: 'Rogue',
    edition: '2024',
    level: 7,
    hitDie: 8,
    isStartingClass: false,
    spellcastingAbility: null,
    casterProgression: 'none',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  }
];
const mrComp = computeCharacter(monkRogue);
assert.equal(mrComp.ac.total, 17); // 10 + DEX (+4) + WIS (+3)
assert.equal(mrComp.speed.total, 50); // 30 + 20 Unarmored Movement (lvl 11)
assert.equal(mrComp.attacks.find((a) => a.id === 'builtin-unarmed')?.damageDice, '1d10');
assert.equal(getClassAutomationSummary(monkRogue, mrComp).sneakAttackDice, '4d6');

// 18. DDB Parity: Variant Encumbrance Speed Penalties
const encChar = createBlankCharacter('u1', 'Tester');
encChar.baseAbilities = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
encChar.backgroundAbilityBonuses = {};
encChar.preferences.encumbranceType = 'variant';
encChar.preferences.ignoreCoinWeight = true;
encChar.inventory = [
  { id: 'heavy-1', name: 'Anvil', category: 'gear', quantity: 1, weight: 60, equipped: false, containerId: 'equipment' }
];
assert.equal(computeCharacter(encChar).encumbrance.status, 'encumbered');
assert.equal(computeCharacter(encChar).speed.total, 20); // 30 - 10 ft.
encChar.inventory[0].weight = 110;
assert.equal(computeCharacter(encChar).encumbrance.status, 'heavily-encumbered');
assert.equal(computeCharacter(encChar).speed.total, 10); // 30 - 20 ft.

// 19. 2024 Divine Order (Thaumaturge), College of Dance AC, 2024 Draconic AC, 2024 Land Terrains & Blood Hunter Crimson Rite
const cl2024 = createBlankCharacter('u1', 'Tester');
cl2024.inventory = [];
cl2024.baseAbilities = { str: 10, dex: 14, con: 12, int: 10, wis: 16, cha: 18 };
cl2024.backgroundAbilityBonuses = {};
cl2024.classes = [
  {
    id: 'c-cl',
    classId: 'srd-2024-cleric',
    className: 'Cleric',
    edition: '2024',
    level: 3,
    hitDie: 8,
    isStartingClass: true,
    spellcastingAbility: 'wis',
    casterProgression: 'full',
    chosenSkills: [],
    chosenExpertise: [],
    featureChoices: { 'divine-order': 'Thaumaturge (+1 Cantrip & +WIS to Arcana/Religion)' },
    hpPerLevel: {},
    asiChoices: {}
  }
];
const clComp = computeCharacter(cl2024);
assert.equal(clComp.skills.arcana.total, 3); // INT 0 + Thaumaturge WIS (+3)
assert.equal(clComp.skills.religion.total, 3);
assert.equal(getClassSpellLimits(cl2024, clComp).maxCantrips, 4); // 3 base + 1 Thaumaturge

const danceBard = createBlankCharacter('u1', 'Tester');
danceBard.inventory = [];
danceBard.baseAbilities = { str: 8, dex: 16, con: 12, int: 10, wis: 10, cha: 18 };
danceBard.backgroundAbilityBonuses = {};
danceBard.classes = [
  {
    id: 'c-bard',
    classId: 'srd-2024-bard',
    className: 'Bard',
    edition: '2024',
    level: 3,
    subclassName: 'College of Dance',
    hitDie: 8,
    isStartingClass: true,
    spellcastingAbility: 'cha',
    casterProgression: 'full',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  }
];
assert.equal(computeCharacter(danceBard).ac.total, 17); // 10 + DEX (+3) + CHA (+4)
assert.equal(getUnlockedSubclassSpells('Circle of the Land Arid', 5).includes('Fireball'), true);
assert.equal(getUnlockedSubclassSpells('Battle Smith', 3).includes('Shield'), true);

const bh = createBlankCharacter('u1', 'Tester');
bh.classes = [
  {
    id: 'c-bh',
    classId: 'srd-2014-blood-hunter',
    className: 'Blood Hunter',
    edition: '2014',
    level: 5,
    hitDie: 10,
    isStartingClass: true,
    spellcastingAbility: null,
    casterProgression: 'none',
    chosenSkills: [],
    chosenExpertise: [],
    hpPerLevel: {},
    asiChoices: {}
  }
];
assert.equal(getClassAutomationSummary(bh, computeCharacter(bh)).crimsonRiteDie, '1d6');

console.log('ALL_ENGINE_ASSERTIONS_PASSED');
