import assert from 'node:assert/strict';
import { createBlankCharacter, exportToMistWalkerJson } from '../src/engine/characterFactory';
import { computeCharacter, getPointBuySpent } from '../src/engine/characterCalculator';
import { evaluateDiceRoll } from '../src/engine/diceEngine';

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

console.log('ALL_ENGINE_ASSERTIONS_PASSED');
