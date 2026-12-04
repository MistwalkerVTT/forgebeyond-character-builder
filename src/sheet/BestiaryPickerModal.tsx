import React, { useEffect, useMemo, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ChevronDown, ChevronUp, PawPrint, Plus, Search, Shield, Heart, Wind, X } from 'lucide-react';
import type { CharacterSheetData, ExtraCreature } from '../types/character';
import type { CompendiumMonster } from '../types/compendium';
import { fetchAndCacheMonsters, loadCachedMonsters } from '../services/storageAdapter';

interface BestiaryPickerModalProps {
  open: boolean;
  character: CharacterSheetData;
  totalLevel: number;
  onAddExtra: (extra: ExtraCreature) => void;
  onClose: () => void;
}

type FilterPreset = 'wildshape' | 'polymorph' | 'beasts' | 'all';

function extractMonsterAttacks(m: CompendiumMonster): { name: string; toHit: number; damage: string }[] {
  const attacks: { name: string; toHit: number; damage: string }[] = [];
  for (const act of m.actions || []) {
    if (act.name.toLowerCase().includes('multiattack')) continue;
    const hitMatch = act.description.match(/\+(\d+)\s*to hit/i);
    const dmgMatch = act.description.match(/\((\d+d\d+(?:\s*[+-]\s*\d+)?)\)/i) || act.description.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)/i);
    if (hitMatch || dmgMatch) {
      attacks.push({
        name: act.name,
        toHit: hitMatch ? parseInt(hitMatch[1], 10) : 0,
        damage: dmgMatch ? dmgMatch[1].replace(/\s+/g, '') : '1d6'
      });
    }
  }
  return attacks;
}

