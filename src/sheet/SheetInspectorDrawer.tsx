import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Minus,
  Plus,
  Shield,
  Sparkles,
  Swords,
  X
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import {
  STANDARD_CONDITIONS,
  type AbilityKey,
  type CharacterSheetData,
  type ConditionName,
  type InventoryItem,
  type ProficiencyLevel,
  type SkillKey
} from '../types/character';
import type { ComputedAttack, ComputedCharacter } from '../engine/characterCalculator';
import { formatSigned } from '../engine/characterCalculator';
import { CONDITION_RULES } from '../engine/combatAutomation';
import {
  applyCurrencyTransaction,
  getWeaponMasteryForName,
  isCombatBuffActive,
  STANDARD_COMBAT_BUFFS,
  toggleCombatBuff
} from '../engine/combatBuffs';
import type { DiceRollRequest } from '../types/dice';

export type InspectorTarget =
  | { kind: 'defenses' }
  | { kind: 'buffs' }
  | { kind: 'currency' }
  | { kind: 'senses' }
  | { kind: 'proficiencies' }
  | { kind: 'customSpell' }
  | { kind: 'customItem' }
  | { kind: 'customAction' }
  | { kind: 'addContainer' }
  | { kind: 'item'; itemId: string }
  | { kind: 'attack'; attack: ComputedAttack }
  | { kind: 'skill'; skillKey: SkillKey }
  | { kind: 'save'; abilityKey: AbilityKey };

interface SheetInspectorDrawerProps {
  target: InspectorTarget | null;
  character: CharacterSheetData;
  computed: ComputedCharacter;
  onChange: (updated: CharacterSheetData) => void;
  onRoll: (req: DiceRollRequest) => number;
  onClose: () => void;
}

const COMMON_DAMAGE_TYPES = [
  'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning',
  'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Radiant', 'Slashing', 'Thunder'
];

