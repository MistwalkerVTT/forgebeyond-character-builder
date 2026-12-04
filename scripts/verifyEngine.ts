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
assert.equal(mcc.ac.total, 14); // Draconic 13 + 0 DEX + 1 Cloak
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

// 14. E2E QA Fix: Healing Spell Scaling includes Spellcasting Modifier (+WIS) & isHealingSpell detection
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
const cwUpcast2 = computeUpcastEffect(cwSpell, 2, 3, 3);
assert.equal(cwUpcast2.scaledDice, '3d8+3');
const cwBase = computeUpcastEffect(cwSpell, 1, 3, 3);
assert.equal(cwBase.scaledDice, '2d8+3');

console.log('ALL_ENGINE_ASSERTIONS_PASSED');
