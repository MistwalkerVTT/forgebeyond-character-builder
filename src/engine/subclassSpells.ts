import { v4 as uuidv4 } from 'uuid';
import type { CharacterSheetData, CharacterSpell } from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';

// Subclass Always-Prepared Spell Tables: subclassNeedle -> { minClassLevel -> spellNames[] }
const SUBCLASS_ALWAYS_PREPARED_SPELLS: Record<string, Record<number, string[]>> = {
  'coast': {
    3: ['Mirror Image', 'Misty Step'],
    5: ['Water Breathing', 'Water Walk'],
    7: ['Control Water', 'Freedom of Movement'],
    9: ['Conjure Elemental', 'Scrying']
  },
  'arctic': {
    3: ['Hold Person', 'Spike Growth'],
    5: ['Sleet Storm', 'Slow'],
    7: ['Freedom of Movement', 'Ice Storm'],
    9: ['Commune with Nature', 'Cone of Cold']
  },
  'desert': {
    3: ['Blur', 'Silence'],
    5: ['Create Food and Water', 'Protection from Energy'],
    7: ['Blight', 'Hallucinatory Terrain'],
    9: ['Insect Plague', 'Wall of Stone']
  },
  'forest': {
    3: ['Barkskin', 'Spider Climb'],
    5: ['Call Lightning', 'Plant Growth'],
    7: ['Divination', 'Freedom of Movement'],
    9: ['Commune with Nature', 'Tree Stride']
  },
  'grassland': {
    3: ['Invisibility', 'Pass without Trace'],
    5: ['Daylight', 'Haste'],
    7: ['Divination', 'Freedom of Movement'],
    9: ['Dream', 'Insect Plague']
  },
  'mountain': {
    3: ['Spider Climb', 'Spike Growth'],
    5: ['Lightning Bolt', 'Meld into Stone'],
    7: ['Stone Shape', 'Stoneskin'],
    9: ['Passwall', 'Wall of Stone']
  },
  'swamp': {
    3: ['Darkness', 'Melf\'s Acid Arrow'],
    5: ['Water Walk', 'Stinking Cloud'],
    7: ['Freedom of Movement', 'Locate Creature'],
    9: ['Insect Plague', 'Scrying']
  },
  'underdark': {
    3: ['Spider Climb', 'Web'],
    5: ['Gaseous Form', 'Stinking Cloud'],
    7: ['Greater Invisibility', 'Stone Shape'],
    9: ['Cloudkill', 'Insect Plague']
  },
  'life domain': {
    1: ['Bless', 'Cure Wounds'],
    3: ['Lesser Restoration', 'Spiritual Weapon'],
    5: ['Beacon of Hope', 'Revivify'],
    7: ['Death Ward', 'Guardian of Faith'],
    9: ['Mass Cure Wounds', 'Raise Dead']
  },
  'light domain': {
    1: ['Burning Hands', 'Faerie Fire'],
    3: ['Flaming Sphere', 'Scorching Ray'],
    5: ['Daylight', 'Fireball'],
    7: ['Guardian of Faith', 'Wall of Fire'],
    9: ['Flame Strike', 'Scrying']
  },
  'tempest domain': {
    1: ['Fog Cloud', 'Thunderwave'],
    3: ['Gust of Wind', 'Shatter'],
    5: ['Call Lightning', 'Sleet Storm'],
    7: ['Control Water', 'Ice Storm'],
    9: ['Destructive Wave', 'Insect Plague']
  },
  'trickery domain': {
    1: ['Charm Person', 'Disguise Self'],
    3: ['Mirror Image', 'Pass without Trace'],
    5: ['Blink', 'Dispel Magic'],
    7: ['Dimension Door', 'Polymorph'],
    9: ['Dominate Person', 'Modify Memory']
  },
  'war domain': {
    1: ['Divine Favor', 'Shield of Faith'],
    3: ['Magic Weapon', 'Spiritual Weapon'],
    5: ['Crusader\'s Mantle', 'Spirit Guardians'],
    7: ['Freedom of Movement', 'Stoneskin'],
    9: ['Flame Strike', 'Hold Monster']
  },
  'oath of devotion': {
    3: ['Protection from Evil and Good', 'Sanctuary'],
    5: ['Lesser Restoration', 'Zone of Truth'],
    9: ['Beacon of Hope', 'Dispel Magic'],
    13: ['Freedom of Movement', 'Guardian of Faith'],
    17: ['Commune', 'Flame Strike']
  },
  'oath of vengeance': {
    3: ['Bane', 'Hunter\'s Mark'],
    5: ['Hold Person', 'Misty Step'],
    9: ['Haste', 'Protection from Energy'],
    13: ['Banishment', 'Dimension Door'],
    17: ['Hold Monster', 'Scrying']
  },
  'oath of the ancients': {
    3: ['Ensnaring Strike', 'Speak with Animals'],
    5: ['Moonbeam', 'Misty Step'],
    9: ['Plant Growth', 'Protection from Energy'],
    13: ['Ice Storm', 'Stoneskin'],
    17: ['Commune with Nature', 'Tree Stride']
  },
  'gloom stalker': {
    3: ['Disguise Self'],
    5: ['Rope Trick'],
    9: ['Fear'],
    13: ['Greater Invisibility'],
    17: ['Seeming']
  },
  'fey wanderer': {
    3: ['Charm Person'],
    5: ['Misty Step'],
    9: ['Dispel Magic'],
    13: ['Dimension Door'],
    17: ['Mislead']
  }
};

