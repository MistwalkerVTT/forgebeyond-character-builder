import type { AbilityKey, SkillKey, SpellUpcastData, StatModifier } from '../src/types/character';
import type {
  CompendiumBackground,
  CompendiumCatalog,
  CompendiumClass,
  CompendiumFeat,
  CompendiumItem,
  CompendiumMonster,
  CompendiumRule,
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
  saveCatalogToOfflineDb,
  saveRawArchive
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
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&hellip;/g, '…')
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

function mapActivationType(act?: any): string | undefined {
  if (!act?.activationType) return undefined;
  const t = Number(act.activationType);
  if (t === 1) return 'Action';
  if (t === 3) return 'Bonus Action';
  if (t === 4) return 'Reaction';
  if (t === 8) return 'Special';
  return undefined;
}

const ABILITY_SUBTYPE_MAP: Record<string, AbilityKey> = {
  'strength-score': 'str',
  'dexterity-score': 'dex',
  'constitution-score': 'con',
  'intelligence-score': 'int',
  'wisdom-score': 'wis',
  'charisma-score': 'cha',
  'strength-saving-throws': 'str',
  'dexterity-saving-throws': 'dex',
  'constitution-saving-throws': 'con',
  'intelligence-saving-throws': 'int',
  'wisdom-saving-throws': 'wis',
  'charisma-saving-throws': 'cha'
};

function normalizeDdbModifiers(rawMods: any[], sourceName: string, idPrefix: string): StatModifier[] {
  if (!Array.isArray(rawMods) || rawMods.length === 0) return [];
  const out: StatModifier[] = [];
  rawMods.forEach((m, idx) => {
    const type = String(m?.type || '').toLowerCase();
    const subType = String(m?.subType || '').toLowerCase();
    const val = typeof m?.value === 'number' ? m.value : typeof m?.fixedValue === 'number' ? m.fixedValue : 0;
    const friendly = String(m?.friendlySubtypeName || m?.subType || '').trim();
    const restriction = typeof m?.restriction === 'string' && m.restriction.trim() ? m.restriction.trim() : undefined;
    const id = `${idPrefix}-mod-${m?.id || idx}`;

    if (type === 'bonus') {
      if (subType === 'armor-class' && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'ac', value: val, restriction });
      } else if (subType === 'saving-throws' && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'allSaves', value: val, restriction });
      } else if (subType === 'initiative' && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'initiative', value: val, restriction });
      } else if (subType.includes('speed') && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'speed', value: val, restriction });
      } else if (subType === 'spell-save-dc' && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'spellSaveDc', value: val, restriction });
      } else if (subType === 'spell-attacks' && val) {
        out.push({ id, source: sourceName, kind: 'bonus', target: 'spellAttack', value: val, restriction });
      } else if (ABILITY_SUBTYPE_MAP[subType] && val) {
        const ab = ABILITY_SUBTYPE_MAP[subType];
        const target = subType.includes('saving-throw') ? (`save:${ab}` as const) : (`ability:${ab}` as const);
        out.push({ id, source: sourceName, kind: 'bonus', target, value: val, restriction });
      }
    } else if (type === 'set') {
      if (ABILITY_SUBTYPE_MAP[subType] && val > 0) {
        const ab = ABILITY_SUBTYPE_MAP[subType];
        out.push({ id, source: sourceName, kind: 'set', target: `abilitySet:${ab}`, value: val, label: friendly });
      }
    } else if (type === 'resistance' && friendly) {
      out.push({ id, source: sourceName, kind: 'resistance', target: 'resistance', value: 1, label: friendly, restriction });
    } else if (type === 'immunity' && friendly) {
      out.push({ id, source: sourceName, kind: 'immunity', target: 'immunity', value: 1, label: friendly, restriction });
    } else if (type === 'vulnerability' && friendly) {
      out.push({ id, source: sourceName, kind: 'vulnerability', target: 'vulnerability', value: 1, label: friendly, restriction });
    } else if (type === 'advantage' && friendly) {
      out.push({ id, source: sourceName, kind: 'advantage', target: 'advantage', value: 1, label: friendly, restriction });
    } else if (type === 'sense' && friendly) {
      const label = val ? `${friendly} ${val} ft.` : friendly;
      out.push({ id, source: sourceName, kind: 'sense', target: 'sense', value: val || 60, label });
    } else if (type === 'damage' && (m?.dice?.diceString || val)) {
      const dice = m?.dice?.diceString || (val ? String(val) : undefined);
      out.push({
        id,
        source: sourceName,
        kind: 'extraDamage',
        target: 'extraDamage',
        value: val,
        dice,
        damageType: friendly || 'Extra',
        restriction
      });
    }
  });
  return out;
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
    const traits: CompendiumSpecies['traits'] = Array.isArray(r.racialTraits)
      ? r.racialTraits
          .filter((t: any) => !t.definition?.hideInBuilder)
          .map((t: any) => ({
            name: t.definition?.name || 'Trait',
            snippet: stripHtml(t.definition?.snippet),
            description: stripHtml(t.definition?.description),
            activation: mapActivationType(t.definition?.activation),
            requiredLevel: typeof t.definition?.requiredLevel === 'number' ? t.definition.requiredLevel : undefined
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
      const cats: string[] = Array.isArray(f.categories) ? f.categories.map((c: any) => String(c?.name || '').toLowerCase()) : [];
      let category: CompendiumFeat['category'] = 'General';
      if (cats.some((c) => c.includes('origin'))) category = 'Origin';
      else if (cats.some((c) => c.includes('fighting style'))) category = 'Fighting Style';
      else if (cats.some((c) => c.includes('epic boon'))) category = 'Epic Boon';

      const prereqParts: string[] = Array.isArray(f.prerequisites)
        ? f.prerequisites.map((p: any) => stripHtml(p?.description || '')).filter(Boolean)
        : [];

      return {
        id: `ddb-feat-${f.id}`,
        name: f.name,
        edition,
        category,
        source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
        prerequisite: prereqParts.join('; ') || undefined,
        snippet: stripHtml(f.snippet),
        description: stripHtml(f.description),
        activation: mapActivationType(f.activation),
        isRepeatable: Boolean(f.isRepeatable),
        isLegacy: f.isLegacy === true
      };
    });
}

