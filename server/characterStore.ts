import fs from 'fs';
import path from 'path';
import type { CharacterSheetData } from '../src/types/character';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CHARACTERS_FILE = path.join(DATA_DIR, 'characters.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function listAllCharacters(ownerId?: string): CharacterSheetData[] {
  ensureDir();
  try {
    if (!fs.existsSync(CHARACTERS_FILE)) return [];
    const all: CharacterSheetData[] = JSON.parse(fs.readFileSync(CHARACTERS_FILE, 'utf-8'));
    if (!ownerId) return all;
    return all.filter((c) => c.ownerId === ownerId || c.preferences?.privacy === 'public');
  } catch {
    return [];
  }
}

export function getCharacterById(id: string): CharacterSheetData | null {
  const all = listAllCharacters();
  return all.find((c) => c.id === id) || null;
}

export function upsertCharacter(character: CharacterSheetData): CharacterSheetData {
  ensureDir();
  const all = listAllCharacters();
  const now = new Date().toISOString();
  const updated: CharacterSheetData = {
    ...character,
    updatedAt: now,
    createdAt: character.createdAt || now
  };
  const idx = all.findIndex((c) => c.id === updated.id);
  if (idx >= 0) {
    all[idx] = updated;
  } else {
    all.unshift(updated);
  }
  fs.writeFileSync(CHARACTERS_FILE, JSON.stringify(all, null, 2), 'utf-8');
  return updated;
}

export function deleteCharacterById(id: string): boolean {
  ensureDir();
  const all = listAllCharacters();
  const filtered = all.filter((c) => c.id !== id);
  if (filtered.length === all.length) return false;
  fs.writeFileSync(CHARACTERS_FILE, JSON.stringify(filtered, null, 2), 'utf-8');
  return true;
}
