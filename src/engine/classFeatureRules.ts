import type { CharacterSheetData, ResourceTracker } from '../types/character';
import type { ComputedCharacter } from './characterCalculator';

/**
 * Computes standard 5e (2014 & 2024) class & subclass limited-use resources
 * with exact level-scaled max uses, activation types, and Short/Long Rest reset rules.
 */
export function getAutoResourcesForCharacter(
  character: CharacterSheetData,
  computed: ComputedCharacter
): ResourceTracker[] {
  const out: ResourceTracker[] = [];

  for (const cls of character.classes) {
    const name = cls.className.toLowerCase();
    const sub = (cls.subclassName || '').toLowerCase();
    const lvl = cls.level;
    const is2024 = cls.edition === '2024';

    if (name.includes('druid')) {
      if (lvl >= 2) {
        const maxUses = is2024 ? (lvl >= 17 ? 4 : lvl >= 6 ? 3 : 2) : 2;
        out.push({
          id: `auto-${cls.id}-wildshape`,
          name: 'Wild Shape',
          source: `${cls.className} (Lvl ${lvl})`,
          max: maxUses,
          used: 0,
          resetOn: 'short',
          activationType: is2024 ? 'bonus' : 'action',
          description: `Transform into a beast form (up to CR ${lvl >= 8 ? '1' : lvl >= 4 ? '1/2' : '1/4'}).`
        });
      }
      if (sub.includes('land') && lvl >= 2) {
        out.push({
          id: `auto-${cls.id}-natural-recovery`,
          name: 'Natural Recovery',
          source: cls.subclassName || 'Circle of the Land',
          max: 1,
          used: 0,
          resetOn: 'long',
          activationType: 'special',
          description: `During a Short Rest, recover spell slots with combined level ≤ ${Math.ceil(lvl / 2)}.`
        });
      }
    }

    if (name.includes('fighter')) {
      out.push({
        id: `auto-${cls.id}-second-wind`,
        name: 'Second Wind',
        source: `${cls.className} (Lvl ${lvl})`,
        max: is2024 ? (lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2) : 1,
        used: 0,
        resetOn: 'short',
        activationType: 'bonus',
        description: `Regain 1d10 + ${lvl} HP as a Bonus Action.`
      });
      if (lvl >= 2) {
        out.push({
          id: `auto-${cls.id}-action-surge`,
          name: 'Action Surge',
          source: `${cls.className} (Lvl ${lvl})`,
          max: lvl >= 17 ? 2 : 1,
          used: 0,
          resetOn: 'short',
          activationType: 'special',
          description: 'Take one additional Action on your turn.'
        });
      }
      if (lvl >= 9) {
        out.push({
          id: `auto-${cls.id}-indomitable`,
          name: 'Indomitable',
          source: `${cls.className} (Lvl ${lvl})`,
          max: lvl >= 17 ? 3 : lvl >= 13 ? 2 : 1,
          used: 0,
          resetOn: 'long',
          activationType: 'special',
          description: 'Reroll a failed saving throw.'
        });
      }
    }

    if (name.includes('barbarian')) {
      const rages = lvl >= 17 ? 6 : lvl >= 12 ? 5 : lvl >= 6 ? 4 : lvl >= 3 ? 3 : 2;
      out.push({
        id: `auto-${cls.id}-rage`,
        name: 'Rage',
        source: `${cls.className} (Lvl ${lvl})`,
        max: rages,
        used: 0,
        resetOn: 'long',
        activationType: 'bonus',
        description: 'Resistance to Bludgeoning, Piercing, and Slashing damage; bonus melee damage.'
      });
    }

    if (name.includes('cleric') && lvl >= 2) {
      const cd = is2024 ? (lvl >= 18 ? 4 : lvl >= 6 ? 3 : 2) : lvl >= 18 ? 3 : lvl >= 6 ? 2 : 1;
      out.push({
        id: `auto-${cls.id}-channel-divinity`,
        name: 'Channel Divinity',
        source: `${cls.className} (Lvl ${lvl})`,
        max: cd,
        used: 0,
        resetOn: 'short',
        activationType: 'action',
        description: 'Channel divine energy for Turn Undead or Domain effects.'
      });
    }

    if (name.includes('paladin')) {
      out.push({
        id: `auto-${cls.id}-lay-on-hands`,
        name: 'Lay on Hands (HP Pool)',
        source: `${cls.className} (Lvl ${lvl})`,
        max: lvl * 5,
        used: 0,
        resetOn: 'long',
        activationType: is2024 ? 'bonus' : 'action',
        description: `Restore up to ${lvl * 5} HP total from your healing pool.`
      });
      if (lvl >= 3) {
        out.push({
          id: `auto-${cls.id}-channel-divinity`,
          name: 'Channel Divinity',
          source: `${cls.className} (Lvl ${lvl})`,
          max: is2024 ? (lvl >= 11 ? 3 : 2) : 1,
          used: 0,
          resetOn: 'short',
          activationType: 'action',
          description: 'Invoke your Sacred Oath Channel Divinity.'
        });
      }
    }

    if (name.includes('bard')) {
      const maxInsp = Math.max(1, computed.abilities.cha.modifier);
      out.push({
        id: `auto-${cls.id}-bardic-inspiration`,
        name: 'Bardic Inspiration',
        source: `${cls.className} (Lvl ${lvl})`,
        max: maxInsp,
        used: 0,
        resetOn: lvl >= 5 ? 'short' : 'long',
        activationType: 'bonus',
        description: `Grant an ally a d${lvl >= 15 ? 12 : lvl >= 10 ? 10 : lvl >= 5 ? 8 : 6} Bardic Inspiration die.`
      });
    }

    if (name.includes('monk') && lvl >= 2) {
      out.push({
        id: `auto-${cls.id}-focus-points`,
        name: is2024 ? 'Focus Points' : 'Ki Points',
        source: `${cls.className} (Lvl ${lvl})`,
        max: lvl,
        used: 0,
        resetOn: 'short',
        activationType: 'bonus',
        description: 'Spend for Flurry of Blows, Patient Defense, or Step of the Wind.'
      });
    }

    if (name.includes('sorcerer') && lvl >= 2) {
      out.push({
        id: `auto-${cls.id}-sorcery-points`,
        name: 'Sorcery Points',
        source: `${cls.className} (Lvl ${lvl})`,
        max: lvl,
        used: 0,
        resetOn: 'long',
        activationType: 'bonus',
        description: 'Fuel Metamagic options or convert into spell slots.'
      });
    }

    if (name.includes('wizard')) {
      out.push({
        id: `auto-${cls.id}-arcane-recovery`,
        name: 'Arcane Recovery',
        source: `${cls.className} (Lvl ${lvl})`,
        max: 1,
        used: 0,
        resetOn: 'long',
        activationType: 'special',
        description: `During a Short Rest, recover spell slots with combined level ≤ ${Math.ceil(lvl / 2)}.`
      });
    }

    if (name.includes('artificer') && lvl >= 7) {
      out.push({
        id: `auto-${cls.id}-flash-of-genius`,
        name: 'Flash of Genius',
        source: `${cls.className} (Lvl ${lvl})`,
        max: Math.max(1, computed.abilities.int.modifier),
        used: 0,
        resetOn: 'long',
        activationType: 'reaction',
        description: `Reaction: add +${Math.max(1, computed.abilities.int.modifier)} (INT) to an ability check or saving throw.`
      });
    }

    if (name.includes('blood hunter')) {
      const maledictUses = lvl >= 17 ? 4 : lvl >= 13 ? 3 : lvl >= 6 ? 2 : 1;
      out.push({
        id: `auto-${cls.id}-blood-maledict`,
        name: 'Blood Maledict',
        source: `${cls.className} (Lvl ${lvl})`,
        max: maledictUses,
        used: 0,
        resetOn: 'short',
        activationType: 'bonus',
        description: `Invoke a Blood Curse (Hemocraft die: ${lvl >= 17 ? '1d10' : lvl >= 11 ? '1d8' : lvl >= 5 ? '1d6' : '1d4'}).`
      });
    }
  }

  return out;
}

/**
 * Merges auto-generated class resources into a character's existing resource list
 * without overwriting current `.used` values or duplicating trackers by name.
 */
export function mergeAutoResources(
  existing: ResourceTracker[],
  autoList: ResourceTracker[]
): ResourceTracker[] {
  const autoIds = new Set(autoList.map((a) => a.id));
  const autoNames = new Set(autoList.map((a) => a.name.toLowerCase().trim()));
  // Drop stale auto-generated class resources that no longer belong to any current class/subclass
  const result = existing.filter(
    (r) => !r.id.startsWith('auto-') || autoIds.has(r.id) || autoNames.has(r.name.toLowerCase().trim())
  );
  for (const auto of autoList) {
    const idx = result.findIndex(
      (r) => r.id === auto.id || r.name.toLowerCase().trim() === auto.name.toLowerCase().trim()
    );
    if (idx >= 0) {
      result[idx] = {
        ...result[idx],
        id: auto.id,
        source: auto.source,
        max: auto.max,
        resetOn: auto.resetOn,
        activationType: result[idx].activationType || auto.activationType,
        description: result[idx].description || auto.description
      };
    } else {
      result.push(auto);
    }
  }
  return result;
}
