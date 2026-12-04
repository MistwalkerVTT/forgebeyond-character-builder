import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Search, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { CompendiumCatalog, CompendiumMonster } from '../types/compendium';
import { fetchAndCacheMonsters, loadCachedMonsters } from '../services/storageAdapter';

interface CompendiumBrowserModalProps {
  open: boolean;
  catalog: CompendiumCatalog;
  onClose: () => void;
}

type BrowserTab = 'spells' | 'monsters' | 'items' | 'feats' | 'rules';

const decodeEntities = (text?: string) =>
  (text || '')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ');

export const CompendiumBrowserModal: React.FC<CompendiumBrowserModalProps> = ({
  open,
  catalog,
  onClose
}) => {
  const [tab, setTab] = useState<BrowserTab>('spells');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [monsters, setMonsters] = useState<CompendiumMonster[]>([]);
  const [loadingMonsters, setLoadingMonsters] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== 'monsters' || monsters.length > 0) return;
    let cancelled = false;
    (async () => {
      setLoadingMonsters(true);
      const cached = await loadCachedMonsters();
      if (!cancelled && cached.length > 0) {
        setMonsters(cached);
        setLoadingMonsters(false);
      }
      const fresh = await fetchAndCacheMonsters();
      if (!cancelled && fresh.length > 0) {
        setMonsters(fresh);
      }
      if (!cancelled) setLoadingMonsters(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, tab, monsters.length]);

  const q = search.trim().toLowerCase();

  const filteredSpells = useMemo(
    () =>
      catalog.spells
        .filter((s) => !q || s.name.toLowerCase().includes(q) || s.school.toLowerCase().includes(q) || (s.classes || []).some((c) => c.toLowerCase().includes(q)))
        .slice(0, 120),
    [catalog.spells, q]
  );

  const filteredMonsters = useMemo(
    () =>
      monsters
        .filter((m) => !q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
        .slice(0, 120),
    [monsters, q]
  );

  const filteredItems = useMemo(
    () =>
      catalog.items
        .filter((i) => !q || i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q) || (i.rarity || '').toLowerCase().includes(q))
        .slice(0, 120),
    [catalog.items, q]
  );

  const filteredFeats = useMemo(
    () =>
      catalog.feats
        .filter((f) => !q || f.name.toLowerCase().includes(q) || (f.category || '').toLowerCase().includes(q))
        .slice(0, 120),
    [catalog.feats, q]
  );

  const filteredRules = useMemo(
    () =>
      (catalog.rules || [])
        .filter((r) => !q || r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q))
        .slice(0, 120),
    [catalog.rules, q]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[88vh] rounded-2xl border border-slate-700 bg-[#12171e] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-700 bg-[#0d1218] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-white leading-tight">Offline Compendium Browser</h2>
              <p className="text-[11px] text-slate-400">
                100% offline-searchable D&amp;D 5e (2024 + 2014) Reserve
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs + Search */}
        <div className="p-3.5 border-b border-slate-800 bg-[#151c25] space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['spells', `Spells (${catalog.counts.spells.toLocaleString()})`],
                ['monsters', `Monsters (${(monsters.length || catalog.counts.monsters || 0).toLocaleString()})`],
                ['items', `Items (${catalog.counts.items.toLocaleString()})`],
                ['feats', `Feats (${catalog.counts.feats.toLocaleString()})`],
                ['rules', `Rules (${(catalog.rules?.length || catalog.counts.rules || 0).toLocaleString()})`]
              ] as [BrowserTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  setSearch('');
                  setExpandedId(null);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer transition ${
                  tab === id
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'border-slate-700 text-slate-300 hover:border-amber-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${tab}...`}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-600 bg-[#0d1218] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-800">
          {tab === 'spells' &&
            filteredSpells.map((sp) => {
              const exp = expandedId === sp.id;
              return (
                <div key={sp.id} className="py-2.5">
                  <button
                    onClick={() => setExpandedId(exp ? null : sp.id)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-sm text-white">{sp.name}</span>{' '}
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded mr-1 ${
                          sp.edition === '2024' ? 'bg-sky-500/20 text-sky-300' : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {sp.edition || '2014'}
                      </span>
                      <span className="text-xs text-amber-300">
                        ({sp.level === 0 ? 'Cantrip' : `Lvl ${sp.level}`} {sp.school})
                      </span>
                      <div className="text-[11px] text-slate-400">
                        {sp.castingTime} • {sp.range} • {sp.duration} • {(sp.classes || []).join(', ')}
                      </div>
                    </div>
                    {exp ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>
                  {exp && (
                    <div className="mt-2 p-3 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                      {decodeEntities(sp.description)}
                    </div>
                  )}
                </div>
              );
            })}

          {tab === 'monsters' &&
            (loadingMonsters && monsters.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading 6,129 creatures from offline reserve...</div>
            ) : (
              filteredMonsters.map((m) => {
                const exp = expandedId === m.id;
                return (
                  <div key={m.id} className="py-2.5">
                    <button
                      onClick={() => setExpandedId(exp ? null : m.id)}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div>
                        <span className="font-bold text-sm text-white">{m.name}</span>{' '}
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          CR {m.crLabel}
                        </span>
                        <div className="text-[11px] text-slate-400">
                          {m.size} {m.type} • AC {m.ac} • HP {m.hp} • {m.speed}
                        </div>
                      </div>
                      {exp ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </button>
                    {exp && (
                      <div className="mt-2 p-3 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 space-y-2">
                        <div className="grid grid-cols-6 gap-1 text-center text-[10px]">
                          {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((k) => (
                            <div key={k} className="rounded bg-[#151d27] py-1 border border-slate-700/70">
                              <div className="uppercase text-slate-400 font-bold">{k}</div>
                              <div className="font-extrabold text-white">{m.abilities[k]}</div>
                            </div>
                          ))}
                        </div>
                        {(m.traits || []).map((t, i) => (
                          <div key={`t-${i}`}>
                            <strong className="text-amber-300">{t.name}.</strong> {t.description}
                          </div>
                        ))}
                        {(m.actions || []).map((a, i) => (
                          <div key={`a-${i}`}>
                            <strong className="text-sky-300">{a.name}.</strong> {a.description}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            ))}

          {tab === 'items' &&
            filteredItems.map((it) => {
              const exp = expandedId === it.id;
              return (
                <div key={it.id} className="py-2.5">
                  <button
                    onClick={() => setExpandedId(exp ? null : it.id)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-sm text-white">{it.name}</span>{' '}
                      {it.isMagical && <Sparkles className="w-3.5 h-3.5 inline text-purple-400" />}
                      <div className="text-[11px] text-slate-400">
                        {it.category} {it.rarity ? `• ${it.rarity}` : ''} • {it.weight} lb. {it.cost ? `• ${it.cost}` : ''}
                      </div>
                    </div>
                    {exp ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>
                  {exp && (
                    <div className="mt-2 p-3 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                      {it.description || 'Standard equipment.'}
                    </div>
                  )}
                </div>
              );
            })}

          {tab === 'feats' &&
            filteredFeats.map((f) => {
              const exp = expandedId === f.id;
              return (
                <div key={f.id} className="py-2.5">
                  <button
                    onClick={() => setExpandedId(exp ? null : f.id)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-sm text-white">{f.name}</span>{' '}
                      {f.category && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-900/60 text-sky-200">
                          {f.category}
                        </span>
                      )}
                      {f.prerequisite && <div className="text-[11px] text-amber-300">Prerequisite: {f.prerequisite}</div>}
                    </div>
                    {exp ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>
                  {exp && (
                    <div className="mt-2 p-3 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                      {f.description || f.snippet}
                    </div>
                  )}
                </div>
              );
            })}

          {tab === 'rules' &&
            filteredRules.map((r) => {
              const exp = expandedId === r.id;
              return (
                <div key={r.id} className="py-2.5">
                  <button
                    onClick={() => setExpandedId(exp ? null : r.id)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-sm text-white flex items-center gap-1.5">
                        {r.category === 'action' ? (
                          <Swords className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-sky-400" />
                        )}
                        {r.name}
                      </span>
                      <div className="text-[10px] uppercase text-slate-400">{r.category} • {r.source}</div>
                    </div>
                    {exp ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>
                  {exp && (
                    <div className="mt-2 p-3 rounded-lg bg-[#0d1218] border border-slate-800 text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                      {r.description}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
