import type { AbilityKey, SkillKey } from '../src/types/character';
import type {
  CompendiumBackground,
  CompendiumCatalog,
  CompendiumClass,
  CompendiumFeat,
  CompendiumItem,
  CompendiumSpecies,
  CompendiumSpell,
  CompendiumSubclass
} from '../src/types/compendium';
import {
  SRD_BACKGROUNDS,
  SRD_CLASSES,
  SRD_FEATS,
  SRD_ITEMS,
  SRD_SPECIES,
  SRD_SPELLS
} from './srdFallback';
import {
  getOfflineDbDiagnostics,
  hydrateFromPrivateCloud,
  loadCatalogFromOfflineDb,
  pushSnapshotToPrivateCloud,
  saveCatalogToOfflineDb
} from './compendiumDb';

const ABILITY_ID_MAP: Record<number, AbilityKey> = {
  1: 'str',
  2: 'dex',
  3: 'con',
  4: 'int',
  5: 'wis',
  6: 'cha'
};

const SKILL_NAME_MAP: Record<string, SkillKey> = {
  acrobatics: 'acrobatics',
  'animal handling': 'animalHandling',
  arcana: 'arcana',
  athletics: 'athletics',
  deception: 'deception',
  history: 'history',
  insight: 'insight',
  intimidation: 'intimidation',
  investigation: 'investigation',
  medicine: 'medicine',
  nature: 'nature',
  perception: 'perception',
  performance: 'performance',
  persuasion: 'persuasion',
  religion: 'religion',
  'sleight of hand': 'sleightOfHand',
  stealth: 'stealth',
  survival: 'survival'
};

function stripHtml(html?: string | null): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getEnvCobaltToken(): string {
  return (
    process.env.DND_BEYOND_DM_COBALT_SESSION ||
    process.env.DND_BEYOND_COBALT_SESSION ||
    ''
  ).trim();
}

export async function exchangeCobaltForBearer(cobaltToken?: string): Promise<string | null> {
  const active = (cobaltToken || getEnvCobaltToken()).trim();
  if (!active || active.length < 15) return null;

  try {
    const res = await fetch('https://auth-service.dndbeyond.com/v1/cobalt-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `CobaltSession=${active}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    return data?.token || data?.data?.token || null;
  } catch {
    return null;
  }
}

async function ddbFetchJson(url: string, bearer: string | null): Promise<any> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  };
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`DDB ${res.status} for ${url}`);
  }
  return res.json();
}

function detectEdition(raw: any): '2024' | '2014' {
  if (raw?.isLegacy === true) return '2014';
  const sources: any[] = Array.isArray(raw?.sources) ? raw.sources : [];
  if (sources.some((s) => s?.sourceId === 145 || s?.sourceId === 148)) return '2024';
  if (raw?.id && Number(raw.id) >= 2000000) return '2024';
  return '2014';
}

function parseSkillsFromText(text?: string): SkillKey[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found: SkillKey[] = [];
  for (const [label, key] of Object.entries(SKILL_NAME_MAP)) {
    if (lower.includes(label)) found.push(key);
  }
  return found;
}

