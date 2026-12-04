export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface DiceRollRequest {
  label: string;
  subtitle?: string;
  formula: string; // e.g. "1d20+7" or "2d6+4"
  mode?: RollMode;
  rollType?: 'check' | 'save' | 'attack' | 'damage' | 'healing' | 'initiative' | 'deathSave' | 'hitDie' | 'custom';
  damageType?: string;
  isCrit?: boolean;
  characterName?: string;
}

export interface DieOutcome {
  sides: number;
  value: number;
  dropped?: boolean;
  isCrit?: boolean;
  isFumble?: boolean;
}

export interface DiceRollResult {
  id: string;
  timestamp: string;
  label: string;
  subtitle?: string;
  characterName?: string;
  formula: string;
  mode: RollMode;
  rollType: NonNullable<DiceRollRequest['rollType']>;
  damageType?: string;
  dice: DieOutcome[];
  modifier: number;
  total: number;
  isNat20?: boolean;
  isNat1?: boolean;
  isCrit?: boolean;
}
