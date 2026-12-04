import { v4 as uuidv4 } from 'uuid';
import type { AbilityKey, CharacterSheetData, CharacterSpell, ClassChoiceEntry, InventoryItem } from '../src/types/character';
import { exchangeCobaltForBearer } from './cobaltSync';
import { createBlankCharacter } from '../src/engine/characterFactory';
import { computeCharacter } from '../src/engine/characterCalculator';
import { getAutoResourcesForCharacter, mergeAutoResources } from '../src/engine/classFeatureRules';

const STAT_ID_TO_KEY: Record<number, AbilityKey> = {
  1: 'str',
  2: 'dex',
  3: 'con',
  4: 'int',
  5: 'wis',
  6: 'cha'
};

function stripHtml(html?: string | null): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function extractDdbCharacterId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (/^\d{5,12}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/characters\/(\d{5,12})/i) || trimmed.match(/(\d{6,12})/);
  return m ? m[1] : null;
}

export async function importDdbCharacterByUrl(
  urlOrId: string,
  ownerId: string,
  ownerName: string,
  userCobaltToken?: string
): Promise<CharacterSheetData> {
  const charId = extractDdbCharacterId(urlOrId);
  if (!charId) {
    throw new Error('Could not find a valid D&D Beyond character ID in that URL.');
  }

  const bearer = await exchangeCobaltForBearer(userCobaltToken);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  const res = await fetch(`https://character-service.dndbeyond.com/character/v5/character/${charId}`, { headers });
  if (!res.ok) {
    throw new Error(
      res.status === 403 || res.status === 404
        ? 'Character is private or not accessible with the current Cobalt session. Set character privacy to Public on D&D Beyond or ensure it is in your campaign.'
        : `D&D Beyond returned HTTP ${res.status}`
    );
  }

  const json: any = await res.json();
  const data = json?.data || json;
  if (!data?.name) throw new Error('Invalid character payload returned from D&D Beyond.');

  const blank = createBlankCharacter(ownerId, ownerName);

  // Base abilities
  const baseAbilities: Record<AbilityKey, number> = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  if (Array.isArray(data.stats)) {
    for (const s of data.stats) {
      const k = STAT_ID_TO_KEY[Number(s.id)];
      if (k && typeof s.value === 'number') baseAbilities[k] = s.value;
    }
  }
  const bonusAbilities: Partial<Record<AbilityKey, number>> = {};
  if (Array.isArray(data.bonusStats)) {
    for (const s of data.bonusStats) {
      const k = STAT_ID_TO_KEY[Number(s.id)];
      if (k && typeof s.value === 'number' && s.value !== 0) bonusAbilities[k] = s.value;
    }
  }

  // Classes
  const classes: ClassChoiceEntry[] = Array.isArray(data.classes)
    ? data.classes.map((c: any, idx: number) => {
        const def = c.definition || {};
        const sub = c.subclassDefinition || {};
        const spellAbility = def.spellCastingAbilityId ? STAT_ID_TO_KEY[Number(def.spellCastingAbilityId)] || null : null;
        const cname = String(def.name || 'Fighter');
        const lower = cname.toLowerCase();
        const casterProgression: ClassChoiceEntry['casterProgression'] = def.canCastSpells
          ? lower.includes('warlock')
            ? 'pact'
            : lower.includes('paladin') || lower.includes('ranger') || lower.includes('artificer')
              ? 'half'
              : 'full'
          : 'none';
        return {
          id: `ddb-cls-${c.id || idx}`,
          classId: `ddb-class-${def.id || idx}`,
          className: cname,
          edition: def.isLegacy ? '2014' : '2024',
          level: Number(c.level || 1),
          hitDie: Number(def.hitDice || 8),
          isStartingClass: Boolean(c.isStartingClass || idx === 0),
          subclassId: sub.id ? `ddb-sub-${sub.id}` : undefined,
          subclassName: sub.name || undefined,
          spellcastingAbility: spellAbility,
          casterProgression,
          chosenSkills: [],
          chosenExpertise: [],
          hpPerLevel: {},
          asiChoices: {}
        };
      })
    : [];

  // Spells
  const spells: CharacterSpell[] = [];
  const seenSpells = new Set<string>();
  const addRawSpells = (arr: any[], sourceClass?: string) => {
    if (!Array.isArray(arr)) return;
    for (const sp of arr) {
      const def = sp?.definition || sp;
      if (!def?.name) continue;
      const key = def.name.toLowerCase();
      if (seenSpells.has(key)) continue;
      seenSpells.add(key);
      spells.push({
        id: uuidv4(),
        compendiumId: def.id ? `ddb-spell-${def.id}` : undefined,
        name: def.name,
        level: Number(def.level ?? 0),
        school: def.school || 'Evocation',
        castingTime: def.activation?.activationTime
          ? `${def.activation.activationTime} ${def.activation.activationType === 3 ? 'Bonus Action' : def.activation.activationType === 4 ? 'Reaction' : 'Action'}`
          : '1 Action',
        range: def.range?.rangeValue ? `${def.range.rangeValue} ft.` : def.range?.origin || 'Self',
        components: 'V, S',
        duration: def.duration?.durationType || 'Instantaneous',
        concentration: Boolean(def.concentration),
        ritual: Boolean(def.ritual),
        description: stripHtml(def.description),
        prepared: Boolean(sp.prepared || sp.alwaysPrepared || def.level === 0),
        alwaysPrepared: Boolean(sp.alwaysPrepared),
        sourceClass
      });
    }
  };
  if (Array.isArray(data.classSpells)) {
    for (const cs of data.classSpells) addRawSpells(cs.spells, classes[0]?.className);
  }
  if (data.spells) {
    addRawSpells(data.spells.race, data.race?.fullName);
    addRawSpells(data.spells.class, classes[0]?.className);
    addRawSpells(data.spells.feat, 'Feat');
    addRawSpells(data.spells.item, 'Item');
  }

  // Inventory
  const inventory: InventoryItem[] = Array.isArray(data.inventory)
    ? data.inventory
        .filter((it: any) => it?.definition?.name)
        .slice(0, 120)
        .map((it: any) => {
          const def = it.definition;
          const ft = String(def.filterType || '').toLowerCase();
          const category: InventoryItem['category'] = ft.includes('weapon')
            ? 'weapon'
            : ft.includes('armor')
              ? def.armorTypeId === 4
                ? 'shield'
                : 'armor'
              : ft.includes('potion')
                ? 'potion'
                : ft.includes('ring')
                  ? 'ring'
                  : ft.includes('wondrous')
                    ? 'wondrous'
                    : 'gear';
          return {
            id: uuidv4(),
            compendiumId: def.id ? `ddb-item-${def.id}` : undefined,
            name: def.name,
            category,
            quantity: Number(it.quantity || 1),
            weight: Number(def.weight || 0),
            cost: def.cost ? `${def.cost} GP` : undefined,
            equipped: Boolean(it.equipped),
            requiresAttunement: Boolean(def.canAttune),
            attuned: Boolean(it.isAttuned),
            containerId: 'equipment',
            isMagical: Boolean(def.magic),
            rarity: def.rarity || undefined,
            description: stripHtml(def.description || def.snippet),
            damageDice: def.damage?.diceString || undefined,
            damageType: def.damageType || undefined,
            baseAc: typeof def.armorClass === 'number' ? def.armorClass : undefined,
            proficient: true
          };
        })
    : [];

  const imported: CharacterSheetData = {
    ...blank,
    id: `ddb-${charId}-${uuidv4().slice(0, 6)}`,
    ddbCharacterId: charId,
    name: String(data.name),
    avatarUrl: data.decorations?.avatarUrl || data.avatarUrl || undefined,
    speciesName: data.race?.fullName || data.race?.baseRaceName || 'Human',
    speciesSpeed: Number(data.race?.weightSpeeds?.normal?.walk || 30),
    backgroundName: data.background?.definition?.name || 'Adventurer',
    classes: classes.length > 0 ? classes : blank.classes,
    baseAbilities,
    abilityBonusesManual: bonusAbilities,
    spells,
    inventory,
    currency: {
      cp: Number(data.currencies?.cp || 0),
      sp: Number(data.currencies?.sp || 0),
      ep: Number(data.currencies?.ep || 0),
      gp: Number(data.currencies?.gp || 0),
      pp: Number(data.currencies?.pp || 0)
    }
  };

  const comp = computeCharacter(imported);
  imported.hpCurrent = Math.max(
    1,
    (typeof data.baseHitPoints === 'number' ? data.baseHitPoints : comp.maxHp.total) - Number(data.removedHitPoints || 0)
  );
  imported.resources = mergeAutoResources(imported.resources, getAutoResourcesForCharacter(imported, comp));

  return imported;
}
