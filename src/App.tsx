import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterSheetData } from './types/character';
import type { CompendiumCatalog } from './types/compendium';
import type { DiceRollRequest, DiceRollResult, RollMode } from './types/dice';
import { createBlankCharacter } from './engine/characterFactory';
import { computeCharacter } from './engine/characterCalculator';
import { evaluateDiceRoll } from './engine/diceEngine';
import { playDiceRollSound } from './engine/diceAudio';
import {
  broadcastCampaignRoll,
  getSavedCampaignRoom,
  setSavedCampaignRoom,
  subscribeCampaignRolls,
  subscribeCharacterLive
} from './services/liveSync';
import {
  completeGoogleRedirectIfNeeded,
  fetchAndCacheCompendium,
  fetchAndCacheMonsters,
  listCharacters,
  loadCachedCompendium,
  loadCharacterById,
  removeCharacter,
  saveCharacter,
  signOutPlayer,
  subscribeAuth,
  syncPendingOperations,
  updateGuestDisplayName,
  type PlayerIdentity
} from './services/storageAdapter';
import { getOfflineSummary, type OfflineSummary } from './services/offlineDb';
import { CharacterBuilder } from './builder/CharacterBuilder';
import { CharacterSheet } from './sheet/CharacterSheet';
import { DiceTray } from './components/DiceTray';

