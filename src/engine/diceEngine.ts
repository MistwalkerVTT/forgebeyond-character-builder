import { v4 as uuidv4 } from 'uuid';
import type { DiceRollRequest, DiceRollResult, DieOutcome, RollMode } from '../types/dice';

function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

// Parses formulas like "1d20+5", "2d6 + 1d4 + 3", "1d8-1", "1+4"
export function evaluateDiceRoll(req: DiceRollRequest): DiceRollResult {
  const mode: RollMode = req.mode || 'normal';
  const rollType = req.rollType || 'custom';
  const clean = req.formula.replace(/\s+/g, '').toLowerCase();

  const dice: DieOutcome[] = [];
  let modifier = 0;

  const tokens = clean.match(/[+-]?[^+-]+/g) || ['1d20'];

  for (const rawTok of tokens) {
    const sign = rawTok.startsWith('-') ? -1 : 1;
    const tok = rawTok.replace(/^[+-]/, '');
    const dMatch = tok.match(/^(\d*)d(\d+)$/);
    if (dMatch) {
      let count = parseInt(dMatch[1] || '1', 10);
      const sides = parseInt(dMatch[2], 10);

      // Handle Advantage / Disadvantage on single d20 tests
      if (sides === 20 && count === 1 && sign === 1 && (mode === 'advantage' || mode === 'disadvantage')) {
        const r1 = rollDie(20);
        const r2 = rollDie(20);
        const keepFirst = mode === 'advantage' ? r1 >= r2 : r1 <= r2;
        dice.push({ sides: 20, value: r1, dropped: !keepFirst, isCrit: r1 === 20, isFumble: r1 === 1 });
        dice.push({ sides: 20, value: r2, dropped: keepFirst, isCrit: r2 === 20, isFumble: r2 === 1 });
      } else {
        // Double damage dice on Critical Hit
        if (req.isCrit && rollType === 'damage') {
          count *= 2;
        }
        for (let i = 0; i < count; i++) {
          const val = rollDie(sides) * sign;
          dice.push({
            sides,
            value: val,
            isCrit: sides === 20 && val === 20,
            isFumble: sides === 20 && val === 1
          });
        }
      }
    } else {
      const num = parseInt(tok, 10);
      if (!Number.isNaN(num)) {
        modifier += num * sign;
      }
    }
  }

  const keptDiceSum = dice.filter((d) => !d.dropped).reduce((s, d) => s + d.value, 0);
  const total = keptDiceSum + modifier;

  const keptD20 = dice.find((d) => !d.dropped && d.sides === 20);
  const isNat20 = keptD20?.value === 20;
  const isNat1 = keptD20?.value === 1;

  return {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    label: req.label,
    subtitle: req.subtitle,
    characterName: req.characterName,
    formula: req.formula,
    mode,
    rollType,
    damageType: req.damageType,
    dice,
    modifier,
    total,
    isNat20,
    isNat1,
    isCrit: req.isCrit || isNat20
  };
}