function extractSpellUpcastData(def: any): SpellUpcastData | undefined {
  const ahl = def?.atHigherLevels;
  const defs: any[] = Array.isArray(ahl?.higherLevelDefinitions) ? ahl.higherLevelDefinitions : [];
  const addTargets: any[] = Array.isArray(ahl?.additionalTargets) ? ahl.additionalTargets : [];
  if (defs.length === 0 && addTargets.length === 0) return undefined;

  let dicePerLevel: string | undefined;
  let flatPerLevel: number | undefined;
  let extraTargetsPerLevel: number | undefined;
  const notesByLevel: Record<number, string> = {};

  for (const d of defs) {
    const lvl = typeof d?.level === 'number' ? d.level : 1;
    if (d?.dice?.diceString && !dicePerLevel) {
      dicePerLevel = d.dice.diceString;
    } else if (typeof d?.value === 'number' && d.value > 0 && d.typeId === 15 && !extraTargetsPerLevel) {
      extraTargetsPerLevel = d.value;
    } else if (typeof d?.value === 'number' && d.value > 0 && !flatPerLevel && !dicePerLevel) {
      flatPerLevel = d.value;
    }
    if (typeof d?.details === 'string' && d.details.trim()) {
      notesByLevel[lvl] = stripHtml(d.details);
    }
  }
  if (addTargets.length > 0 && !extraTargetsPerLevel) {
    const tVal = Number(addTargets[0]?.targets || addTargets[0]?.value || 1);
    if (tVal > 0) extraTargetsPerLevel = tVal;
  }

  if (!dicePerLevel && !flatPerLevel && !extraTargetsPerLevel && Object.keys(notesByLevel).length === 0) {
    return undefined;
  }
  return {
    dicePerLevel,
    flatPerLevel,
    extraTargetsPerLevel,
    notesByLevel: Object.keys(notesByLevel).length > 0 ? notesByLevel : undefined
  };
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
      ? def.modifiers.find((m: any) => (m.type === 'damage' || m.type === 'bonus') && m.die?.diceString)
      : null;

    const cleanDesc = stripHtml(def.description);
    const level = def.level ?? 0;
    const cantripScaling = level === 0 && /5th level|11th level|17th level|cantrip upgrade/i.test(cleanDesc);
    const upcastData = level > 0 ? extractSpellUpcastData(def) : undefined;

    out.push({
      id: `ddb-spell-${def.id}`,
      name: def.name,
      level,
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
      description: cleanDesc,
      upcastData,
      cantripScaling: cantripScaling || undefined,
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

    // Extract ALL structured grantedModifiers (AC, saves, resistances, immunities, extra damage, advantage, stat sets)
    const itemId = `ddb-item-${it.id}`;
    const modifiers = normalizeDdbModifiers(it.grantedModifiers, it.name, itemId);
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
      id: itemId,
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
      modifiers: modifiers.length > 0 ? modifiers : undefined,
      source: 'D&D Beyond'
    });
  }
  return out;
}