export const BestiaryPickerModal: React.FC<BestiaryPickerModalProps> = ({
  open,
  character,
  totalLevel,
  onAddExtra,
  onClose
}) => {
  const [monsters, setMonsters] = useState<CompendiumMonster[]>([]);
  const [loading, setLoading] = useState(false);
  const [preset, setPreset] = useState<FilterPreset>('wildshape');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  const [category, setCategory] = useState<ExtraCreature['category']>('wildshape');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const druidClass = useMemo(
    () => character.classes.find((c) => c.className.toLowerCase().includes('druid')),
    [character.classes]
  );
  const isMoonDruid = Boolean(druidClass?.subclassName?.toLowerCase().includes('moon'));
  const wildShapeMaxCr = useMemo(() => {
    if (!druidClass) return 1;
    if (isMoonDruid) return Math.max(1, Math.floor(druidClass.level / 3));
    if (druidClass.level >= 8) return 1;
    if (druidClass.level >= 4) return 0.5;
    return 0.25;
  }, [druidClass, isMoonDruid]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const cached = await loadCachedMonsters();
      if (!cancelled && cached.length > 0) {
        setMonsters(cached);
        setLoading(false);
      }
      const fresh = await fetchAndCacheMonsters();
      if (!cancelled && fresh.length > 0) {
        setMonsters(fresh);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const seen = new Set<string>();
    const out: CompendiumMonster[] = [];
    for (const m of monsters) {
      const isBeast = m.type.toLowerCase() === 'beast';
      if (preset === 'wildshape' && (!isBeast || m.cr > wildShapeMaxCr)) continue;
      if (preset === 'polymorph' && (!isBeast || m.cr > totalLevel)) continue;
      if (preset === 'beasts' && !isBeast) continue;
      if (q && !m.name.toLowerCase().includes(q) && !m.type.toLowerCase().includes(q)) continue;

      const dedupeKey = `${m.name.toLowerCase()}::${m.cr}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      out.push(m);
    }
    return out.sort((a, b) => a.cr - b.cr || a.name.localeCompare(b.name));
  }, [monsters, preset, wildShapeMaxCr, totalLevel, search]);

  if (!open) return null;

  const handleAdd = (m: CompendiumMonster) => {
    const attacks = extractMonsterAttacks(m);
    const summaryNotes = [
      `${m.size} ${m.type} • CR ${m.crLabel}${m.senses ? ` • ${m.senses}` : ''}`,
      ...(m.traits || []).slice(0, 3).map((t) => `${t.name}: ${t.description.slice(0, 140)}`),
      ...(m.actions || []).slice(0, 3).map((a) => `${a.name}: ${a.description.slice(0, 140)}`)
    ].join('\n');

    onAddExtra({
      id: uuidv4(),
      name: m.name,
      category,
      creatureType: `${m.size} ${m.type} (CR ${m.crLabel})`,
      ac: m.ac,
      hpCurrent: m.hp,
      hpMax: m.hp,
      speed: m.speed,
      cr: m.crLabel,
      abilities: m.abilities,
      attacks: attacks.length > 0 ? attacks : [{ name: 'Strike', toHit: 3, damage: '1d6+1' }],
      notes: summaryNotes
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/65 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[480px] max-h-[92vh] sm:max-h-none sm:h-full rounded-t-2xl sm:rounded-none bg-[#12171e] text-slate-100 border-t sm:border-t-0 sm:border-l border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#1b222c] border-b border-slate-700 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PawPrint className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-base text-white leading-tight">Offline Bestiary Picker</h2>
              <p className="text-[11px] text-slate-400">
                {monsters.length.toLocaleString()} creatures in offline reserve • Wild Shape, Polymorph &amp; Companions
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-3.5 border-b border-slate-800 space-y-2.5 bg-[#151b23]">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['wildshape', `Wild Shape (CR ≤ ${wildShapeMaxCr})`],
                ['polymorph', `Polymorph (Beast ≤ CR ${totalLevel})`],
                ['beasts', 'All Beasts'],
                ['all', 'All Monsters']
              ] as [FilterPreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setPreset(id);
                  if (id === 'wildshape') setCategory('wildshape');
                }}
                className={`px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer transition ${
                  preset === id
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'border-slate-600 text-slate-300 hover:border-amber-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search (e.g. Giant Eagle, Reef Shark, Giant Ape)"
                className="w-full pl-9 pr-3 py-2 rounded border border-slate-600 bg-[#0d1218] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExtraCreature['category'])}
              className="px-2.5 py-2 rounded border border-slate-600 bg-[#0d1218] text-xs text-slate-200"
            >
              <option value="wildshape">Wild Shape</option>
              <option value="familiar">Familiar</option>
              <option value="mount">Mount</option>
              <option value="companion">Companion</option>
              <option value="sidekick">Sidekick</option>
            </select>
          </div>
        </div>

        {/* Monster List */}
        <div className="flex-1 overflow-y-auto p-3.5 pb-safe divide-y divide-slate-800">
          {loading && monsters.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading offline Bestiary...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No creatures match your filter. Try &ldquo;All Beasts&rdquo; or &ldquo;All Monsters&rdquo;.
            </div>
          ) : (
            filtered.slice(0, 150).map((m) => {
              const expanded = expandedId === m.id;
              return (
                <div key={m.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-white truncate">{m.name}</span>
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                          CR {m.crLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2.5 mt-0.5">
                        <span>{m.size} {m.type}</span>
                        <span className="flex items-center gap-0.5"><Shield className="w-3 h-3 text-slate-400" /> {m.ac}</span>
                        <span className="flex items-center gap-0.5"><Heart className="w-3 h-3 text-red-400" /> {m.hp}</span>
                        <span className="flex items-center gap-0.5"><Wind className="w-3 h-3 text-sky-400" /> {m.speed}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleAdd(m)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold uppercase cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                      <button
                        onClick={() => setExpandedId(expanded ? null : m.id)}
                        className="p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-2 p-2.5 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 space-y-2">
                      <div className="grid grid-cols-6 gap-1 text-center text-[10px]">
                        {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((k) => (
                          <div key={k} className="rounded bg-[#151d27] py-1 border border-slate-700/70">
                            <div className="uppercase text-slate-400 font-bold">{k}</div>
                            <div className="font-extrabold text-white">{m.abilities[k]}</div>
                          </div>
                        ))}
                      </div>
                      {m.senses && <div className="text-[11px] text-slate-400"><strong>Senses:</strong> {m.senses}</div>}
                      {(m.traits || []).slice(0, 3).map((t, i) => (
                        <div key={`t-${i}`} className="text-[11px] leading-relaxed">
                          <strong className="text-amber-300">{t.name}.</strong> {t.description}
                        </div>
                      ))}
                      {(m.actions || []).slice(0, 4).map((a, i) => (
                        <div key={`a-${i}`} className="text-[11px] leading-relaxed">
                          <strong className="text-sky-300">{a.name}.</strong> {a.description}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {filtered.length > 150 && (
            <div className="py-3 text-center text-[11px] text-slate-400">
              Showing first 150 of {filtered.length.toLocaleString()} matches — type a name above to narrow down.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
