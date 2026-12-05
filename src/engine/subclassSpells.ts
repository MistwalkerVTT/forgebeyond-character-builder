import { v4 as uuidv4 } from 'uuid';
import type { CharacterSheetData, CharacterSpell } from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';

// Subclass Always-Prepared Spell Tables: subclassNeedle -> { minClassLevel -> spellNames[] }
const SUBCLASS_ALWAYS_PREPARED_SPELLS: Record<string, Record<number, string[]>> = {
  // 2024 Circle of the Land Terrains
  'arid': {
    3: ['Blur', 'Burning Hands', 'Fire Bolt'],
    5: ['Fireball'],
    7: ['Blight'],
    9: ['Wall of Stone']
  },
  'polar': {
    3: ['Fog Cloud', 'Hold Person', 'Ray of Frost'],
    5: ['Sleet Storm'],
    7: ['Ice Storm'],
    9: ['Cone of Cold']
  },
  'temperate': {
    3: ['Misty Step', 'Shocking Grasp', 'Sleep'],
    5: ['Lightning Bolt'],
    7: ['Freedom of Movement'],
    9: ['Tree Stride']
  },
  'tropical': {
    3: ['Acid Splash', 'Ray of Sickness', 'Web'],
    5: ['Stinking Cloud'],
    7: ['Polymorph'],
    9: ['Insect Plague']
  },
  // 2014 Circle of the Land Terrains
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
  },
  'oath of glory': {
    3: ['Guiding Bolt', 'Heroism'],
    5: ['Enhance Ability', 'Magic Weapon'],
    9: ['Haste', 'Protection from Energy'],
    13: ['Compulsion', 'Freedom of Movement'],
    17: ['Commune', 'Flame Strike']
  },
  'circle of the sea': {
    3: ['Fog Cloud', 'Gust of Wind', 'Ray of Frost', 'Shatter', 'Thunderwave'],
    5: ['Lightning Bolt', 'Water Breathing'],
    7: ['Control Water', 'Ice Storm'],
    9: ['Conjure Elemental', 'Hold Monster']
  },
  'circle of the stars': {
    3: ['Guidance', 'Guiding Bolt']
  },
  'archfey': {
    3: ['Calm Emotions', 'Faerie Fire', 'Misty Step', 'Phantasmal Force', 'Sleep'],
    5: ['Blink', 'Plant Growth'],
    7: ['Dominate Beast', 'Greater Invisibility'],
    9: ['Dominate Person', 'Seeming']
  },
  'celestial': {
    3: ['Aid', 'Cure Wounds', 'Guiding Bolt', 'Lesser Restoration', 'Light', 'Sacred Flame'],
    5: ['Daylight', 'Revivify'],
    7: ['Guardian of Faith', 'Wall of Fire'],
    9: ['Greater Restoration', 'Summon Celestial']
  },
  'fiend': {
    3: ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion'],
    5: ['Fireball', 'Stinking Cloud'],
    7: ['Fire Shield', 'Wall of Fire'],
    9: ['Geas', 'Insect Plague']
  },
  'great old one': {
    3: ['Detect Thoughts', 'Dissonant Whispers', 'Phantasmal Force', 'Tasha\'s Hideous Laughter'],
    5: ['Clairvoyance', 'Hunger of Hadar'],
    7: ['Confusion', 'Summon Aberration'],
    9: ['Modify Memory', 'Telekinesis']
  },
  'aberrant': {
    3: ['Arms of Hadar', 'Calm Emotions', 'Detect Thoughts', 'Dissonant Whispers', 'Mind Sliver'],
    5: ['Hunger of Hadar', 'Sending'],
    7: ['Evard\'s Black Tentacles', 'Summon Aberration'],
    9: ['Rary\'s Telepathic Bond', 'Telekinesis']
  },
  'clockwork': {
    3: ['Aid', 'Alarm', 'Lesser Restoration', 'Protection from Evil and Good'],
    5: ['Dispel Magic', 'Protection from Energy'],
    7: ['Freedom of Movement', 'Summon Construct'],
    9: ['Greater Restoration', 'Wall of Force']
  },
  'alchemist': {
    3: ['Healing Word', 'Ray of Sickness'],
    5: ['Flaming Sphere', 'Melf\'s Acid Arrow'],
    9: ['Gaseous Form', 'Mass Healing Word'],
    13: ['Blight', 'Death Ward'],
    17: ['Cloudkill', 'Raise Dead']
  },
  'armorer': {
    3: ['Magic Missile', 'Thunderwave'],
    5: ['Mirror Image', 'Shatter'],
    9: ['Hypnotic Pattern', 'Lightning Bolt'],
    13: ['Fire Shield', 'Greater Invisibility'],
    17: ['Passwall', 'Wall of Force']
  },
  'artillerist': {
    3: ['Shield', 'Thunderwave'],
    5: ['Scorching Ray', 'Shatter'],
    9: ['Fireball', 'Wind Wall'],
    13: ['Ice Storm', 'Wall of Fire'],
    17: ['Cone of Cold', 'Wall of Force']
  },
  'battle smith': {
    3: ['Heroism', 'Shield'],
    5: ['Branding Smite', 'Warding Bond'],
    9: ['Aura of Vitality', 'Conjure Barrage'],
    13: ['Aura of Purity', 'Fire Shield'],
    17: ['Banishing Smite', 'Mass Cure Wounds']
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