function formatCrLabel(cr: number): string {
  if (cr === 0.125) return '1/8';
  if (cr === 0.25) return '1/4';
  if (cr === 0.5) return '1/2';
  return String(cr);
}

function splitHtmlSections(html?: string | null): { name: string; description: string }[] {
  if (!html) return [];
  const text = stripHtml(html);
  if (!text) return [];
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block) => {
    const m = block.match(/^([^.]{2,60})\.\s+([\s\S]+)$/);
    if (m) return { name: m[1].trim(), description: m[2].trim() };
    return { name: 'Feature', description: block };
  });
}

function normalizeMonsters(rawList: any[], ddbConfig: any): CompendiumMonster[] {
  const sizeMap = new Map<number, string>([
    [2, 'Tiny'],
    [3, 'Small'],
    [4, 'Medium'],
    [5, 'Large'],
    [6, 'Huge'],
    [7, 'Gargantuan']
  ]);
  const typeMap = new Map<number, string>(
    (Array.isArray(ddbConfig?.monsterTypes) ? ddbConfig.monsterTypes : []).map((t: any) => [Number(t.id), String(t.name)])
  );
  const alignMap = new Map<number, string>(
    (Array.isArray(ddbConfig?.alignments) ? ddbConfig.alignments : []).map((a: any) => [Number(a.id), String(a.name)])
  );
  const crMap = new Map<number, number>(
    (Array.isArray(ddbConfig?.challengeRatings) ? ddbConfig.challengeRatings : []).map((c: any) => [Number(c.id), Number(c.value)])
  );

  const out: CompendiumMonster[] = [];
  const seen = new Set<string>();
  for (const m of rawList) {
    if (!m?.name || !m?.id) continue;
    const id = `ddb-monster-${m.id}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const cr = crMap.get(Number(m.challengeRatingId)) ?? 0;
    const statsArr: any[] = Array.isArray(m.stats) ? m.stats : [];
    const statVal = (statId: number) => Number(statsArr.find((s) => s.statId === statId)?.value ?? 10);

    const movements: any[] = Array.isArray(m.movements) ? m.movements : [];
    const getMove = (mid: number) => movements.find((mv) => mv.movementId === mid)?.speed as number | undefined;
    const walkSpeed = getMove(1);
    const burrowSpeed = getMove(2);
    const climbSpeed = getMove(3);
    const flySpeed = getMove(4);
    const swimSpeed = getMove(5);
    const speedParts: string[] = [];
    if (walkSpeed) speedParts.push(`${walkSpeed} ft.`);
    if (swimSpeed) speedParts.push(`swim ${swimSpeed} ft.`);
    if (flySpeed) speedParts.push(`fly ${flySpeed} ft.`);
    if (climbSpeed) speedParts.push(`climb ${climbSpeed} ft.`);
    if (burrowSpeed) speedParts.push(`burrow ${burrowSpeed} ft.`);

    const edition = detectEdition(m);
    out.push({
      id,
      name: String(m.name).trim(),
      cr,
      crLabel: formatCrLabel(cr),
      size: sizeMap.get(Number(m.sizeId)) || 'Medium',
      type: typeMap.get(Number(m.typeId)) || 'Monster',
      alignment: alignMap.get(Number(m.alignmentId)),
      ac: typeof m.armorClass === 'number' ? m.armorClass : 10,
      acNotes: typeof m.armorClassDescription === 'string' ? m.armorClassDescription.trim() || undefined : undefined,
      hp: typeof m.averageHitPoints === 'number' ? m.averageHitPoints : 1,
      hitDice: m.hitPointDice?.diceString || undefined,
      speed: speedParts.join(', ') || '30 ft.',
      walkSpeed,
      swimSpeed,
      flySpeed,
      climbSpeed,
      burrowSpeed,
      abilities: {
        str: statVal(1),
        dex: statVal(2),
        con: statVal(3),
        int: statVal(4),
        wis: statVal(5),
        cha: statVal(6)
      },
      senses: stripHtml(m.sensesHtml) || undefined,
      languages: stripHtml(m.languageDescription || m.languageNote) || undefined,
      traits: splitHtmlSections(m.specialTraitsDescription),
      actions: splitHtmlSections(m.actionsDescription),
      avatarUrl: m.avatarUrl || m.basicAvatarUrl || undefined,
      edition,
      source: edition === '2024' ? 'D&D Beyond (2024)' : 'D&D Beyond (2014)',
      isLegacy: m.isLegacy === true
    });
  }
  return out.sort((a, b) => a.cr - b.cr || a.name.localeCompare(b.name));
}

function normalizeRulesFromConfig(ddbConfig: any): CompendiumRule[] {
  const out: CompendiumRule[] = [];
  if (Array.isArray(ddbConfig?.conditions)) {
    for (const c of ddbConfig.conditions) {
      if (!c?.name) continue;
      out.push({
        id: `ddb-cond-${c.id || c.name.toLowerCase().replace(/\W+/g, '-')}`,
        category: 'condition',
        name: String(c.name),
        description: stripHtml(c.description || ''),
        source: 'D&D Beyond Core Rules'
      });
    }
  }
  if (Array.isArray(ddbConfig?.weaponProperties)) {
    for (const wp of ddbConfig.weaponProperties) {
      if (!wp?.name) continue;
      out.push({
        id: `ddb-wprop-${wp.id || wp.name.toLowerCase().replace(/\W+/g, '-')}`,
        category: 'weaponProperty',
        name: String(wp.name),
        description: stripHtml(wp.description || ''),
        source: 'D&D Beyond Core Rules'
      });
    }
  }
  // Core 5e Combat Actions reference
  const coreActions: [string, string][] = [
    ['Attack', 'Make a melee or ranged attack with a weapon or Unarmed Strike.'],
    ['Dash', 'Gain extra movement for the current turn equal to your Speed after applying modifiers.'],
    ['Disengage', 'Your movement doesn\'t provoke Opportunity Attacks for the rest of the current turn.'],
    ['Dodge', 'Until the start of your next turn, attack rolls against you have Disadvantage if you can see the attacker, and you make Dexterity saving throws with Advantage.'],
    ['Help', 'Assist another creature with an ability check or distract a target within 5 feet to grant Advantage on the next attack roll.'],
    ['Hide', 'Make a Dexterity (Stealth) check to become Hidden and gain the Invisible condition while concealed.'],
    ['Influence', 'Make a Charisma (Deception, Intimidation, Performance, or Persuasion) or Wisdom (Animal Handling) check to alter a creature\'s attitude.'],
    ['Magic', 'Cast a spell, use a magic item, or activate a magical feature that requires the Magic action.'],
    ['Ready', 'Prepare an action to trigger as your Reaction when a specified circumstance occurs before your next turn.'],
    ['Search', 'Make a Wisdom (Insight, Medicine, Perception, or Survival) check to discern something not obvious.'],
    ['Study', 'Make an Intelligence (Arcana, History, Investigation, Nature, or Religion) check to recall or deduce lore.'],
    ['Utilize', 'Use a nonmagical object or interact with a second object during your turn.']
  ];
  for (const [name, desc] of coreActions) {
    out.push({
      id: `srd-action-${name.toLowerCase()}`,
      category: 'action',
      name,
      description: desc,
      source: 'D&D 5e Core Rules'
    });
  }
  return out;
}

async function harvestAllMonsters(bearer: string | null, onProgress?: (fetched: number, total: number) => void): Promise<any[]> {
  const PAGE_SIZE = 100;
  const firstUrl = `https://monster-service.dndbeyond.com/v1/Monster?skip=0&take=${PAGE_SIZE}&showLegacy=true`;
  const firstPage = await ddbFetchJson(firstUrl, bearer);
  const firstItems: any[] = Array.isArray(firstPage?.data) ? firstPage.data : [];
  const total: number = Number(firstPage?.pagination?.total || firstItems.length);
  const all: any[] = [...firstItems];
  onProgress?.(all.length, total);

  const skips: number[] = [];
  for (let skip = PAGE_SIZE; skip < total; skip += PAGE_SIZE) {
    skips.push(skip);
  }

  // Polite batched concurrency (6 pages at a time)
  const BATCH = 6;
  for (let i = 0; i < skips.length; i += BATCH) {
    const batch = skips.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((skip) =>
        ddbFetchJson(`https://monster-service.dndbeyond.com/v1/Monster?skip=${skip}&take=${PAGE_SIZE}&showLegacy=true`, bearer)
      )
    );
    for (const r of results) {
      if (r.status === 'fulfilled' && Array.isArray(r.value?.data)) {
        all.push(...r.value.data);
      }
    }
    onProgress?.(all.length, total);
  }
  return all;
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
      items: SRD_ITEMS.length,
      monsters: 0,
      rules: 0
    },
    species: SRD_SPECIES,
    classes: SRD_CLASSES,
    backgrounds: SRD_BACKGROUNDS,
    feats: SRD_FEATS,
    spells: SRD_SPELLS,
    items: SRD_ITEMS,
    monsters: [],
    rules: []
  };
}