export function getUnlockedSubclassSpells(subclassName: string | undefined, classLevel: number): string[] {
  if (!subclassName) return [];
  const lower = subclassName.toLowerCase();
  const names: string[] = [];
  for (const [needle, table] of Object.entries(SUBCLASS_ALWAYS_PREPARED_SPELLS)) {
    if (lower.includes(needle)) {
      for (const [minLvlStr, spNames] of Object.entries(table)) {
        if (classLevel >= Number(minLvlStr)) {
          names.push(...spNames);
        }
      }
      break;
    }
  }
  return names;
}

/**
 * Automatically attaches any unlocked Always-Prepared subclass spells from the catalog
 * without duplicating spells already on the character or counting against the prepared cap.
 */
export function syncSubclassAlwaysPreparedSpells(
  character: CharacterSheetData,
  catalog: CompendiumCatalog
): CharacterSpell[] {
  const nextSpells = [...character.spells];

  // Collect all currently unlocked subclass always-prepared spell names across active classes
  const allUnlockedLower = new Set<string>();
  const unlockedByClass: { cls: CharacterSheetData['classes'][number]; names: string[] }[] = [];
  for (const cls of character.classes) {
    const terrainChoice = cls.featureChoices?.['land-terrain'];
    const lookupName =
      typeof terrainChoice === 'string' && terrainChoice
        ? `${cls.subclassName || ''} ${terrainChoice}`
        : cls.subclassName;
    const unlockedNames = getUnlockedSubclassSpells(lookupName, cls.level);
    unlockedNames.forEach((n) => allUnlockedLower.add(n.toLowerCase()));
    unlockedByClass.push({ cls, names: unlockedNames });
  }

  // Prune stale alwaysPrepared spells whose class/subclass was removed or changed
  const prunedSpells = nextSpells.filter(
    (sp) => !sp.alwaysPrepared || allUnlockedLower.has(sp.name.toLowerCase())
  );

  for (const { cls, names: unlockedNames } of unlockedByClass) {
    for (const spName of unlockedNames) {
      const existing = prunedSpells.find((x) => x.name.toLowerCase() === spName.toLowerCase());
      if (existing) {
        if (!existing.alwaysPrepared) {
          existing.alwaysPrepared = true;
          existing.prepared = true;
        }
        continue;
      }
      const catSp =
        catalog.spells.find((s) => s.name.toLowerCase() === spName.toLowerCase() && s.edition === cls.edition) ||
        catalog.spells.find((s) => s.name.toLowerCase() === spName.toLowerCase());
      if (catSp) {
        prunedSpells.push({
          id: uuidv4(),
          compendiumId: catSp.id,
          name: catSp.name,
          level: catSp.level,
          school: catSp.school,
          castingTime: catSp.castingTime,
          range: catSp.range,
          components: catSp.components,
          duration: catSp.duration,
          concentration: catSp.concentration,
          ritual: catSp.ritual,
          description: catSp.description,
          higherLevels: catSp.higherLevels,
          upcastData: catSp.upcastData,
          cantripScaling: catSp.cantripScaling,
          damageDice: catSp.damageDice,
          damageType: catSp.damageType,
          saveAbility: catSp.saveAbility,
          isAttack: catSp.isAttack,
          prepared: true,
          alwaysPrepared: true,
          sourceClass: cls.subclassName || cls.className
        });
      }
    }
  }

  return prunedSpells;
}
