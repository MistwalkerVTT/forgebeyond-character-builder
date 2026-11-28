import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterSheetData } from './types/character';
import type { CompendiumCatalog } from './types/compendium';
import type { DiceRollRequest, DiceRollResult, RollMode } from './types/dice';
import { createBlankCharacter } from './engine/characterFactory';
import { computeCharacter } from './engine/characterCalculator';
import { evaluateDiceRoll } from './engine/diceEngine';
import {
  isFirebaseEnabled,
  listCharacters,
  loadCharacterById,
  removeCharacter,
  saveCharacter,
  signInWithGoogle,
  signOutPlayer,
  subscribeAuth,
  type PlayerIdentity
} from './services/storageAdapter';
import { CharacterBuilder } from './builder/CharacterBuilder';
import { CharacterSheet } from './sheet/CharacterSheet';
import { CobaltSyncModal } from './components/CobaltSyncModal';
import { DiceTray } from './components/DiceTray';
import {
  BookOpen,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Users
} from 'lucide-react';

type ViewMode = 'roster' | 'builder' | 'sheet';

const EMPTY_CATALOG: CompendiumCatalog = {
  syncedAt: null,
  cobaltConnected: false,
  counts: { species: 0, classes: 0, backgrounds: 0, feats: 0, spells: 0, items: 0 },
  species: [],
  classes: [],
  backgrounds: [],
  feats: [],
  spells: [],
  items: []
};