let memoryCatalog: CompendiumCatalog | null = null;

// Startup hydration: Offline SQLite -> Private Cloud Storage -> SRD fallback
// Works 100% independently even if CobaltSession cookie has expired!
export async function initCompendiumStore(): Promise<CompendiumCatalog> {
  const localDb = loadCatalogFromOfflineDb();
  if (localDb && localDb.counts.items > SRD_ITEMS.length) {
    memoryCatalog = enrichCatalogWithSrdSubclasses(localDb);
    console.log(
      `[CompendiumStore] Loaded offline SQLite DB: ${memoryCatalog.counts.species} species, ${memoryCatalog.counts.classes} classes, ${memoryCatalog.counts.backgrounds} backgrounds, ${memoryCatalog.counts.feats} feats, ${memoryCatalog.counts.spells} spells, ${memoryCatalog.counts.items} items.`
    );
    return memoryCatalog;
  }

  const hydrated = await hydrateFromPrivateCloud();
  if (hydrated) {
    memoryCatalog = enrichCatalogWithSrdSubclasses(hydrated);
    return memoryCatalog;
  }

  if (localDb) {
    memoryCatalog = enrichCatalogWithSrdSubclasses(localDb);
    return memoryCatalog;
  }

  memoryCatalog = buildSrdOnlyCatalog();
  return memoryCatalog;
}