export const SheetInspectorDrawer: React.FC<SheetInspectorDrawerProps> = ({
  target,
  character,
  computed,
  onChange,
  onRoll,
  onClose
}) => {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [newDefType, setNewDefType] = useState('Fire');
  const [newDefKind, setNewDefKind] = useState<'resistances' | 'immunities' | 'vulnerabilities'>('resistances');

  // Currency transaction state
  const [coinDelta, setCoinDelta] = useState({ pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 });
  const [coinErr, setCoinErr] = useState<string | null>(null);

  // Homebrew Spell Creator state
  const [hbSpellName, setHbSpellName] = useState('');
  const [hbSpellLvl, setHbSpellLvl] = useState(1);
  const [hbSpellSchool, setHbSpellSchool] = useState('Evocation');
  const [hbSpellCast, setHbSpellCast] = useState('1 Action');
  const [hbSpellRange, setHbSpellRange] = useState('60 ft.');
  const [hbSpellDice, setHbSpellDice] = useState('');
  const [hbSpellDmgType, setHbSpellDmgType] = useState('Force');
  const [hbSpellConc, setHbSpellConc] = useState(false);
  const [hbSpellRitual, setHbSpellRitual] = useState(false);
  const [hbSpellDesc, setHbSpellDesc] = useState('');

  // Homebrew Item Creator state
  const [hbItemName, setHbItemName] = useState('');
  const [hbItemCat, setHbItemCat] = useState<InventoryItem['category']>('wondrous');
  const [hbItemWeight, setHbItemWeight] = useState(1);
  const [hbItemDice, setHbItemDice] = useState('');
  const [hbItemAc, setHbItemAc] = useState('');
  const [hbItemModTarget, setHbItemModTarget] = useState<'none' | 'ac' | 'allSaves' | 'resistance'>('none');
  const [hbItemModVal, setHbItemModVal] = useState('1');
  const [hbItemDesc, setHbItemDesc] = useState('');

  // Proficiencies & Senses quick-add state
  const [newProfBucket, setNewProfBucket] = useState<'languages' | 'toolProficiencies' | 'weaponProficiencies' | 'armorProficiencies'>('languages');
  const [newProfVal, setNewProfVal] = useState('');
  const [newSenseLabel, setNewSenseLabel] = useState('');

  // Custom Action & Container state
  const [caName, setCaName] = useState('');
  const [caActivation, setCaActivation] = useState<'action' | 'bonus' | 'reaction' | 'other'>('action');
  const [caDice, setCaDice] = useState('1d8');
  const [caDmgType, setCaDmgType] = useState('Bludgeoning');
  const [caAbility, setCaAbility] = useState<AbilityKey>('str');
  const [caRange, setCaRange] = useState('5 ft.');
  const [caDesc, setCaDesc] = useState('');
  const [contName, setContName] = useState('');
  const [contIgnoresWeight, setContIgnoresWeight] = useState(false);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const toggleCondition = (cond: ConditionName) => {
    const exists = character.activeConditions.includes(cond);
    onChange({
      ...character,
      activeConditions: exists
        ? character.activeConditions.filter((c) => c !== cond)
        : [...character.activeConditions, cond]
    });
  };

  const renderBody = () => {
    if (target.kind === 'customAction') {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!caName.trim()) return;
            onChange({
              ...character,
              customActions: [
                ...(character.customActions || []),
                {
                  id: uuidv4(),
                  name: caName.trim(),
                  activation: caActivation,
                  attackType: 'melee',
                  ability: caAbility,
                  proficient: true,
                  damageDice: caDice.trim() || undefined,
                  damageType: caDmgType.trim() || undefined,
                  range: caRange.trim() || '5 ft.',
                  description: caDesc.trim() || 'Custom character action.'
                }
              ]
            });
            setCaName('');
            setCaDesc('');
            onClose();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Action Name *</label>
            <input required value={caName} onChange={(e) => setCaName(e.target.value)} placeholder="e.g. Polar Bear Shove, Breath Weapon" className="w-full mt-1 px-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Activation</label>
              <select value={caActivation} onChange={(e) => setCaActivation(e.target.value as any)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white">
                <option value="action">Action</option>
                <option value="bonus">Bonus Action</option>
                <option value="reaction">Reaction</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Ability</label>
              <select value={caAbility} onChange={(e) => setCaAbility(e.target.value as AbilityKey)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white">
                {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((k) => (
                  <option key={k} value={k}>{k.toUpperCase()}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Dice</label>
              <input value={caDice} onChange={(e) => setCaDice(e.target.value)} placeholder="2d6" className="w-full mt-1 px-2 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Type</label>
              <input value={caDmgType} onChange={(e) => setCaDmgType(e.target.value)} placeholder="Cold" className="w-full mt-1 px-2 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Range</label>
              <input value={caRange} onChange={(e) => setCaRange(e.target.value)} placeholder="15 ft." className="w-full mt-1 px-2 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Description</label>
            <textarea rows={3} value={caDesc} onChange={(e) => setCaDesc(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold uppercase cursor-pointer">
            Add Custom Action
          </button>
        </form>
      );
    }

    if (target.kind === 'addContainer') {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!contName.trim()) return;
            onChange({
              ...character,
              containers: [
                ...(character.containers || []),
                {
                  id: `cont-${uuidv4().slice(0, 8)}`,
                  name: contName.trim(),
                  ignoresWeight: contIgnoresWeight
                }
              ]
            });
            setContName('');
            setContIgnoresWeight(false);
            onClose();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Container Name *</label>
            <input required value={contName} onChange={(e) => setContName(e.target.value)} placeholder="e.g. Bag of Holding, Waterproof Satchel" className="w-full mt-1 px-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer rounded-lg border border-slate-700 bg-[#151c25] p-3">
            <input
              type="checkbox"
              checked={contIgnoresWeight}
              onChange={(e) => setContIgnoresWeight(e.target.checked)}
              className="accent-amber-500 w-4 h-4"
            />
            <div>
              <div className="font-bold text-white">Ignores Contained Weight</div>
              <div className="text-[10px] text-slate-400">Check for extradimensional storage like a Bag of Holding or Handy Haversack.</div>
            </div>
          </label>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold uppercase cursor-pointer">
            Create Container
          </button>
        </form>
      );
    }

    if (target.kind === 'senses') {
      return (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-slate-700 bg-[#0d1218] p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Perception</div>
              <div className="text-lg font-extrabold text-white">{computed.passives.perception}</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#0d1218] p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Investigation</div>
              <div className="text-lg font-extrabold text-white">{computed.passives.investigation}</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#0d1218] p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Insight</div>
              <div className="text-lg font-extrabold text-white">{computed.passives.insight}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-[#17202b] p-3.5 space-y-2">
            <label className="text-[10px] font-bold uppercase text-amber-300">Darkvision Range (ft.)</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={300}
                step={30}
                value={character.speciesDarkvision || 0}
                onChange={(e) => onChange({ ...character, speciesDarkvision: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                className="w-24 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white font-bold text-center"
              />
              <span className="text-slate-400">ft. (0 = none)</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase text-slate-400">Special Senses</div>
            {computed.defenses.senses.length === 0 ? (
              <div className="text-slate-500">No special senses active.</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {computed.defenses.senses.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded bg-sky-950/60 border border-sky-500/40 text-sky-200 font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-1.5 pt-1">
              <input
                value={newSenseLabel}
                onChange={(e) => setNewSenseLabel(e.target.value)}
                placeholder="e.g. Blindsight 10 ft., Keen Smell"
                className="flex-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
              />
              <button
                onClick={() => {
                  if (!newSenseLabel.trim()) return;
                  onChange({
                    ...character,
                    customModifiers: [
                      ...(character.customModifiers || []),
                      {
                        id: uuidv4(),
                        source: 'Custom Sense',
                        kind: 'sense',
                        target: 'sense',
                        value: 1,
                        label: newSenseLabel.trim(),
                        active: true
                      }
                    ]
                  });
                  setNewSenseLabel('');
                }}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold uppercase cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (target.kind === 'proficiencies') {
      const buckets: { key: 'languages' | 'armorProficiencies' | 'weaponProficiencies' | 'toolProficiencies'; label: string }[] = [
        { key: 'languages', label: 'Languages' },
        { key: 'armorProficiencies', label: 'Armor Proficiencies' },
        { key: 'weaponProficiencies', label: 'Weapon Proficiencies' },
        { key: 'toolProficiencies', label: 'Tool Proficiencies' }
      ];
      return (
        <div className="space-y-4 text-xs">
          {buckets.map((b) => {
            const list = character[b.key] || [];
            return (
              <div key={b.key} className="rounded-lg border border-slate-800 bg-[#0e1319] p-2.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">{b.label}</div>
                {list.length === 0 ? (
                  <div className="text-slate-500">None</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((entry) => (
                      <span
                        key={entry}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-100 font-semibold"
                      >
                        {entry}
                        <button
                          onClick={() =>
                            onChange({
                              ...character,
                              [b.key]: list.filter((x) => x !== entry)
                            })
                          }
                          className="hover:text-red-400 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-[10px] font-bold uppercase text-amber-300">Add Proficiency or Language</div>
            <div className="flex gap-1.5">
              <select
                value={newProfBucket}
                onChange={(e) => setNewProfBucket(e.target.value as any)}
                className="px-2 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
              >
                <option value="languages">Language</option>
                <option value="toolProficiencies">Tool</option>
                <option value="weaponProficiencies">Weapon</option>
                <option value="armorProficiencies">Armor</option>
              </select>
              <input
                value={newProfVal}
                onChange={(e) => setNewProfVal(e.target.value)}
                placeholder="e.g. Vehicles (Water), Sylvan"
                className="flex-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
              />
              <button
                onClick={() => {
                  const val = newProfVal.trim();
                  if (!val) return;
                  const cur = character[newProfBucket] || [];
                  if (cur.includes(val)) return;
                  onChange({ ...character, [newProfBucket]: [...cur, val] });
                  setNewProfVal('');
                }}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold uppercase cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (target.kind === 'buffs') {
      return (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">
            Toggle active combat buffs &amp; temporary effects. Your AC, Speed, Saves, Stealth, and Resistances recalculate live.
          </p>
          <div className="space-y-2">
            {STANDARD_COMBAT_BUFFS.map((b) => {
              const active = isCombatBuffActive(character, b.id);
              return (
                <button
                  key={b.id}
                  onClick={() => onChange(toggleCombatBuff(character, b.id))}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                    active
                      ? 'bg-emerald-950/60 border-emerald-400 text-white'
                      : 'bg-[#151c25] border-slate-700 text-slate-200 hover:border-amber-400'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">{b.name}</div>
                    <div className="text-[11px] text-slate-400">{b.summary}</div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase ${
                      active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (target.kind === 'currency') {
      const cur = character.currency || { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
      const totalGp = ((cur.cp + cur.sp * 10 + cur.ep * 50 + cur.gp * 100 + cur.pp * 1000) / 100).toFixed(2);
      const runTx = (mode: 'add' | 'spend') => {
        const res = applyCurrencyTransaction(cur, coinDelta, mode);
        if (res.insufficient) {
          setCoinErr('Not enough total currency to spend that amount.');
          return;
        }
        setCoinErr(null);
        onChange({ ...character, currency: res.next });
        setCoinDelta({ pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 });
      };
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-700 bg-[#18202a] p-3.5 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Total Wealth</div>
            <div className="text-2xl font-extrabold text-amber-300">{totalGp} GP</div>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map((coin) => (
              <div key={coin} className="rounded-lg border border-slate-700 bg-[#0d1218] p-2">
                <div className="text-[10px] font-extrabold uppercase text-amber-300">{coin}</div>
                <div className="text-base font-extrabold text-white">{cur[coin] || 0}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-xs font-bold uppercase text-slate-300">Add or Spend Coins (Auto-Makes Change)</div>
            <div className="grid grid-cols-5 gap-1.5">
              {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map((coin) => (
                <div key={coin} className="text-center">
                  <label className="text-[10px] font-bold uppercase text-slate-400">{coin}</label>
                  <input
                    type="number"
                    min={0}
                    value={coinDelta[coin] || ''}
                    placeholder="0"
                    onChange={(e) => setCoinDelta({ ...coinDelta, [coin]: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                    className="w-full mt-1 px-1 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-center text-xs font-bold text-white"
                  />
                </div>
              ))}
            </div>
            {coinErr && <div className="text-xs text-red-400 font-semibold">{coinErr}</div>}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => runTx('add')}
                className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold uppercase cursor-pointer"
              >
                + Add Coins
              </button>
              <button
                onClick={() => runTx('spend')}
                className="py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-extrabold uppercase cursor-pointer"
              >
                − Spend Coins
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (target.kind === 'customSpell') {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!hbSpellName.trim()) return;
            onChange({
              ...character,
              spells: [
                ...character.spells,
                {
                  id: uuidv4(),
                  name: hbSpellName.trim(),
                  level: hbSpellLvl,
                  school: hbSpellSchool,
                  castingTime: hbSpellCast,
                  range: hbSpellRange,
                  components: 'V, S',
                  duration: hbSpellConc ? 'Concentration, up to 1 minute' : 'Instantaneous',
                  concentration: hbSpellConc,
                  ritual: hbSpellRitual,
                  damageDice: hbSpellDice.trim() || undefined,
                  damageType: hbSpellDice.trim() ? hbSpellDmgType : undefined,
                  description: hbSpellDesc.trim() || 'Custom homebrew spell.',
                  prepared: true,
                  sourceClass: 'Homebrew'
                }
              ]
            });
            setHbSpellName('');
            setHbSpellDice('');
            setHbSpellDesc('');
            onClose();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Spell Name *</label>
            <input
              required
              value={hbSpellName}
              onChange={(e) => setHbSpellName(e.target.value)}
              placeholder="e.g. Coastal Surge"
              className="w-full mt-1 px-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Level</label>
              <select
                value={hbSpellLvl}
                onChange={(e) => setHbSpellLvl(parseInt(e.target.value, 10))}
                className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white"
              >
                <option value={0}>Cantrip</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                  <option key={l} value={l}>Level {l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">School</label>
              <select
                value={hbSpellSchool}
                onChange={(e) => setHbSpellSchool(e.target.value)}
                className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white"
              >
                {['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Casting Time</label>
              <input value={hbSpellCast} onChange={(e) => setHbSpellCast(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Range</label>
              <input value={hbSpellRange} onChange={(e) => setHbSpellRange(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Damage / Heal Dice</label>
              <input value={hbSpellDice} onChange={(e) => setHbSpellDice(e.target.value)} placeholder="e.g. 2d8" className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Damage Type</label>
              <input value={hbSpellDmgType} onChange={(e) => setHbSpellDmgType(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={hbSpellConc} onChange={(e) => setHbSpellConc(e.target.checked)} className="accent-amber-500" />
              Concentration
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={hbSpellRitual} onChange={(e) => setHbSpellRitual(e.target.checked)} className="accent-amber-500" />
              Ritual
            </label>
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Description</label>
            <textarea rows={4} value={hbSpellDesc} onChange={(e) => setHbSpellDesc(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold uppercase cursor-pointer">
            Add Homebrew Spell
          </button>
        </form>
      );
    }

    if (target.kind === 'customItem') {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!hbItemName.trim()) return;
            const id = uuidv4();
            const modifiers: InventoryItem['modifiers'] = [];
            if (hbItemModTarget === 'ac') {
              modifiers.push({ id: `${id}-ac`, source: hbItemName.trim(), kind: 'bonus', target: 'ac', value: parseInt(hbItemModVal, 10) || 1 });
            } else if (hbItemModTarget === 'allSaves') {
              modifiers.push({ id: `${id}-sv`, source: hbItemName.trim(), kind: 'bonus', target: 'allSaves', value: parseInt(hbItemModVal, 10) || 1 });
            } else if (hbItemModTarget === 'resistance') {
              modifiers.push({ id: `${id}-res`, source: hbItemName.trim(), kind: 'resistance', target: 'resistance', value: 1, label: hbItemModVal || 'Cold' });
            }
            onChange({
              ...character,
              inventory: [
                ...character.inventory,
                {
                  id,
                  name: hbItemName.trim(),
                  category: hbItemCat,
                  quantity: 1,
                  weight: hbItemWeight,
                  equipped: true,
                  containerId: 'equipment',
                  isMagical: modifiers.length > 0,
                  damageDice: hbItemDice.trim() || undefined,
                  baseAc: hbItemAc.trim() ? parseInt(hbItemAc, 10) : undefined,
                  modifiers: modifiers.length > 0 ? modifiers : undefined,
                  description: hbItemDesc.trim() || 'Custom homebrew item.',
                  proficient: true
                }
              ]
            });
            setHbItemName('');
            setHbItemDice('');
            setHbItemAc('');
            setHbItemDesc('');
            onClose();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Item Name *</label>
            <input required value={hbItemName} onChange={(e) => setHbItemName(e.target.value)} placeholder="e.g. Arctic Traveler's Cloak" className="w-full mt-1 px-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Category</label>
              <select value={hbItemCat} onChange={(e) => setHbItemCat(e.target.value as any)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white">
                <option value="wondrous">Wondrous Item</option>
                <option value="weapon">Weapon</option>
                <option value="armor">Armor</option>
                <option value="shield">Shield</option>
                <option value="ring">Ring</option>
                <option value="potion">Potion</option>
                <option value="gear">Gear</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Weight (lb)</label>
              <input type="number" min={0} step="0.5" value={hbItemWeight} onChange={(e) => setHbItemWeight(parseFloat(e.target.value) || 0)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Weapon Dice (optional)</label>
              <input value={hbItemDice} onChange={(e) => setHbItemDice(e.target.value)} placeholder="e.g. 1d8" className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Base AC (optional)</label>
              <input value={hbItemAc} onChange={(e) => setHbItemAc(e.target.value)} placeholder="e.g. 14" className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400">Magic Modifier</label>
              <select value={hbItemModTarget} onChange={(e) => setHbItemModTarget(e.target.value as any)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white">
                <option value="none">None</option>
                <option value="ac">+AC Bonus</option>
                <option value="allSaves">+All Saves Bonus</option>
                <option value="resistance">Damage Resistance</option>
              </select>
            </div>
            {hbItemModTarget !== 'none' && (
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400">
                  {hbItemModTarget === 'resistance' ? 'Damage Type' : 'Bonus Value'}
                </label>
                <input value={hbItemModVal} onChange={(e) => setHbItemModVal(e.target.value)} placeholder={hbItemModTarget === 'resistance' ? 'Cold' : '1'} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
              </div>
            )}
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Description</label>
            <textarea rows={3} value={hbItemDesc} onChange={(e) => setHbItemDesc(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-white" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold uppercase cursor-pointer">
            Add Homebrew Item
          </button>
        </form>
      );
    }

    if (target.kind === 'defenses') {
      return (
        <div className="space-y-4">
          {/* Exhaustion Stepper */}
          <div className="rounded-xl border border-slate-700 bg-[#18202a] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">Exhaustion</div>
                <div className="text-[11px] text-slate-400">
                  {character.exhaustion > 0
                    ? `${character.exhaustion * -2} to d20 Tests • -${character.exhaustion * 5} ft. Speed`
                    : 'No exhaustion penalties active'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onChange({ ...character, exhaustion: Math.max(0, (character.exhaustion || 0) - 1) })}
                  className="p-1.5 rounded border border-slate-600 bg-[#0d1218] hover:border-amber-400 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-center text-lg font-extrabold text-white">{character.exhaustion || 0}</span>
                <button
                  onClick={() => onChange({ ...character, exhaustion: Math.min(6, (character.exhaustion || 0) + 1) })}
                  className="p-1.5 rounded border border-slate-600 bg-[#0d1218] hover:border-amber-400 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Conditions Grid */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">Active Conditions</div>
            <div className="flex flex-wrap gap-1.5">
              {STANDARD_CONDITIONS.map((cond) => {
                const active = character.activeConditions.includes(cond);
                return (
                  <button
                    key={cond}
                    onClick={() => toggleCondition(cond)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer transition ${
                      active
                        ? 'bg-red-700/80 border-red-400 text-white'
                        : 'bg-[#151c25] border-slate-700 text-slate-300 hover:border-amber-400'
                    }`}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>
            {character.activeConditions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {character.activeConditions.map((c) => (
                  <div key={c} className="rounded-lg border border-red-500/30 bg-red-950/25 px-3 py-2 text-xs text-slate-200">
                    <strong className="text-red-300">{c}:</strong> {CONDITION_RULES[c]}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Damage Defenses */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">Damage Defenses</div>
            {(['resistances', 'immunities', 'vulnerabilities'] as const).map((bucket) => {
              const label = bucket === 'resistances' ? 'Resistances' : bucket === 'immunities' ? 'Immunities' : 'Vulnerabilities';
              const computedList = computed.defenses[bucket];
              const manualList = character[bucket] || [];
              return (
                <div key={bucket} className="rounded-lg border border-slate-800 bg-[#0e1319] p-2.5 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
                  {computedList.length === 0 ? (
                    <div className="text-xs text-slate-500">None</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {computedList.map((d) => {
                        const isManual = manualList.includes(d);
                        return (
                          <span
                            key={d}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950/60 border border-sky-500/40 text-sky-200 text-[11px] font-semibold"
                          >
                            {d}
                            {isManual && (
                              <button
                                onClick={() =>
                                  onChange({
                                    ...character,
                                    [bucket]: manualList.filter((x) => x !== d)
                                  })
                                }
                                className="hover:text-red-300 cursor-pointer"
                                title="Remove"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add Defense Row */}
            <div className="flex gap-1.5 pt-1">
              <select
                value={newDefKind}
                onChange={(e) => setNewDefKind(e.target.value as any)}
                className="px-2 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-xs text-slate-200"
              >
                <option value="resistances">Resistance</option>
                <option value="immunities">Immunity</option>
                <option value="vulnerabilities">Vulnerability</option>
              </select>
              <select
                value={newDefType}
                onChange={(e) => setNewDefType(e.target.value)}
                className="flex-1 px-2 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-xs text-slate-200"
              >
                {COMMON_DAMAGE_TYPES.map((dt) => (
                  <option key={dt} value={dt}>{dt}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  const cur = character[newDefKind] || [];
                  if (cur.includes(newDefType)) return;
                  onChange({ ...character, [newDefKind]: [...cur, newDefType] });
                }}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold uppercase cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (target.kind === 'item') {
      const item = character.inventory.find((i) => i.id === target.itemId);
      if (!item) return <div className="text-xs text-slate-400">Item not found.</div>;
      const updateItem = (patch: Partial<InventoryItem>) => {
        onChange({
          ...character,
          inventory: character.inventory.map((it) => (it.id === item.id ? { ...it, ...patch } : it))
        });
      };

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => updateItem({ equipped: !item.equipped })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                item.equipped
                  ? 'bg-emerald-700/80 border-emerald-400 text-white'
                  : 'bg-[#151c25] border-slate-600 text-slate-300'
              }`}
            >
              {item.equipped ? '✓ Equipped' : 'Equip'}
            </button>
            {item.requiresAttunement && (
              <button
                onClick={() => updateItem({ attuned: !item.attuned })}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                  item.attuned
                    ? 'bg-purple-700/80 border-purple-400 text-white'
                    : 'bg-[#151c25] border-slate-600 text-slate-300'
                }`}
              >
                {item.attuned ? '✦ Attuned' : 'Attune'}
              </button>
            )}
            <div className="flex items-center gap-1.5 ml-auto bg-[#0d1218] border border-slate-700 rounded-lg px-2 py-1">
              <span className="text-[10px] uppercase text-slate-400 font-bold">Qty</span>
              <button onClick={() => updateItem({ quantity: Math.max(0, item.quantity - 1) })} className="p-0.5 hover:text-amber-300 cursor-pointer">
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-extrabold w-5 text-center">{item.quantity}</span>
              <button onClick={() => updateItem({ quantity: item.quantity + 1 })} className="p-0.5 hover:text-amber-300 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#0d1218] p-2">
              <div className="text-[10px] uppercase text-slate-400">Weight</div>
              <div className="font-bold text-white">{item.weight} lb.</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0d1218] p-2">
              <div className="text-[10px] uppercase text-slate-400">Cost</div>
              <div className="font-bold text-white">{item.cost || '—'}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0d1218] p-2">
              <div className="text-[10px] uppercase text-slate-400">Rarity</div>
              <div className="font-bold text-amber-300">{item.rarity || 'Standard'}</div>
            </div>
          </div>

          {/* Container Assignment */}
          <div className="flex items-center justify-between gap-2 text-xs rounded-lg border border-slate-800 bg-[#0d1218] px-3 py-2">
            <span className="text-[10px] font-bold uppercase text-slate-400">Container</span>
            <select
              value={item.containerId || 'equipment'}
              onChange={(e) => updateItem({ containerId: e.target.value })}
              className="px-2 py-1 rounded border border-slate-700 bg-[#151c25] text-white text-xs font-semibold"
            >
              {(character.containers || [{ id: 'equipment', name: 'Equipment' }]).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {item.modifiers && item.modifiers.length > 0 && (
            <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-3 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Active Item Modifiers
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.modifiers.map((m) => (
                  <span key={m.id} className="px-2 py-0.5 rounded bg-purple-900/50 border border-purple-500/40 text-[11px] text-purple-100 font-semibold">
                    {m.kind === 'extraDamage' ? `+${m.dice} ${m.damageType || ''}` : m.label ? `${m.kind}: ${m.label}` : `${m.target} ${formatSigned(m.value)}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          {item.description && (
            <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line border-t border-slate-800 pt-3">
              {item.description}
            </div>
          )}

          {/* Customize Accordion */}
          <div className="border-t border-slate-800 pt-2">
            <button
              onClick={() => setCustomizeOpen((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 cursor-pointer"
            >
              <span>Customize</span>
              {customizeOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {customizeOpen && (
              <div className="space-y-2.5 pt-2 text-xs">
                <div>
                  <label className="text-[10px] uppercase text-slate-400 font-bold">Name</label>
                  <input
                    value={item.name}
                    onChange={(e) => updateItem({ name: e.target.value })}
                    className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase text-slate-400 font-bold">Attack Bonus</label>
                    <input
                      type="number"
                      value={item.attackBonus ?? 0}
                      onChange={(e) => updateItem({ attackBonus: parseInt(e.target.value, 10) || 0 })}
                      className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-slate-400 font-bold">Damage Bonus</label>
                    <input
                      type="number"
                      value={item.damageBonus ?? 0}
                      onChange={(e) => updateItem({ damageBonus: parseInt(e.target.value, 10) || 0 })}
                      className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (target.kind === 'attack') {
      const atk = target.attack;
      const dmgFormula = `${atk.damageDice}${atk.damageBonus !== 0 ? formatSigned(atk.damageBonus) : ''}`;
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                onRoll({
                  label: `${atk.name} — Attack`,
                  formula: `1d20${formatSigned(atk.toHit)}`,
                  rollType: 'attack',
                  characterName: character.name
                })
              }
              className="ddb-roll-pill flex-1 py-2 text-sm"
            >
              Hit {formatSigned(atk.toHit)}
            </button>
            <button
              onClick={() =>
                onRoll({
                  label: `${atk.name} — Damage`,
                  formula: dmgFormula,
                  rollType: 'damage',
                  damageType: atk.damageType,
                  characterName: character.name
                })
              }
              className="ddb-roll-pill flex-1 py-2 text-sm"
            >
              {dmgFormula} {atk.damageType}
            </button>
          </div>
          <div className="text-xs text-slate-300 space-y-1">
            <div><strong className="text-slate-400">Range:</strong> {atk.range}</div>
            <div><strong className="text-slate-400">Ability:</strong> {atk.abilityUsed.toUpperCase()} {atk.proficient ? '(Proficient)' : ''}</div>
            {atk.properties.length > 0 && (
              <div><strong className="text-slate-400">Properties:</strong> {atk.properties.join(', ')}</div>
            )}
            {(() => {
              const mastery = getWeaponMasteryForName(atk.name);
              if (!mastery) return null;
              return (
                <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-950/30 p-2.5">
                  <div className="text-[10px] font-extrabold uppercase text-amber-300">2024 Weapon Mastery: {mastery.mastery}</div>
                  <div className="text-[11px] text-slate-200 mt-0.5">{mastery.description}</div>
                </div>
              );
            })()}
            {atk.notes && (
              <div className="text-amber-300 font-semibold pt-1">{atk.notes}</div>
            )}
          </div>
          {atk.sourceItem?.description && (
            <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line border-t border-slate-800 pt-3">
              {atk.sourceItem.description}
            </div>
          )}
        </div>
      );
    }

    if (target.kind === 'skill') {
      const sk = computed.skills[target.skillKey];
      const override = character.skillOverrides?.[target.skillKey] || {};
      const setSkillPatch = (patch: { proficiency?: ProficiencyLevel; bonus?: number }) => {
        onChange({
          ...character,
          skillOverrides: {
            ...character.skillOverrides,
            [target.skillKey]: { ...override, ...patch }
          }
        });
      };
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#18202a] p-3.5">
            <div>
              <div className="text-xs uppercase font-bold text-slate-400">Total Modifier</div>
              <div className="text-2xl font-extrabold text-white">{formatSigned(sk.total)}</div>
              <div className="text-[11px] text-slate-400">Passive {sk.label}: {sk.passive}</div>
            </div>
            <button
              onClick={() =>
                onRoll({
                  label: `${sk.label} Check`,
                  formula: `1d20${formatSigned(sk.total)}`,
                  rollType: 'check',
                  characterName: character.name
                })
              }
              className="ddb-roll-pill px-4 py-2 text-base"
            >
              Roll {formatSigned(sk.total)}
            </button>
          </div>
          <div className="space-y-1 text-xs">
            <div className="text-[10px] font-bold uppercase text-slate-400">Breakdown</div>
            {sk.breakdown.map((b, i) => (
              <div key={i} className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-300">{b.label}</span>
                <span className="font-bold text-white">{formatSigned(b.value)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
            <div className="text-[10px] font-bold uppercase text-amber-300">Customize Skill</div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['none', 'half', 'proficient', 'expertise'] as ProficiencyLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setSkillPatch({ proficiency: lvl })}
                  className={`py-1.5 rounded border text-[10px] font-bold uppercase cursor-pointer ${
                    sk.proficiency === lvl
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'border-slate-700 text-slate-300'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 font-bold">Custom Bonus</label>
              <input
                type="number"
                value={override.bonus ?? 0}
                onChange={(e) => setSkillPatch({ bonus: parseInt(e.target.value, 10) || 0 })}
                className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
              />
            </div>
          </div>
        </div>
      );
    }

    // Save mode
    const sv = computed.saves[target.abilityKey];
    const override = character.saveOverrides?.[target.abilityKey] || {};
    const setSavePatch = (patch: { proficient?: boolean; bonus?: number }) => {
      onChange({
        ...character,
        saveOverrides: {
          ...character.saveOverrides,
          [target.abilityKey]: { ...override, ...patch }
        }
      });
    };
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#18202a] p-3.5">
          <div>
            <div className="text-xs uppercase font-bold text-slate-400">{target.abilityKey.toUpperCase()} Saving Throw</div>
            <div className="text-2xl font-extrabold text-white">{formatSigned(sv.total)}</div>
          </div>
          <button
            onClick={() =>
              onRoll({
                label: `${target.abilityKey.toUpperCase()} Saving Throw`,
                formula: `1d20${formatSigned(sv.total)}`,
                rollType: 'save',
                characterName: character.name
              })
            }
            className="ddb-roll-pill px-4 py-2 text-base"
          >
            Roll {formatSigned(sv.total)}
          </button>
        </div>
        <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sv.proficient}
              onChange={(e) => setSavePatch({ proficient: e.target.checked })}
              className="accent-amber-500"
            />
            <span className="font-bold text-slate-200">Proficient in {target.abilityKey.toUpperCase()} Saving Throws</span>
          </label>
          <div>
            <label className="text-[10px] uppercase text-slate-400 font-bold">Custom Bonus</label>
            <input
              type="number"
              value={override.bonus ?? 0}
              onChange={(e) => setSavePatch({ bonus: parseInt(e.target.value, 10) || 0 })}
              className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-600 bg-[#0d1218] text-white"
            />
          </div>
        </div>
      </div>
    );
  };

  const title =
    target.kind === 'defenses'
      ? 'Defenses & Conditions'
      : target.kind === 'senses'
        ? 'Senses & Passives'
        : target.kind === 'proficiencies'
          ? 'Proficiencies & Languages'
          : target.kind === 'buffs'
        ? 'Active Combat Buffs'
        : target.kind === 'currency'
          ? 'Manage Currency'
          : target.kind === 'customSpell'
            ? 'Create Homebrew Spell'
            : target.kind === 'customItem'
              ? 'Create Homebrew Item'
              : target.kind === 'customAction'
                ? 'Create Custom Action'
                : target.kind === 'addContainer'
                  ? 'Add Inventory Container'
                  : target.kind === 'item'
                ? character.inventory.find((i) => i.id === target.itemId)?.name || 'Item'
                : target.kind === 'attack'
                  ? target.attack.name
                  : target.kind === 'skill'
                    ? computed.skills[target.skillKey].label
                    : `${target.abilityKey.toUpperCase()} Saving Throw`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[420px] max-h-[90vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none bg-[#12171e] text-slate-100 border-t sm:border-t-0 sm:border-l border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#1b222c] border-b border-slate-700 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {target.kind === 'attack' ? (
              <Swords className="w-4 h-4 text-amber-400 shrink-0" />
            ) : target.kind === 'currency' ? (
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Shield className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <h2 className="font-display font-bold text-base text-white truncate">{title}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5 text-slate-300" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 pb-safe">{renderBody()}</div>
      </div>
    </div>
  );
};