const CobaltSyncModal = lazy(() => import('./components/CobaltSyncModal').then((m) => ({ default: m.CobaltSyncModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const OfflineModal = lazy(() => import('./components/OfflineModal').then((m) => ({ default: m.OfflineModal })));
const CompendiumBrowserModal = lazy(() => import('./components/CompendiumBrowserModal').then((m) => ({ default: m.CompendiumBrowserModal })));
const CampaignDashboardModal = lazy(() => import('./components/CampaignDashboardModal').then((m) => ({ default: m.CampaignDashboardModal })));
const Dice3DOverlay = lazy(() => import('./components/Dice3DOverlay').then((m) => ({ default: m.Dice3DOverlay })));
import {
  BookOpen,
  Check,
  Cloud,
  CloudOff,
  HardDrive,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Search,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Users,
  WifiOff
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
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [compendiumBrowserOpen, setCompendiumBrowserOpen] = useState(false);
  const [partyDashboardOpen, setPartyDashboardOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'party'
  );
  const [ddbImportOpen, setDdbImportOpen] = useState(false);
  const [ddbImportUrl, setDdbImportUrl] = useState('');
  const [ddbImportBusy, setDdbImportBusy] = useState(false);
  const [ddbImportErr, setDdbImportErr] = useState<string | null>(null);
  const isReadOnlyDmView = useMemo(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'dm',
    []
  );
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [offlineSummary, setOfflineSummary] = useState<OfflineSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [rosterFilter, setRosterFilter] = useState<'all' | 'mine'>('all');
  const [rosterSearch, setRosterSearch] = useState('');
  const [hydratingDeepLink, setHydratingDeepLink] = useState<boolean>(() =>
    typeof window !== 'undefined' && /^\/(sheet|builder)\/[^/]+/.test(window.location.pathname)
  );

  // Dice state (3D Physics Dice ported from MistWalker ON by default!)
  const [rollMode, setRollMode] = useState<RollMode>('normal');
  const [use3dDice, setUse3dDice] = useState(true);
  const [diceSoundEnabled, setDiceSoundEnabled] = useState(true);
  const [campaignRoom, setCampaignRoom] = useState<string>(() => getSavedCampaignRoom());
  const [undoStack, setUndoStack] = useState<CharacterSheetData[]>([]);
  const [rollHistory, setRollHistory] = useState<DiceRollResult[]>([]);
  const [latestRoll, setLatestRoll] = useState<DiceRollResult | null>(null);
  const [showGameLog, setShowGameLog] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const lastLocalSaveAtRef = useRef<number>(0);
  const latestLocalUpdatedAtRef = useRef<string>('');
  const pendingSaveCharRef = useRef<CharacterSheetData | null>(null);

  const refreshOfflineSummary = useCallback(async () => {
    const summary = await getOfflineSummary();
    setOfflineSummary(summary);
  }, []);

  const fetchCatalog = useCallback(async () => {
    // Load cached compendium from IndexedDB immediately so offline / slow boot is instant
    const cached = await loadCachedCompendium();
    if (cached && (cached.counts.spells > 0 || cached.counts.items > 0)) {
      setCatalog(cached);
    }
    // Then refresh from server when online and persist back to IndexedDB
    const fresh = await fetchAndCacheCompendium();
    if (fresh) {
      setCatalog(fresh);
    }
    // Also warm the offline Bestiary cache in the background
    fetchAndCacheMonsters()
      .then(() => refreshOfflineSummary())
      .catch(() => {});
    await refreshOfflineSummary();
  }, [refreshOfflineSummary]);

  const handleSyncPending = useCallback(async () => {
    const { synced } = await syncPendingOperations();
    if (synced > 0 && player) {
      const list = await listCharacters(player.uid);
      setCharacters(list);
    }
    await refreshOfflineSummary();
  }, [player, refreshOfflineSummary]);

  const handleRefreshOfflineCache = useCallback(async () => {
    await fetchCatalog();
    if (player) {
      const list = await listCharacters(player.uid);
      setCharacters(list);
    }
    await refreshOfflineSummary();
  }, [fetchCatalog, player, refreshOfflineSummary]);

  useEffect(() => {
    fetchCatalog();
    completeGoogleRedirectIfNeeded().then((u) => {
      if (u) setPlayer(u);
    });
    const unsub = subscribeAuth((id) => setPlayer(id));
    return unsub;
  }, [fetchCatalog]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      handleSyncPending().catch(() => {});
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [handleSyncPending]);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', darkMode);
  }, [darkMode]);

  // Load characters + handle direct /sheet/:id or /builder/:id deep links
  useEffect(() => {
    if (!player) return;
    let cancelled = false;
    (async () => {
      const path = window.location.pathname;
      const sheetMatch = path.match(/^\/sheet\/([^/]+)/);
      const builderMatch = path.match(/^\/builder\/([^/]+)/);
      const targetId = sheetMatch?.[1] || builderMatch?.[1];

      const [list, directChar] = await Promise.all([
        listCharacters(player.uid),
        targetId ? loadCharacterById(targetId) : Promise.resolve(null)
      ]);
      if (cancelled) return;

      const mergedList =
        directChar && !list.some((c) => c.id === directChar.id)
          ? [directChar, ...list]
          : list;
      setCharacters(mergedList);

      if (targetId) {
        const found = mergedList.find((c) => c.id === targetId) || directChar;
        if (found) {
          latestLocalUpdatedAtRef.current = found.updatedAt || '';
          setActiveCharacter(found);
          setView(builderMatch ? 'builder' : 'sheet');
        }
      }
      setHydratingDeepLink(false);
      await refreshOfflineSummary();
    })();
    return () => {
      cancelled = true;
    };
  }, [player, refreshOfflineSummary]);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveCharRef.current;
    if (pending) {
      pendingSaveCharRef.current = null;
      lastLocalSaveAtRef.current = Date.now();
      saveCharacter(pending)
        .then(() => {
          lastLocalSaveAtRef.current = Date.now();
          setSaving(false);
          setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
          refreshOfflineSummary();
        })
        .catch(() => setSaving(false));
    }
  }, [refreshOfflineSummary]);

  const navigate = (nextView: ViewMode, char?: CharacterSheetData | null) => {
    flushPendingSave();
    if (char !== undefined) {
      setActiveCharacter(char);
      latestLocalUpdatedAtRef.current = char?.updatedAt || '';
    }
    setView(nextView);
    const id = char ? char.id : activeCharacter?.id;
    const nextUrl = nextView === 'roster' ? '/' : `/${nextView}/${id}`;
    window.history.pushState({}, '', nextUrl);
  };

  // Subscribe to real-time SSE character updates (syncs phone <-> laptop <-> ?view=dm live)
  // Keep connection stable across builder <-> sheet switches; only tear down on roster or character switch.
  const isRosterView = view === 'roster';
  useEffect(() => {
    if (!activeCharacter?.id || isRosterView) return;
    return subscribeCharacterLive(activeCharacter.id, (remoteChar) => {
      // Ignore our own echo within 2.5s of a local save or if a pending save is in-flight
      if (pendingSaveCharRef.current || Date.now() - lastLocalSaveAtRef.current < 2500) return;
      if (
        remoteChar.updatedAt &&
        latestLocalUpdatedAtRef.current &&
        remoteChar.updatedAt <= latestLocalUpdatedAtRef.current
      ) {
        return;
      }
      latestLocalUpdatedAtRef.current = remoteChar.updatedAt || '';
      setActiveCharacter(remoteChar);
      setCharacters((prev) => prev.map((c) => (c.id === remoteChar.id ? remoteChar : c)));
    });
  }, [activeCharacter?.id, isRosterView]);

  // Subscribe to Shared Campaign Room Game Log over SSE
  useEffect(() => {
    if (!campaignRoom.trim()) return;
    return subscribeCampaignRolls(
      campaignRoom,
      (incomingRoll) => {
        setRollHistory((prev) => (prev.some((r) => r.id === incomingRoll.id) ? prev : [incomingRoll, ...prev].slice(0, 100)));
      },
      (backlog) => {
        setRollHistory((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          const merged = [...prev, ...backlog.filter((r) => !seen.has(r.id))];
          return merged.slice(0, 100);
        });
      }
    );
  }, [campaignRoom]);

  const handleCharacterChange = (updated: CharacterSheetData, skipUndo = false) => {
    const stamped: CharacterSheetData = { ...updated, updatedAt: new Date().toISOString() };
    if (!skipUndo && activeCharacter && activeCharacter.id === stamped.id) {
      setUndoStack((prev) => [activeCharacter, ...prev].slice(0, 20));
    }
    lastLocalSaveAtRef.current = Date.now();
    latestLocalUpdatedAtRef.current = stamped.updatedAt;
    pendingSaveCharRef.current = stamped;
    setActiveCharacter(stamped);
    setCharacters((prev) => {
      const exists = prev.some((c) => c.id === stamped.id);
      return exists ? prev.map((c) => (c.id === stamped.id ? stamped : c)) : [stamped, ...prev];
    });

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaving(true);
    saveTimerRef.current = window.setTimeout(async () => {
      saveTimerRef.current = null;
      pendingSaveCharRef.current = null;
      lastLocalSaveAtRef.current = Date.now();
      await saveCharacter(stamped);
      lastLocalSaveAtRef.current = Date.now();
      setSaving(false);
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      refreshOfflineSummary();
    }, 350);
  };

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [last, ...rest] = prev;
      handleCharacterChange(last, true);
      return rest;
    });
  }, []);

  // Ctrl+Z keyboard shortcut for Sheet Undo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && view !== 'roster') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, handleUndo]);

  const handleManualSave = async () => {
    if (!activeCharacter) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaving(true);
    await saveCharacter(activeCharacter);
    setSaving(false);
    setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    refreshOfflineSummary();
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
      if (diceSoundEnabled) {
        playDiceRollSound({
          isNat20: result.isNat20,
          isNat1: result.isNat1,
          diceCount: result.dice.length
        });
      }
      setRollHistory((prev) => [result, ...prev].slice(0, 100));
      setLatestRoll(result);
      if (campaignRoom.trim()) {
        broadcastCampaignRoll(campaignRoom, result);
      }
      return result.total;
    },
    [rollMode, diceSoundEnabled, campaignRoom]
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
              onClick={() => setCompendiumBrowserOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-sky-300 hover:bg-white/10 cursor-pointer"
              title="Browse Offline Compendium (Spells, Monsters, Items, Feats, Rules)"
            >
              <BookOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Compendium</span>
            </button>
            <button
              onClick={() => setCobaltModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-amber-300 hover:bg-white/10 cursor-pointer"
              title="Cobalt Compendium"
            >
              <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Cobalt Compendium</span>
            </button>
            <button
              onClick={() => setPartyDashboardOpen(true)}
              className="px-2.5 sm:px-3 py-1.5 rounded hover:bg-white/10 transition cursor-pointer flex items-center gap-1.5 text-emerald-300"
              title="Open Live Campaign Party DM Screen"
            >
              <Users className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Party DM</span>
            </button>
            {characters.length > 1 && view !== 'roster' && activeCharacter && (
              <select
                value={activeCharacter.id}
                onChange={(e) => {
                  const next = characters.find((c) => c.id === e.target.value);
                  if (next) navigate(view, next);
                }}
                title="Quick Switch Character"
                className="hidden md:block ml-1 px-2 py-1 rounded bg-white/10 border border-slate-600 text-[11px] font-bold text-slate-100 cursor-pointer max-w-[160px]"
              >
                {characters.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#12171e] text-white">
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setOfflineModalOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
              !isOnline
                ? 'border-amber-500/60 bg-amber-950/60 text-amber-300'
                : (offlineSummary?.pendingCount ?? 0) > 0
                  ? 'border-amber-500/50 bg-amber-950/40 text-amber-200'
                  : offlineSummary?.compendiumCachedAt
                    ? 'border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/50 text-sky-300'
                    : 'border-slate-600 bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
            title={
              !isOnline
                ? 'Offline Mode — all edits are saved locally and will sync when back online'
                : 'Offline Cache & Backup'
            }
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline</span>
              </>
            ) : (offlineSummary?.pendingCount ?? 0) > 0 ? (
              <>
                <CloudOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{offlineSummary?.pendingCount} Pending</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline Ready</span>
              </>
            )}
          </button>

          {activeCharacter && view !== 'roster' && undoStack.length > 0 && !isReadOnlyDmView && (
            <button
              onClick={handleUndo}
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/60 text-[11px] font-bold text-amber-200 cursor-pointer"
              title="Undo last sheet edit (Ctrl+Z)"
            >
              ↶ Undo ({undoStack.length})
            </button>
          )}

          {activeCharacter && view !== 'roster' && (
            <button
              onClick={handleManualSave}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-950/50 hover:bg-emerald-900/60 text-[11px] font-bold text-emerald-300 cursor-pointer"
              title={isOnline ? 'Saved to cloud & offline cache' : 'Saved locally offline'}
            >
              {saving ? (
                <>
                  <Cloud className="w-3.5 h-3.5 animate-pulse" /> Saving...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />{' '}
                  {lastSavedAt ? `${isOnline ? 'Saved' : 'Local'} ${lastSavedAt}` : isOnline ? 'Saved' : 'Local'}
                </>
              )}
            </button>
          )}

          <button
            onClick={() => setDarkMode((d) => !d)}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Toggle Light / Dark Theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-300" />}
          </button>

          {player && (
            <div className="flex items-center gap-2 text-xs">
              {player.photoURL && !player.isGuest && (
                <img
                  src={player.photoURL}
                  alt={player.displayName}
                  className="w-7 h-7 rounded-full border border-slate-500 object-cover"
                  referrerPolicy="no-referrer"
                />
              )}
              <span className="hidden md:inline text-slate-300 font-medium">{player.displayName}</span>
              {player.isGuest ? (
                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white font-bold uppercase cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </button>
              ) : (
                <button
                  onClick={async () => {
                    const guest = await signOutPlayer();
                    setPlayer(guest);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-bold uppercase cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {hydratingDeepLink && (
          <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-2 text-[var(--ddb-text-muted)]">
            <div className="text-sm font-bold uppercase tracking-wider text-sky-400 animate-pulse">
              Loading Character Sheet...
            </div>
            <p className="text-xs">Hydrating live sheet &amp; offline cache.</p>
          </div>
        )}
        {!hydratingDeepLink && view === 'roster' && (
          <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-display font-bold">My Characters</h1>
                <p className="text-sm text-[var(--ddb-text-muted)]">
                  Create, level up, and play full D&amp;D 5e (2024 &amp; 2014) characters powered by your Cobalt D&amp;D Beyond catalog.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setDdbImportOpen((v) => !v);
                    setDdbImportErr(null);
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold uppercase cursor-pointer hover:border-sky-400"
                  style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
                >
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  Import DDB URL
                </button>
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

            {/* 1-Click D&D Beyond Character URL Importer */}
            {ddbImportOpen && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!ddbImportUrl.trim() || !player) return;
                  setDdbImportBusy(true);
                  setDdbImportErr(null);
                  try {
                    const res = await fetch('/api/cobalt/import-character', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        urlOrId: ddbImportUrl.trim(),
                        ownerId: player.uid,
                        ownerName: player.displayName
                      })
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Import failed');
                    if (data.character) {
                      setCharacters((prev) => [data.character, ...prev.filter((c) => c.id !== data.character.id)]);
                      setDdbImportUrl('');
                      setDdbImportOpen(false);
                      navigate('sheet', data.character);
                    }
                  } catch (err: any) {
                    setDdbImportErr(err?.message || 'Could not import character');
                  } finally {
                    setDdbImportBusy(false);
                  }
                }}
                className="p-4 rounded-xl border space-y-2"
                style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
              >
                <div className="text-xs font-bold uppercase text-sky-400">Import Character from D&amp;D Beyond URL</div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={ddbImportUrl}
                    onChange={(e) => setDdbImportUrl(e.target.value)}
                    placeholder="Paste https://www.dndbeyond.com/characters/123456789 or Character ID"
                    className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border text-xs bg-transparent"
                    style={{ borderColor: 'var(--ddb-border)' }}
                  />
                  <button
                    type="submit"
                    disabled={ddbImportBusy}
                    className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold uppercase cursor-pointer"
                  >
                    {ddbImportBusy ? 'Importing...' : 'Import Character'}
                  </button>
                </div>
                {ddbImportErr && <div className="text-xs text-red-400 font-semibold">{ddbImportErr}</div>}
              </form>
            )}

            {/* Player Handle + Roster Filter & Search */}
            <div
              className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setRosterFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                    rosterFilter === 'all' ? 'bg-[var(--ddb-red)] text-white' : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                  }`}
                >
                  All Saved ({characters.length})
                </button>
                <button
                  onClick={() => setRosterFilter('mine')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                    rosterFilter === 'mine' ? 'bg-[var(--ddb-red)] text-white' : 'bg-black/5 dark:bg-white/5 text-[var(--ddb-text-muted)]'
                  }`}
                >
                  My Characters ({characters.filter((c) => c.ownerId === player?.uid).length})
                </button>
                {player && (
                  <label className="flex items-center gap-1.5 text-xs text-[var(--ddb-text-muted)] ml-1">
                    <span className="font-bold uppercase text-[10px]">Player Name:</span>
                    <input
                      type="text"
                      value={player.displayName}
                      onChange={(e) => {
                        const updated = updateGuestDisplayName(e.target.value);
                        setPlayer(updated);
                      }}
                      className="px-2 py-1 rounded border bg-transparent text-xs font-bold text-[var(--ddb-text)] w-32"
                      style={{ borderColor: 'var(--ddb-border)' }}
                      placeholder="Your name..."
                    />
                  </label>
                )}
              </div>

              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--ddb-text-muted)]" />
                <input
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search saved characters..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border bg-transparent text-xs"
                  style={{ borderColor: 'var(--ddb-border)' }}
                />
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
                  Launch the 5-step D&amp;D Beyond-style Character Builder to craft your first hero — every creation is automatically saved on the server so you can access it later from any device.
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
                {characters
                  .filter((ch) => (rosterFilter === 'mine' ? ch.ownerId === player?.uid : true))
                  .filter((ch) => {
                    const q = rosterSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      ch.name.toLowerCase().includes(q) ||
                      (ch.speciesName || '').toLowerCase().includes(q) ||
                      (ch.ownerName || '').toLowerCase().includes(q) ||
                      ch.classes.some((c) => c.className.toLowerCase().includes(q))
                    );
                  })
                  .map((ch) => {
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
            readOnly={isReadOnlyDmView}
            onChange={(next) => {
              if (!isReadOnlyDmView) handleCharacterChange(next);
            }}
            onEditBuilder={() => {
              if (!isReadOnlyDmView) navigate('builder', activeCharacter);
            }}
            onRoll={handleRoll}
          />
        )}
      </main>

      {/* MistWalker 3D Physics Dice Overlay (Lazy-loaded Three.js + Cannon-es) */}
      {use3dDice && latestRoll && (
        <Suspense fallback={null}>
          <Dice3DOverlay
            latestRoll={latestRoll}
            enabled={use3dDice}
            sheetTheme={activeCharacter?.sheetTheme}
          />
        </Suspense>
      )}

      {/* Global Dice Tray, Floating Result Toast & Game Log */}
      <DiceTray
        rollMode={rollMode}
        onRollModeChange={setRollMode}
        use3dDice={use3dDice}
        onToggle3dDice={() => setUse3dDice((v) => !v)}
        soundEnabled={diceSoundEnabled}
        onToggleSound={() => setDiceSoundEnabled((v) => !v)}
        campaignRoom={campaignRoom}
        onCampaignRoomChange={(room) => {
          setCampaignRoom(room);
          setSavedCampaignRoom(room);
        }}
        onRoll={handleRoll}
        history={rollHistory}
        onClearHistory={() => setRollHistory([])}
        latestRoll={latestRoll}
        onDismissToast={() => setLatestRoll(null)}
        showGameLog={showGameLog}
        onToggleGameLog={() => setShowGameLog((v) => !v)}
      />

      <Suspense fallback={null}>
        {cobaltModalOpen && (
          <CobaltSyncModal
            open={cobaltModalOpen}
            catalog={catalog}
            onClose={() => setCobaltModalOpen(false)}
            onSynced={fetchCatalog}
          />
        )}

        {authModalOpen && (
          <AuthModal
            open={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onAuthenticated={(signedInPlayer) => setPlayer(signedInPlayer)}
          />
        )}

        {compendiumBrowserOpen && (
          <CompendiumBrowserModal
            open={compendiumBrowserOpen}
            catalog={catalog}
            onClose={() => setCompendiumBrowserOpen(false)}
          />
        )}

        {partyDashboardOpen && (
          <CampaignDashboardModal
            open={partyDashboardOpen}
            characters={characters}
            campaignRoom={campaignRoom}
            onCampaignRoomChange={(room) => {
              setCampaignRoom(room);
              setSavedCampaignRoom(room);
            }}
            rollHistory={rollHistory}
            onRemoteCharacterUpdate={(remote) => {
              setCharacters((prev) => prev.map((c) => (c.id === remote.id ? remote : c)));
              setActiveCharacter((prev) => (prev && prev.id === remote.id ? remote : prev));
            }}
            onOpenSheet={(char) => navigate('sheet', char)}
            onClose={() => setPartyDashboardOpen(false)}
          />
        )}

        {offlineModalOpen && (
          <OfflineModal
            open={offlineModalOpen}
            isOnline={isOnline}
            summary={offlineSummary}
            onClose={() => setOfflineModalOpen(false)}
            onRefreshCache={handleRefreshOfflineCache}
            onSyncPending={handleSyncPending}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