export function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [player, setPlayer] = useState<PlayerIdentity | null>(null);
  const [view, setView] = useState<ViewMode>('roster');
  const [characters, setCharacters] = useState<CharacterSheetData[]>([]);
  const [activeCharacter, setActiveCharacter] = useState<CharacterSheetData | null>(null);
  const [catalog, setCatalog] = useState<CompendiumCatalog>(EMPTY_CATALOG);
  const [cobaltModalOpen, setCobaltModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Dice state
  const [rollMode, setRollMode] = useState<RollMode>('normal');
  const [use3dDice, setUse3dDice] = useState(false);
  const [rollHistory, setRollHistory] = useState<DiceRollResult[]>([]);
  const [latestRoll, setLatestRoll] = useState<DiceRollResult | null>(null);
  const [showGameLog, setShowGameLog] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/compendium');
      if (res.ok) {
        const data = await res.json();
        setCatalog(data);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetchCatalog();
    const unsub = subscribeAuth((id) => setPlayer(id));
    return unsub;
  }, [fetchCatalog]);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', darkMode);
  }, [darkMode]);

  // Load characters + handle direct /sheet/:id or /builder/:id deep links
  useEffect(() => {
    if (!player) return;
    (async () => {
      const list = await listCharacters(player.uid);
      setCharacters(list);

      const path = window.location.pathname;
      const sheetMatch = path.match(/^\/sheet\/([^/]+)/);
      const builderMatch = path.match(/^\/builder\/([^/]+)/);
      const targetId = sheetMatch?.[1] || builderMatch?.[1];
      if (targetId) {
        const found = list.find((c) => c.id === targetId) || (await loadCharacterById(targetId));
        if (found) {
          setActiveCharacter(found);
          setView(builderMatch ? 'builder' : 'sheet');
        }
      }
    })();
  }, [player]);

  const navigate = (nextView: ViewMode, char?: CharacterSheetData | null) => {
    if (char !== undefined) setActiveCharacter(char);
    setView(nextView);
    const id = char ? char.id : activeCharacter?.id;
    const nextUrl = nextView === 'roster' ? '/' : `/${nextView}/${id}`;
    window.history.pushState({}, '', nextUrl);
  };

  const handleCharacterChange = (updated: CharacterSheetData) => {
    setActiveCharacter(updated);
    setCharacters((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
    });

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaving(true);
    saveTimerRef.current = window.setTimeout(async () => {
      await saveCharacter(updated);
      setSaving(false);
    }, 350);
  };

  const handleCreateCharacter = async () => {
    if (!player) return;
    const fresh = createBlankCharacter(player.uid, player.displayName);
    const saved = await saveCharacter(fresh);
    setCharacters((prev) => [saved, ...prev]);
    navigate('builder', saved);
  };

  const handleDeleteCharacter = async (id: string) => {
    await removeCharacter(id);
    setCharacters((prev) => prev.filter((c) => c.id !== id));
    if (activeCharacter?.id === id) {
      navigate('roster', null);
    }
  };

  const handleRoll = useCallback(
    (req: DiceRollRequest): number => {
      const result = evaluateDiceRoll({
        ...req,
        mode: req.mode || rollMode
      });
      setRollHistory((prev) => [result, ...prev].slice(0, 100));
      setLatestRoll(result);
      return result.total;
    },
    [rollMode]
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Global Navbar */}
      <header
        className="sticky top-0 z-40 h-14 border-b px-4 flex items-center justify-between gap-3 shadow-sm"
        style={{
          backgroundColor: 'var(--ddb-header-bg)',
          color: 'var(--ddb-header-text)',
          borderColor: 'rgba(255,255,255,0.08)'
        }}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('roster')}
            className="flex items-center gap-2 font-display font-extrabold text-lg tracking-wide cursor-pointer"
          >
            <Shield className="w-6 h-6 text-[var(--ddb-red)]" />
            <span>
              FORGE<span className="text-[var(--ddb-red)]">BEYOND</span>
            </span>
          </button>

          <nav className="flex items-center gap-1 text-xs font-bold uppercase">
            <button
              onClick={() => navigate('roster')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer flex items-center gap-1.5 ${
                view === 'roster' ? 'bg-white/15 text-white' : 'text-slate-300 hover:text-white'
              }`}
              title="My Characters"
            >
              <Users className="w-4 h-4 sm:hidden" />
              <span className="hidden sm:inline">My Characters</span>
            </button>
            <button
              onClick={() => setCobaltModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-amber-300 hover:bg-white/10 cursor-pointer"
              title="Cobalt Compendium"
            >
              <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Cobalt Compendium</span>
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {saving && <span className="text-[11px] text-emerald-400 font-semibold">Saving...</span>}

          <button
            onClick={() => setDarkMode((d) => !d)}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Toggle Light / Dark Theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-300" />}
          </button>

          {player && (
            <div className="flex items-center gap-2 text-xs">
              <span className="hidden md:inline text-slate-300 font-medium">{player.displayName}</span>
              {isFirebaseEnabled &&
                (player.isGuest ? (
                  <button
                    onClick={() => signInWithGoogle()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white font-bold uppercase cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" /> Sign In
                  </button>
                ) : (
                  <button
                    onClick={() => signOutPlayer()}
                    className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'roster' && (
          <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-display font-bold">My Characters</h1>
                <p className="text-sm text-[var(--ddb-text-muted)]">
                  Create, level up, and play full D&amp;D 5e (2024 &amp; 2014) characters powered by your Cobalt D&amp;D Beyond catalog.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCobaltModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold uppercase cursor-pointer hover:border-[var(--ddb-red)]"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <BookOpen className="w-4 h-4 text-[var(--ddb-gold)]" />
                  Sync Cobalt ({catalog.counts.items} Items)
                </button>
                <button
                  onClick={handleCreateCharacter}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase tracking-wider shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create a Character
                </button>
              </div>
            </div>

            {characters.length === 0 ? (
              <div
                className="rounded-2xl border-2 border-dashed p-12 text-center space-y-4"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <Users className="w-12 h-12 mx-auto text-[var(--ddb-red)] opacity-80" />
                <h2 className="text-xl font-display font-bold">No Characters Yet</h2>
                <p className="text-sm text-[var(--ddb-text-muted)] max-w-md mx-auto">
                  Launch the 6-step D&amp;D Beyond-style Character Builder to craft your first hero with full automatic calculations, spells, inventory, and dice rolling.
                </p>
                <button
                  onClick={handleCreateCharacter}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-sm font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Your First Character
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {characters.map((ch) => {
                  const comp = computeCharacter(ch);
                  return (
                    <div
                      key={ch.id}
                      className="rounded-xl border overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
                      style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                    >
                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {ch.avatarUrl ? (
                              <img
                                src={ch.avatarUrl}
                                alt={ch.name}
                                className="w-12 h-12 rounded-xl object-cover border border-slate-400 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-[var(--ddb-red)] text-white flex items-center justify-center font-display font-bold text-xl shrink-0">
                                {ch.name?.[0]?.toUpperCase() || '?'}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="font-display font-bold text-base truncate">{ch.name}</h3>
                              <p className="text-xs text-[var(--ddb-text-muted)] truncate">
                                Lvl {comp.totalLevel} {ch.speciesName} • {comp.classSummary}
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteCharacter(ch.id)}
                            className="p-1.5 rounded text-[var(--ddb-text-muted)] hover:text-red-500 cursor-pointer"
                            title="Delete character"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="p-1.5 rounded-lg" style={{ backgroundColor: 'var(--ddb-surface-2)' }}>
                            <div className="text-[10px] text-[var(--ddb-text-muted)] uppercase font-bold">HP</div>
                            <div className="font-extrabold">{ch.hpCurrent}/{comp.maxHp.total}</div>
                          </div>
                          <div className="p-1.5 rounded-lg" style={{ backgroundColor: 'var(--ddb-surface-2)' }}>
                            <div className="text-[10px] text-[var(--ddb-text-muted)] uppercase font-bold">AC</div>
                            <div className="font-extrabold">{comp.ac.total}</div>
                          </div>
                          <div className="p-1.5 rounded-lg" style={{ backgroundColor: 'var(--ddb-surface-2)' }}>
                            <div className="text-[10px] text-[var(--ddb-text-muted)] uppercase font-bold">Init</div>
                            <div className="font-extrabold">{comp.initiative.total >= 0 ? `+${comp.initiative.total}` : comp.initiative.total}</div>
                          </div>
                        </div>
                      </div>

                      <div
                        className="px-4 py-2.5 border-t grid grid-cols-2 gap-2"
                        style={{ backgroundColor: 'var(--ddb-surface-2)', borderColor: 'var(--ddb-border)' }}
                      >
                        <button
                          onClick={() => navigate('sheet', ch)}
                          className="py-1.5 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase cursor-pointer"
                        >
                          View Sheet
                        </button>
                        <button
                          onClick={() => navigate('builder', ch)}
                          className="py-1.5 rounded-lg border text-xs font-bold uppercase hover:border-[var(--ddb-red)] cursor-pointer"
                          style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                        >
                          Edit Builder
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {view === 'builder' && activeCharacter && (
          <CharacterBuilder
            character={activeCharacter}
            catalog={catalog}
            onChange={handleCharacterChange}
            onViewSheet={() => navigate('sheet', activeCharacter)}
            onOpenCobaltSync={() => setCobaltModalOpen(true)}
          />
        )}

        {view === 'sheet' && activeCharacter && (
          <CharacterSheet
            character={activeCharacter}
            catalog={catalog}
            onChange={handleCharacterChange}
            onEditBuilder={() => navigate('builder', activeCharacter)}
            onRoll={handleRoll}
          />
        )}
      </main>

      {/* Global Dice Tray, Floating Result Toast & Game Log */}
      <DiceTray
        rollMode={rollMode}
        onRollModeChange={setRollMode}
        use3dDice={use3dDice}
        onToggle3dDice={() => setUse3dDice((v) => !v)}
        onRoll={handleRoll}
        history={rollHistory}
        onClearHistory={() => setRollHistory([])}
        latestRoll={latestRoll}
        onDismissToast={() => setLatestRoll(null)}
        showGameLog={showGameLog}
        onToggleGameLog={() => setShowGameLog((v) => !v)}
      />

      {/* Cobalt Sync Modal */}
      <CobaltSyncModal
        open={cobaltModalOpen}
        catalog={catalog}
        onClose={() => setCobaltModalOpen(false)}
        onSynced={fetchCatalog}
      />
    </div>
  );
}

export default App;
