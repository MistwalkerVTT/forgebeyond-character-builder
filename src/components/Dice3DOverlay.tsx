import React, { useCallback, useEffect, useRef } from 'react';
import { ThreeDiceEngine, type DieRollRequest } from '../graphics/dice/diceEngine';
import type { DiceThemeOptions } from '../graphics/dice/diceTextures';
import type { DiceRollResult } from '../types/dice';

interface Dice3DOverlayProps {
  latestRoll: DiceRollResult | null;
  enabled: boolean;
  sheetTheme?: 'classic' | 'arctic' | 'crimson' | 'emerald' | 'arcane';
}

function getDiceThemeForSheet(
  sheetTheme?: 'classic' | 'arctic' | 'crimson' | 'emerald' | 'arcane'
): DiceThemeOptions {
  switch (sheetTheme) {
    case 'arctic':
      return {
        primaryColor: '#0f2942',
        secondaryColor: '#38bdf8',
        borderColor: '#7dd3fc',
        numberColor: '#f0f9ff'
      };
    case 'crimson':
      return {
        primaryColor: '#450a0a',
        secondaryColor: '#dc2626',
        borderColor: '#f59e0b',
        numberColor: '#fef3c7'
      };
    case 'emerald':
      return {
        primaryColor: '#064e3b',
        secondaryColor: '#10b981',
        borderColor: '#fbbf24',
        numberColor: '#ecfdf5'
      };
    case 'arcane':
      return {
        primaryColor: '#2e1065',
        secondaryColor: '#8b5cf6',
        borderColor: '#e879f9',
        numberColor: '#faf5ff'
      };
    default:
      return {
        primaryColor: '#1a1f29',
        secondaryColor: '#b91c1c',
        borderColor: '#d4af37',
        numberColor: '#f8fafc'
      };
  }
}

function sidesToDieType(sides: number): string {
  if (sides === 100) return 'd100';
  if (sides === 20) return 'd20';
  if (sides === 12) return 'd12';
  if (sides === 10) return 'd10';
  if (sides === 8) return 'd8';
  if (sides === 6) return 'd6';
  if (sides === 4) return 'd4';
  return 'd20';
}

export const Dice3DOverlay: React.FC<Dice3DOverlayProps> = ({
  latestRoll,
  enabled,
  sheetTheme
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ThreeDiceEngine | null>(null);
  const lastRolledIdRef = useRef<string | null>(null);
  const lastThemeKeyRef = useRef<string>('');

  const theme = getDiceThemeForSheet(sheetTheme);

  const ensureEngine = useCallback((): ThreeDiceEngine | null => {
    if (!enabled || !containerRef.current) return null;
    if (!engineRef.current) {
      engineRef.current = new ThreeDiceEngine(containerRef.current, theme);
      lastThemeKeyRef.current = `${theme.primaryColor}|${theme.secondaryColor}|${theme.borderColor}|${theme.numberColor}`;
    }
    return engineRef.current;
  }, [enabled, theme]);

  // Tear down WebGL context when disabled or unmounted
  useEffect(() => {
    if (!enabled && engineRef.current) {
      engineRef.current.destroy();
      engineRef.current = null;
    }
    return () => {
      if (engineRef.current) {
        engineRef.current.destroy();
        engineRef.current = null;
      }
    };
  }, [enabled]);

  // Sync dice material colors when character sheet theme changes
  useEffect(() => {
    if (!engineRef.current) return;
    const key = `${theme.primaryColor}|${theme.secondaryColor}|${theme.borderColor}|${theme.numberColor}`;
    if (key !== lastThemeKeyRef.current) {
      lastThemeKeyRef.current = key;
      engineRef.current.setTheme(theme);
    }
  }, [theme]);

  // Roll predetermined 3D physics dice matching MistWalker's ThreeDiceEngine
  useEffect(() => {
    if (!enabled || !latestRoll || latestRoll.id === lastRolledIdRef.current) return;
    lastRolledIdRef.current = latestRoll.id;

    const engine = ensureEngine();
    if (!engine) return;

    const isDamage = latestRoll.rollType === 'damage' || latestRoll.rollType === 'hitDie';
    const requests: DieRollRequest[] = (latestRoll.dice || []).slice(0, 14).map((d) => ({
      type: sidesToDieType(d.sides),
      result: d.value,
      isCritical: !isDamage && d.sides === 20 && d.value === 20,
      isFumble: !isDamage && d.sides === 20 && d.value === 1
    }));

    if (requests.length > 0) {
      try {
        engine.roll(requests);
      } catch (err) {
        console.warn('[Dice3DOverlay] 3D roll warning:', err);
      }
    }
  }, [enabled, latestRoll, ensureEngine]);

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
      aria-hidden="true"
    />
  );
};