const LEGACY_2014_SUBCLASS_EXTRAS: Record<string, { name: string; description: string; snippet: string }[]> = {
  barbarian: [
    { name: 'Path of the Totem Warrior', description: 'Draws on spirit animals (Bear, Eagle, Wolf) during Rage.', snippet: 'Totem Spirit grants Bear/Eagle/Wolf Rage powers.' }
  ],
  cleric: [
    { name: 'Knowledge Domain', description: 'Devoted to learning, lore, and arcane insight.', snippet: 'Double proficiency in 2 knowledge skills & Channel Divinity: Knowledge of the Ages.' },
    { name: 'Nature Domain', description: 'Guardians of the natural world wielding Heavy Armor and Druid cantrips.', snippet: 'Bonus Druid cantrip & Heavy Armor proficiency.' },
    { name: 'Tempest Domain', description: 'Masters of storm, lightning, and thunder with Destructive Wrath.', snippet: 'Maximize Lightning or Thunder damage via Channel Divinity.' }
  ],
  druid: [
    { name: 'Circle of Spores', description: 'Channels fungal spores for Halo of Spores and Symbiotic Entity Temp HP.', snippet: 'Symbiotic Entity grants Temp HP & extra necrotic melee damage.' }
  ],
  monk: [
    { name: 'Way of the Open Hand', description: 'Classic 2014 master of unarmed Flurry of Blows techniques.', snippet: 'Knock Prone, Push 15 ft., or deny Reactions with Flurry of Blows.' },
    { name: 'Way of Shadow', description: 'Classic 2014 stealth ninja wielding Shadow Arts.', snippet: 'Cast Darkness, Darkvision, Pass without Trace, or Silence for 2 Ki.' },
    { name: 'Way of the Four Elements', description: 'Channels elemental Ki disciplines.', snippet: 'Spend Ki to cast elemental disciplines.' }
  ],
  wizard: [
    { name: 'School of Abjuration', description: 'Classic 2014 Abjuration specialist with Arcane Ward.', snippet: 'Arcane Ward absorbs damage (2 × Wizard lvl + INT).' },
    { name: 'School of Divination', description: 'Classic 2014 Divination specialist with Portent.', snippet: 'Roll 2d20 after Long Rest and replace visible d20 rolls.' },
    { name: 'School of Evocation', description: 'Classic 2014 Evocation specialist with Sculpt Spells.', snippet: 'Protect allies from your Evocation area spells.' },
    { name: 'School of Illusion', description: 'Classic 2014 Illusion specialist with Improved Minor Illusion.', snippet: 'Minor Illusion produces both sound and image.' },
    { name: 'School of Necromancy', description: 'Classic 2014 Necromancy specialist with Grim Harvest.', snippet: 'Regain HP when killing foes with spells.' }
  ]
};

