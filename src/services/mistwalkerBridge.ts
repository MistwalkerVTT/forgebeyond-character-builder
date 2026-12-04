import type { CharacterSheetData } from '../types/character';
import { exportToMistWalkerJson } from '../engine/characterFactory';

const STORAGE_MW_URL_KEY = 'forgebeyond_mistwalker_url';
const DEFAULT_MISTWALKER_URL = 'https://mistwalker.onrender.com';

export function getMistWalkerUrl(): string {
  try {
    return localStorage.getItem(STORAGE_MW_URL_KEY) || DEFAULT_MISTWALKER_URL;
  } catch {
    return DEFAULT_MISTWALKER_URL;
  }
}

export function setMistWalkerUrl(url: string) {
  try {
    localStorage.setItem(STORAGE_MW_URL_KEY, url.trim().replace(/\/+$/, '') || DEFAULT_MISTWALKER_URL);
  } catch {}
}

export interface MistWalkerSyncResult {
  ok: boolean;
  mode: 'cloud' | 'clipboard';
  message: string;
}

/**
 * Exports ForgeBeyond character into MistWalker VTT format and pushes it directly
 * to the configured MistWalker endpoint (or copies the MistWalker JSON to clipboard
 * as an instant offline fallback).
 */
export async function syncCharacterToMistWalker(
  character: CharacterSheetData
): Promise<MistWalkerSyncResult> {
  const payload = exportToMistWalkerJson(character);
  const baseUrl = getMistWalkerUrl().replace(/\/+$/, '');

  // Always copy JSON to clipboard as an instant fallback if possible
  const jsonText = JSON.stringify(payload, null, 2);

  try {
    const res = await fetch(`${baseUrl}/api/characters/import-forgebeyond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ character: payload })
    });
    if (res.ok) {
      return { ok: true, mode: 'cloud', message: `Synced ${character.name} live to MistWalker!` };
    }
  } catch {
    // Endpoint not reachable or offline — fall through cleanly to clipboard + file
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(jsonText);
      return {
        ok: true,
        mode: 'clipboard',
        message: `MistWalker JSON copied to clipboard — paste into MistWalker Character Import!`
      };
    }
  } catch {}

  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${character.name.toLowerCase().replace(/\W+/g, '_')}_mistwalker.json`;
  a.click();
  URL.revokeObjectURL(url);
  return { ok: true, mode: 'clipboard', message: `Downloaded MistWalker JSON for ${character.name}.` };
}