function normalizeSpecies(rawList: any[]): CompendiumSpecies[] {
  const out: CompendiumSpecies[] = [];
  const seen = new Set<string>();
  for (const r of rawList) {
    const name = r.fullName || r.name || r.baseRaceName;
    if (!name) continue;
    const edition = detectEdition(r);
    const id = `ddb-race-${r.entityRaceId || r.id || name.toLowerCase().replace(/\W+/g, '-')}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const sizeId = r.sizeId;
    const size: CompendiumSpecies['size'] =
      sizeId === 2 ? 'Tiny' : sizeId === 3 ? 'Small' : sizeId === 5 ? 'Large' : 'Medium';

    const speed = r.weightSpeeds?.normal?.walk || 30;
    const traits: { name: string; snippet?: string; description: string }[] = Array.isArray(r.racialTraits)
      ? r.racialTraits
          .filter((t: any) => !t.definition?.hideInBuilder)
          .map((t: any) => ({
            name: t.definition?.name || 'Trait',
            snippet: stripHtml(t.definition?.snippet),
            description: stripHtml(t.definition?.description)
          }))
      : [];

    const hasDarkvision = traits.some((t) => t.name.toLowerCase().includes('darkvision'));
    const dvMatch = traits
      .find((t) => t.name.toLowerCase().includes('darkvision'))
      ?.description.match(/(\d+)\s*feet/i);

    out.push({
      id,
      name,
      baseRaceName: r.baseRaceName,
      edition,
      source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
      size,
      speed,
      darkvision: hasDarkvision ? parseInt(dvMatch?.[1] || '60', 10) : 0,
      description: stripHtml(r.description || r.longDescription),
      avatarUrl: r.avatarUrl || undefined,
      languages: ['Common'],
      traits,
      isLegacy: r.isLegacy === true
    });
  }
  return out;
}

function normalizeSubclasses(rawList: any[], parentClassId: string): CompendiumSubclass[] {
  if (!Array.isArray(rawList)) return [];
  const out: CompendiumSubclass[] = [];
  const seen = new Set<string>();
  for (const sc of rawList) {
    if (!sc?.name) continue;
    const id = `ddb-sub-${sc.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const edition = detectEdition(sc);
    const features = Array.isArray(sc.classFeatures)
      ? sc.classFeatures
          .filter((f: any) => !f.hideInBuilder)
          .map((f: any) => ({
            name: f.name || 'Feature',
            level: f.requiredLevel || 3,
            snippet: stripHtml(f.snippet),
            description: stripHtml(f.description)
          }))
          .sort((a: any, b: any) => a.level - b.level)
      : [];

    out.push({
      id,
      classId: parentClassId,
      name: sc.name,
      edition,
      source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
      description: stripHtml(sc.description),
      features
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function normalizeClasses(rawList: any[], subclassesByRawId: Map<number, CompendiumSubclass[]>): CompendiumClass[] {
  const out: CompendiumClass[] = [];
  const srdByName = new Map(SRD_CLASSES.map((c) => [c.name.toLowerCase(), c]));

  for (const c of rawList) {
    if (!c?.name || c.parentClassId) continue;
    const edition = detectEdition(c);
    const srdMatch = srdByName.get(c.name.toLowerCase());
    const spellAbility = c.spellCastingAbilityId ? ABILITY_ID_MAP[c.spellCastingAbilityId] || null : null;

    let casterProgression: CompendiumClass['casterProgression'] = srdMatch?.casterProgression || 'none';
    if (c.canCastSpells && casterProgression === 'none') {
      const lower = c.name.toLowerCase();
      if (lower.includes('warlock')) casterProgression = 'pact';
      else if (lower.includes('paladin') || lower.includes('ranger') || lower.includes('artificer')) casterProgression = 'half';
      else casterProgression = 'full';
    }

    const features = Array.isArray(c.classFeatures)
      ? c.classFeatures
          .filter((f: any) => !f.hideInBuilder)
          .map((f: any) => ({
            name: f.name || 'Feature',
            level: f.requiredLevel || 1,
            snippet: stripHtml(f.snippet),
            description: stripHtml(f.description)
          }))
          .sort((a: any, b: any) => a.level - b.level)
      : srdMatch?.features || [];

    const primaryAbilities: AbilityKey[] = Array.isArray(c.primaryAbilities) && c.primaryAbilities.length
      ? c.primaryAbilities.map((id: number) => ABILITY_ID_MAP[id]).filter(Boolean)
      : srdMatch?.primaryAbilities || ['str'];

    const harvestedSubs = subclassesByRawId.get(Number(c.id)) || [];
    const subSeen = new Set(harvestedSubs.map((s) => s.name.toLowerCase()));
    const mergedSubs = [
      ...harvestedSubs,
      ...(srdMatch?.subclasses || []).filter((s) => !subSeen.has(s.name.toLowerCase()))
    ].sort((a, b) => a.name.localeCompare(b.name));

    out.push({
      id: `ddb-class-${c.id}`,
      name: c.name,
      edition,
      source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
      hitDie: c.hitDice || srdMatch?.hitDie || 8,
      primaryAbilities,
      savingThrows: srdMatch?.savingThrows || ['str', 'con'],
      armorProficiencies: srdMatch?.armorProficiencies || [],
      weaponProficiencies: srdMatch?.weaponProficiencies || ['Simple Weapons'],
      toolProficiencies: srdMatch?.toolProficiencies || [],
      skillCount: srdMatch?.skillCount || 2,
      skillChoices: srdMatch?.skillChoices || ['athletics', 'perception', 'insight', 'stealth'],
      subclassLevel: edition === '2024' ? 3 : srdMatch?.subclassLevel || 3,
      subclassTitle: c.subclassTagline || srdMatch?.subclassTitle || 'Subclass',
      canCastSpells: Boolean(c.canCastSpells),
      spellcastingAbility: spellAbility ?? srdMatch?.spellcastingAbility ?? null,
      casterProgression,
      description: stripHtml(c.description) || srdMatch?.description || '',
      equipmentDescription: stripHtml(c.equipmentDescription),
      startingEquipmentOptions: srdMatch?.startingEquipmentOptions,
      startingGoldFormula: c.wealthDice?.diceString ? `${c.wealthDice.diceString} × 10 GP` : srdMatch?.startingGoldFormula,
      avatarUrl: c.avatarUrl || c.portraitAvatarUrl || undefined,
      iconUrl: c.iconAvatarUrl || undefined,
      features,
      subclasses: mergedSubs,
      isLegacy: c.isLegacy === true
    });
  }
  return out;
}

function normalizeBackgrounds(rawList: any[]): CompendiumBackground[] {
  return rawList
    .filter((b) => b?.name)
    .map((b) => {
      const edition = detectEdition(b);
      return {
        id: `ddb-bg-${b.id}`,
        name: b.name,
        edition,
        source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
        description: stripHtml(b.description || b.shortDescription),
        skills: parseSkillsFromText(b.skillProficienciesDescription),
        tools: b.toolProficienciesDescription ? [stripHtml(b.toolProficienciesDescription)] : [],
        featureName: b.featureName || undefined,
        featureDescription: stripHtml(b.featureDescription),
        equipmentDescription: stripHtml(b.equipmentDescription),
        startingGold: 50,
        isLegacy: b.isLegacy === true
      };
    });
}

function normalizeFeats(rawList: any[]): CompendiumFeat[] {
  return rawList
    .filter((f) => f?.name)
    .map((f) => {
      const edition = detectEdition(f);
      return {
        id: `ddb-feat-${f.id}`,
        name: f.name,
        edition,
        source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
        snippet: stripHtml(f.snippet),
        description: stripHtml(f.description),
        isLegacy: f.isLegacy === true
      };
    });
}

function normalizeSpells(rawList: any[], className: string): CompendiumSpell[] {
  const out: CompendiumSpell[] = [];
  for (const entry of rawList) {
    const def = entry.definition || entry;
    if (!def?.name) continue;
    const components: string[] = [];
    if (Array.isArray(def.components)) {
      if (def.components.includes(1)) components.push('V');
      if (def.components.includes(2)) components.push('S');
      if (def.components.includes(3)) components.push('M');
    }
    const rangeStr = def.range?.origin === 'Self'
      ? 'Self'
      : def.range?.origin === 'Touch'
        ? 'Touch'
        : def.range?.rangeValue
          ? `${def.range.rangeValue} ft.`
          : def.range?.origin || 'Self';

    const durStr = def.duration?.durationType === 'Instantaneous'
      ? 'Instantaneous'
      : def.duration?.durationInterval
        ? `${def.concentration ? 'Concentration, up to ' : ''}${def.duration.durationInterval} ${def.duration.durationUnit || ''}`.trim()
        : def.duration?.durationType || 'Instantaneous';

    const dmgMod = Array.isArray(def.modifiers)
      ? def.modifiers.find((m: any) => m.type === 'damage' && m.die?.diceString)
      : null;

    out.push({
      id: `ddb-spell-${def.id}`,
      name: def.name,
      level: def.level ?? 0,
      school: def.school || 'Evocation',
      castingTime: def.activation?.activationTime
        ? `${def.activation.activationTime} ${def.activation.activationType === 3 ? 'Bonus Action' : def.activation.activationType === 4 ? 'Reaction' : 'Action'}`
        : '1 Action',
      range: rangeStr,
      components: components.join(', ') || 'V, S',
      duration: durStr,
      concentration: Boolean(def.concentration),
      ritual: Boolean(def.ritual),
      classes: [className],
      description: stripHtml(def.description),
      damageDice: dmgMod?.die?.diceString || undefined,
      damageType: dmgMod?.subType || undefined,
      saveAbility: def.saveDcAbilityId ? ABILITY_ID_MAP[def.saveDcAbilityId] : undefined,
      isAttack: Boolean(def.requiresAttackRoll),
      edition: detectEdition(def),
      source: 'D&D Beyond'
    });
  }
  return out;
}

function normalizeItems(rawList: any[]): CompendiumItem[] {
  const out: CompendiumItem[] = [];
  for (const it of rawList) {
    if (!it?.name) continue;
    const filterType = (it.filterType || it.type || '').toLowerCase();
    let category: CompendiumItem['category'] = 'gear';
    let armorType: CompendiumItem['armorType'] = undefined;
    let maxDexBonus: number | null | undefined = undefined;

    if (filterType.includes('weapon')) category = 'weapon';
    else if (filterType.includes('armor')) {
      if (it.armorTypeId === 4 || it.name.toLowerCase().includes('shield')) {
        category = 'shield';
        armorType = 'shield';
      } else {
        category = 'armor';
        if (it.armorTypeId === 1) { armorType = 'light'; maxDexBonus = null; }
        else if (it.armorTypeId === 2) { armorType = 'medium'; maxDexBonus = 2; }
        else if (it.armorTypeId === 3) { armorType = 'heavy'; maxDexBonus = 0; }
      }
    } else if (filterType.includes('potion')) category = 'potion';
    else if (filterType.includes('ring')) category = 'ring';
    else if (filterType.includes('rod')) category = 'rod';
    else if (filterType.includes('staff')) category = 'staff';
    else if (filterType.includes('wand')) category = 'wand';
    else if (filterType.includes('wondrous')) category = 'wondrous';
    else if (it.isContainer) category = 'container';

    const props = Array.isArray(it.properties) ? it.properties.map((p: any) => p.name).filter(Boolean) : [];
    const weaponRange = it.range
      ? it.longRange && it.longRange !== it.range
        ? `${it.range}/${it.longRange} ft.`
        : `${it.range} ft.`
      : undefined;

    // Extract magic weapon/armor bonus from DDB grantedModifiers
    let attackBonus: number | undefined;
    let damageBonus: number | undefined;
    let acBonus: number | undefined;
    if (Array.isArray(it.grantedModifiers)) {
      for (const m of it.grantedModifiers) {
        if (m.type === 'bonus' && m.subType === 'magic' && typeof m.value === 'number') {
          attackBonus = m.value;
          damageBonus = m.value;
        }
        if (m.type === 'bonus' && m.subType === 'armor-class' && typeof m.value === 'number') {
          acBonus = (acBonus || 0) + m.value;
        }
      }
    }

    out.push({
      id: `ddb-item-${it.id}`,
      name: it.name,
      category,
      weight: typeof it.weight === 'number' ? it.weight : 0,
      cost: it.cost ? `${it.cost} GP` : undefined,
      rarity: it.rarity || undefined,
      isMagical: Boolean(it.magic),
      requiresAttunement: Boolean(it.canAttune),
      description: stripHtml(it.description || it.snippet),
      damageDice: it.damage?.diceString || undefined,
      damageType: it.damageType || undefined,
      weaponRange,
      properties: props.length ? props : undefined,
      armorType,
      baseAc: typeof it.armorClass === 'number' ? it.armorClass : undefined,
      maxDexBonus,
      stealthDisadvantage: it.stealthCheck === 2,
      strRequirement: it.strengthRequirement || undefined,
      attackBonus,
      damageBonus,
      acBonus,
      source: 'D&D Beyond'
    });
  }
  return out;
}

function buildSrdOnlyCatalog(): CompendiumCatalog {
  return {
    syncedAt: null,
    cobaltConnected: Boolean(getEnvCobaltToken()),
    counts: {
      species: SRD_SPECIES.length,
      classes: SRD_CLASSES.length,
      backgrounds: SRD_BACKGROUNDS.length,
      feats: SRD_FEATS.length,
      spells: SRD_SPELLS.length,
      items: SRD_ITEMS.length
    },
    species: SRD_SPECIES,
    classes: SRD_CLASSES,
    backgrounds: SRD_BACKGROUNDS,
    feats: SRD_FEATS,
    spells: SRD_SPELLS,
    items: SRD_ITEMS
  };
}

let memoryCatalog: CompendiumCatalog | null = null;

// Startup hydration: Offline SQLite -> Private Cloud Storage -> SRD fallback
// Works 100% independently even if CobaltSession cookie has expired!
export async function initCompendiumStore(): Promise<CompendiumCatalog> {
  const localDb = loadCatalogFromOfflineDb();
  if (localDb && localDb.counts.items > SRD_ITEMS.length) {
    memoryCatalog = localDb;
    console.log(
      `[CompendiumStore] Loaded offline SQLite DB: ${localDb.counts.species} species, ${localDb.counts.classes} classes, ${localDb.counts.backgrounds} backgrounds, ${localDb.counts.feats} feats, ${localDb.counts.spells} spells, ${localDb.counts.items} items.`
    );
    return localDb;
  }

  const hydrated = await hydrateFromPrivateCloud();
  if (hydrated) {
    memoryCatalog = hydrated;
    return hydrated;
  }

  if (localDb) {
    memoryCatalog = localDb;
    return localDb;
  }

  memoryCatalog = buildSrdOnlyCatalog();
  return memoryCatalog;
}

export function getCachedCatalog(): CompendiumCatalog {
  if (memoryCatalog) return memoryCatalog;
  const localDb = loadCatalogFromOfflineDb();
  if (localDb) {
    memoryCatalog = localDb;
    return localDb;
  }
  memoryCatalog = buildSrdOnlyCatalog();
  return memoryCatalog;
}

export async function syncCatalogFromDdb(userCobaltToken?: string): Promise<CompendiumCatalog> {
  const bearer = await exchangeCobaltForBearer(userCobaltToken);

  const [racesRes, classesRes, backgroundsRes, featsRes, itemsRes] = await Promise.allSettled([
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/races?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/classes?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/backgrounds?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/feats?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/items?showLegacy=true', bearer)
  ]);

  const rawClasses: any[] = classesRes.status === 'fulfilled' && Array.isArray(classesRes.value?.data)
    ? classesRes.value.data
    : [];

  // Deep harvest ALL subclasses for every 2024 & 2014 class ID!
  const subclassesByRawId = new Map<number, CompendiumSubclass[]>();
  const classIdsToHarvest = rawClasses.filter((c) => c?.id && !c.parentClassId).map((c) => Number(c.id));
  const subResults = await Promise.allSettled(
    classIdsToHarvest.map((cid) =>
      ddbFetchJson(`https://character-service.dndbeyond.com/character/v5/game-data/subclasses?classId=${cid}&showLegacy=true`, bearer)
    )
  );
  subResults.forEach((res, idx) => {
    const cid = classIdsToHarvest[idx];
    if (res.status === 'fulfilled' && Array.isArray(res.value?.data)) {
      subclassesByRawId.set(cid, normalizeSubclasses(res.value.data, `ddb-class-${cid}`));
    }
  });

  const ddbSpecies = racesRes.status === 'fulfilled' && Array.isArray(racesRes.value?.data)
    ? normalizeSpecies(racesRes.value.data)
    : [];
  const ddbClasses = normalizeClasses(rawClasses, subclassesByRawId);
  const ddbBackgrounds = backgroundsRes.status === 'fulfilled' && Array.isArray(backgroundsRes.value?.data)
    ? normalizeBackgrounds(backgroundsRes.value.data)
    : [];
  const ddbFeats = featsRes.status === 'fulfilled' && Array.isArray(featsRes.value?.data)
    ? normalizeFeats(featsRes.value.data)
    : [];
  const ddbItems = itemsRes.status === 'fulfilled' && Array.isArray(itemsRes.value?.data)
    ? normalizeItems(itemsRes.value.data)
    : [];

  // Deep harvest spells across ALL 2014 + 2024 spellcasting classes
  // Note: D&D Beyond returns cantrips + known spells on `/game-data/spells`,
  // and prepared casters' leveled spell lists (Druid, Cleric, Paladin, Artificer, Ranger) on `/game-data/always-known-spells`!
  const spellClassSeeds: [number, string][] = [
    [8, 'Wizard'], [2190886, 'Wizard'],
    [2, 'Cleric'], [2190877, 'Cleric'],
    [3, 'Druid'], [2190878, 'Druid'],
    [1, 'Bard'], [2190876, 'Bard'],
    [6, 'Sorcerer'], [2190884, 'Sorcerer'],
    [7, 'Warlock'], [2190885, 'Warlock'],
    [4, 'Paladin'], [2190881, 'Paladin'],
    [5, 'Ranger'], [2190882, 'Ranger'],
    [252717, 'Artificer']
  ];
  const preparedClassSeeds: [number, string][] = [
    [2, 'Cleric'], [2190877, 'Cleric'],
    [3, 'Druid'], [2190878, 'Druid'],
    [4, 'Paladin'], [2190881, 'Paladin'],
    [5, 'Ranger'], [2190882, 'Ranger'],
    [252717, 'Artificer']
  ];
  const spellRequests: { className: string; url: string }[] = [
    ...spellClassSeeds.map(([cid, className]) => ({
      className,
      url: `https://character-service.dndbeyond.com/character/v5/game-data/spells?classId=${cid}&classLevel=20&showLegacy=true`
    })),
    ...preparedClassSeeds.map(([cid, className]) => ({
      className,
      url: `https://character-service.dndbeyond.com/character/v5/game-data/always-known-spells?classId=${cid}&classLevel=20&showLegacy=true`
    }))
  ];
  const spellResults = await Promise.allSettled(
    spellRequests.map((req) => ddbFetchJson(req.url, bearer))
  );
  const spellMap = new Map<string, CompendiumSpell>();
  for (const s of SRD_SPELLS) {
    spellMap.set(`${s.name.toLowerCase()}::${s.edition}`, { ...s });
  }
  spellResults.forEach((res, idx) => {
    if (res.status === 'fulfilled' && Array.isArray(res.value?.data)) {
      const className = spellRequests[idx].className;
      for (const sp of normalizeSpells(res.value.data, className)) {
        const key = `${sp.name.toLowerCase()}::${sp.edition}`;
        const existing = spellMap.get(key);
        if (existing) {
          if (!existing.classes.includes(className)) existing.classes.push(className);
        } else {
          spellMap.set(key, sp);
        }
      }
    }
  });

  const mergeByNameEdition = <T extends { name: string; edition?: string }>(primary: T[], fallback: T[]): T[] => {
    const seen = new Set<string>();
    const merged: T[] = [];
    for (const item of [...primary, ...fallback]) {
      const k = `${item.name.toLowerCase()}::${item.edition || ''}`;
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(item);
      }
    }
    return merged;
  };

  const species = mergeByNameEdition(ddbSpecies, SRD_SPECIES);
  const classes = mergeByNameEdition(ddbClasses, SRD_CLASSES);
  const backgrounds = mergeByNameEdition(ddbBackgrounds, SRD_BACKGROUNDS);
  const feats = mergeByNameEdition(ddbFeats, SRD_FEATS);
  const spells = Array.from(spellMap.values()).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  const items = mergeByNameEdition(ddbItems, SRD_ITEMS);

  const catalog: CompendiumCatalog = {
    syncedAt: new Date().toISOString(),
    cobaltConnected: Boolean(bearer),
    counts: {
      species: species.length,
      classes: classes.length,
      backgrounds: backgrounds.length,
      feats: feats.length,
      spells: spells.length,
      items: items.length
    },
    species,
    classes,
    backgrounds,
    feats,
    spells,
    items
  };

  // Persist to local offline SQLite DB + push to private cloud storage (never public Git!)
  saveCatalogToOfflineDb(catalog);
  const persisted = loadCatalogFromOfflineDb() || catalog;
  memoryCatalog = persisted;

  // Fire-and-await private cloud backup if configured
  await pushSnapshotToPrivateCloud();

  return persisted;
}

export function getCobaltStatus() {
  const token = getEnvCobaltToken();
  const catalog = getCachedCatalog();
  const totalSubclasses = catalog.classes.reduce((sum, c) => sum + (c.subclasses?.length || 0), 0);
  return {
    hasServerCobalt: token.length > 15,
    tokenPreview: token.length > 15 ? `${token.slice(0, 4)}...${token.slice(-4)}` : null,
    cobaltConnected: catalog.cobaltConnected,
    syncedAt: catalog.syncedAt,
    counts: {
      ...catalog.counts,
      subclasses: totalSubclasses
    },
    offlineDb: getOfflineDbDiagnostics()
  };
}