function enrichCatalogWithSrdSubclasses(catalog: CompendiumCatalog): CompendiumCatalog {
  const srdByLower = new Map<string, CompendiumClass>();
  for (const sc of SRD_CLASSES) {
    srdByLower.set(sc.name.toLowerCase(), sc);
  }
  const enrichedClasses = catalog.classes.map((cls) => {
    const lowName = cls.name.toLowerCase();
    const srd = srdByLower.get(lowName);
    let nextCls = cls;

    // 2014 Legacy subclass unlock levels: Level 1 (Cleric, Sorcerer, Warlock), Level 2 (Druid, Wizard)
    if (cls.edition !== '2024') {
      if (lowName === 'cleric' || lowName === 'sorcerer' || lowName === 'warlock') {
        nextCls = { ...nextCls, subclassLevel: 1 };
      } else if (lowName === 'druid' || lowName === 'wizard') {
        nextCls = { ...nextCls, subclassLevel: 2 };
      }
    }

    if (!srd) return nextCls;

    // For 2014 Legacy Monk & Wizard, prefer classic 2014 naming over 2024 names;
    // for all classes, merge SRD + classic 2014 subclasses cleanly without duplicates.
    const existing = nextCls.subclasses || [];
    const seen = new Set(existing.map((s) => s.name.toLowerCase().trim()));
    const useLegacyOnly = cls.edition !== '2024' && (lowName === 'monk' || lowName === 'wizard');
    const srdPool = useLegacyOnly
      ? []
      : (srd.subclasses || []).map((s) => ({ ...s, classId: nextCls.id }));
    const legacyExtras =
      cls.edition !== '2024' && LEGACY_2014_SUBCLASS_EXTRAS[lowName]
        ? LEGACY_2014_SUBCLASS_EXTRAS[lowName].map((e) => ({
            id: `sub-2014-${lowName}-${e.name.toLowerCase().replace(/\W+/g, '-')}`,
            classId: nextCls.id,
            name: e.name,
            edition: '2014' as const,
            source: 'PHB (2014)',
            description: e.description,
            features: [{ name: e.name, level: nextCls.subclassLevel || 3, snippet: e.snippet, description: e.description }]
          }))
        : [];

    const added = [...srdPool, ...legacyExtras].filter((s) => {
      const k = s.name.toLowerCase().trim();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    if (added.length > 0) {
      nextCls = {
        ...nextCls,
        subclasses: [...existing, ...added].sort((a, b) => a.name.localeCompare(b.name))
      };
    }

    // Replace generic 4-skill fallback (e.g. Artificer / Blood Hunter) with proper SRD skillChoices
    if ((!nextCls.skillChoices || nextCls.skillChoices.length <= 4) && srd.skillChoices.length > 4) {
      nextCls = {
        ...nextCls,
        skillChoices: srd.skillChoices,
        skillCount: srd.skillCount || nextCls.skillCount
      };
    }

    return nextCls;
  });
  return { ...catalog, classes: enrichedClasses };
}

export function getCachedCatalog(): CompendiumCatalog {
  if (memoryCatalog) return memoryCatalog;
  const localDb = loadCatalogFromOfflineDb();
  if (localDb) {
    memoryCatalog = enrichCatalogWithSrdSubclasses(localDb);
    return memoryCatalog;
  }
  memoryCatalog = buildSrdOnlyCatalog();
  return memoryCatalog;
}

export interface SyncOptions {
  includeMonsters?: boolean;
  saveRaw?: boolean;
  reserveDir?: string;
  skipPrivateCloudPush?: boolean;
  onProgress?: (msg: string) => void;
}

export async function syncCatalogFromDdb(userCobaltToken?: string, options: SyncOptions = {}): Promise<CompendiumCatalog> {
  const {
    includeMonsters = true,
    saveRaw = false,
    reserveDir,
    skipPrivateCloudPush = false,
    onProgress
  } = options;
  const bearer = await exchangeCobaltForBearer(userCobaltToken);
  onProgress?.(`Auth token exchanged (Cobalt connected: ${Boolean(bearer)})`);

  const [racesRes, classesRes, backgroundsRes, featsRes, itemsRes, configRes] = await Promise.allSettled([
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/races?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/classes?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/backgrounds?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/feats?showLegacy=true', bearer),
    ddbFetchJson('https://character-service.dndbeyond.com/character/v5/game-data/items?showLegacy=true', bearer),
    ddbFetchJson('https://www.dndbeyond.com/api/config/json', null)
  ]);

  const ddbConfig = configRes.status === 'fulfilled' ? configRes.value : {};
  const rawClasses: any[] = classesRes.status === 'fulfilled' && Array.isArray(classesRes.value?.data)
    ? classesRes.value.data
    : [];

  // Deep harvest ALL subclasses for every 2024 & 2014 class ID!
  // Check both embedded parentClassId entries in rawClasses AND the /subclasses?classId= endpoint.
  const subclassesByRawId = new Map<number, CompendiumSubclass[]>();
  const rawSubclassesDump: Record<string, any[]> = {};

  const embeddedSubs = rawClasses.filter((c) => c?.parentClassId);
  for (const sc of embeddedSubs) {
    const pid = Number(sc.parentClassId);
    const list = rawSubclassesDump[String(pid)] || [];
    list.push(sc);
    rawSubclassesDump[String(pid)] = list;
  }
  for (const [pidStr, list] of Object.entries(rawSubclassesDump)) {
    const pid = Number(pidStr);
    subclassesByRawId.set(pid, normalizeSubclasses(list, `ddb-class-${pid}`));
  }

  const classIdsToHarvest = rawClasses.filter((c) => c?.id && !c.parentClassId).map((c) => Number(c.id));
  const subResults = await Promise.allSettled(
    classIdsToHarvest.map((cid) =>
      ddbFetchJson(`https://character-service.dndbeyond.com/character/v5/game-data/subclasses?classId=${cid}&showLegacy=true`, bearer)
    )
  );
  subResults.forEach((res, idx) => {
    const cid = classIdsToHarvest[idx];
    if (res.status === 'fulfilled' && Array.isArray(res.value?.data) && res.value.data.length > 0) {
      rawSubclassesDump[String(cid)] = [...(rawSubclassesDump[String(cid)] || []), ...res.value.data];
      const existing = subclassesByRawId.get(cid) || [];
      const merged = [...existing, ...normalizeSubclasses(res.value.data, `ddb-class-${cid}`)];
      subclassesByRawId.set(cid, merged);
    }
  });

  const rawRaces = racesRes.status === 'fulfilled' && Array.isArray(racesRes.value?.data) ? racesRes.value.data : [];
  const rawBackgrounds = backgroundsRes.status === 'fulfilled' && Array.isArray(backgroundsRes.value?.data) ? backgroundsRes.value.data : [];
  const rawFeats = featsRes.status === 'fulfilled' && Array.isArray(featsRes.value?.data) ? featsRes.value.data : [];
  const rawItems = itemsRes.status === 'fulfilled' && Array.isArray(itemsRes.value?.data) ? itemsRes.value.data : [];

  const ddbSpecies = normalizeSpecies(rawRaces);
  const ddbClasses = normalizeClasses(rawClasses, subclassesByRawId);
  const ddbBackgrounds = normalizeBackgrounds(rawBackgrounds);
  const ddbFeats = normalizeFeats(rawFeats);
  const ddbItems = normalizeItems(rawItems);
  const rules = normalizeRulesFromConfig(ddbConfig);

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
  const rawSpellsDump: Record<string, any[]> = {};
  const spellMap = new Map<string, CompendiumSpell>();
  for (const s of SRD_SPELLS) {
    spellMap.set(`${s.name.toLowerCase()}::${s.edition}`, { ...s });
  }
  spellResults.forEach((res, idx) => {
    if (res.status === 'fulfilled' && Array.isArray(res.value?.data)) {
      const className = spellRequests[idx].className;
      rawSpellsDump[`${className}_${idx}`] = res.value.data;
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

  // Harvest full Bestiary / Monsters
  let rawMonsters: any[] = [];
  let monsters: CompendiumMonster[] = [];
  if (includeMonsters) {
    try {
      rawMonsters = await harvestAllMonsters(bearer, (fetched, total) => {
        if (fetched === total || fetched % 1000 === 0) {
          onProgress?.(`Harvested ${fetched} / ${total} monsters...`);
        }
      });
      monsters = normalizeMonsters(rawMonsters, ddbConfig);
    } catch (err: any) {
      console.warn('[CobaltSync] Monster harvest warning:', err?.message || err);
    }
  }

  // Save raw unmodified D&D Beyond JSON payloads when archiving to offline reserve
  if (saveRaw) {
    saveRawArchive('races', rawRaces, reserveDir);
    saveRawArchive('classes', rawClasses, reserveDir);
    saveRawArchive('subclasses', rawSubclassesDump, reserveDir);
    saveRawArchive('backgrounds', rawBackgrounds, reserveDir);
    saveRawArchive('feats', rawFeats, reserveDir);
    saveRawArchive('spells', rawSpellsDump, reserveDir);
    saveRawArchive('items', rawItems, reserveDir);
    if (rawMonsters.length > 0) saveRawArchive('monsters', rawMonsters, reserveDir);
    saveRawArchive('config_rules', ddbConfig, reserveDir);
  }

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
      items: items.length,
      monsters: monsters.length,
      rules: rules.length
    },
    species,
    classes,
    backgrounds,
    feats,
    spells,
    items,
    monsters,
    rules
  };

  // Persist to local offline SQLite DB + gzipped snapshot (merge-only, never deletes!)
  saveCatalogToOfflineDb(catalog, reserveDir);
  const persisted = loadCatalogFromOfflineDb(reserveDir) || catalog;
  memoryCatalog = persisted;

  // Fire-and-await private cloud backup if configured
  if (!skipPrivateCloudPush) {
    await pushSnapshotToPrivateCloud(reserveDir);
  }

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
