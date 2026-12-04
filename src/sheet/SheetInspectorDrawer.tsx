import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Shield,
  Sparkles,
  Swords,
  X
} from 'lucide-react';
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
import type { DiceRollRequest } from '../types/dice';

export type InspectorTarget =
  | { kind: 'defenses' }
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
