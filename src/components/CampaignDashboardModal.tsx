import React, { useEffect, useMemo } from 'react';
import { Eye, Heart, Shield, Sparkles, Users, X, Zap } from 'lucide-react';
import type { CharacterSheetData } from '../types/character';
import type { DiceRollResult } from '../types/dice';
import { computeCharacter, formatSigned } from '../engine/characterCalculator';
import { subscribeCharacterLive } from '../services/liveSync';

interface CampaignDashboardModalProps {
  open: boolean;
  characters: CharacterSheetData[];
  campaignRoom: string;
  onCampaignRoomChange: (room: string) => void;
  rollHistory: DiceRollResult[];
  onRemoteCharacterUpdate: (updated: CharacterSheetData) => void;
  onOpenSheet: (char: CharacterSheetData) => void;
  onClose: () => void;
}

export const CampaignDashboardModal: React.FC<CampaignDashboardModalProps> = ({
  open,
  characters,
  campaignRoom,
  onCampaignRoomChange,
  rollHistory,
  onRemoteCharacterUpdate,
  onOpenSheet,
  onClose
}) => {
  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Subscribe to live SSE updates for up to 8 party characters while the DM Dashboard is open
  const watchedIdsKey = useMemo(
    () =>
      characters
        .slice(0, 8)
        .map((c) => c.id)
        .join(','),
    [characters]
  );

  useEffect(() => {
    if (!open || !watchedIdsKey) return;
    const ids = watchedIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((id) =>
      subscribeCharacterLive(id, (remote) => {
        onRemoteCharacterUpdate(remote);
      })
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [open, watchedIdsKey, onRemoteCharacterUpdate]);

  const partyStats = useMemo(
    () =>
      characters.map((ch) => ({
        char: ch,
        comp: computeCharacter(ch)
      })),
    [characters]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[90vh] rounded-2xl border border-slate-700 bg-[#0f151d] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-700 bg-[#0b1017] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-white leading-tight flex items-center gap-2">
                Campaign Party DM Screen
                <span className="text-[10px] font-sans font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  ● LIVE SSE
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Real-time party HP, AC, Passives, Conditions, Concentration &amp; shared Campaign Roll Feed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              value={campaignRoom}
              onChange={(e) => onCampaignRoomChange(e.target.value)}
              placeholder="Campaign Room (e.g. osmorton)"
              className="px-2.5 py-1.5 rounded-lg border border-slate-600 bg-[#141c27] text-xs text-white placeholder-slate-500 w-48 focus:outline-none focus:border-amber-400"
            />
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              title="Close DM Screen (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Party Grid + Live Roll Feed */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Party Cards */}
          <div className="lg:col-span-8 overflow-y-auto p-4 space-y-3">
            {partyStats.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">
                No characters in your roster yet. Create or import a character to see them live on the DM Screen.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {partyStats.map(({ char, comp }) => {
                  const hpPct = Math.max(0, Math.min(100, Math.round((char.hpCurrent / Math.max(1, comp.maxHp.total)) * 100)));
                  const hpColor = hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500';
                  const activeWs = char.activeWildShapeId
                    ? char.extras.find((e) => e.id === char.activeWildShapeId)
                    : null;

                  return (
                    <div
                      key={char.id}
                      className="rounded-xl border border-slate-700/90 bg-[#141c27] p-3.5 space-y-3 hover:border-amber-400/60 transition"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-600 overflow-hidden shrink-0 flex items-center justify-center">
                            {char.avatarUrl ? (
                              <img src={char.avatarUrl} alt={char.name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-display font-bold text-base text-slate-300">
                                {char.name?.[0]?.toUpperCase() || '?'}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-base text-white truncate">{char.name}</div>
                            <div className="text-[11px] text-amber-300 font-semibold truncate">
                              Lvl {comp.totalLevel} • {comp.classSummary}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{char.speciesName}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              onClose();
                              onOpenSheet(char);
                            }}
                            className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-extrabold uppercase cursor-pointer"
                          >
                            Sheet
                          </button>
                          <a
                            href={`/sheet/${char.id}?view=dm`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded border border-slate-600 hover:border-amber-400 text-slate-200 text-[10px] font-bold uppercase"
                            title="Open Read-Only DM View in new tab"
                          >
                            DM Tab
                          </a>
                        </div>
                      </div>

                      {/* HP Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1 text-slate-300">
                            <Heart className="w-3.5 h-3.5 text-red-400" /> HP
                          </span>
                          <span>
                            <span className="text-white">{char.hpCurrent}</span>
                            <span className="text-slate-400"> / {comp.maxHp.total}</span>
                            {char.hpTemp > 0 && <span className="text-sky-300 ml-1">(+{char.hpTemp} temp)</span>}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className={`h-full ${hpColor} transition-all`} style={{ width: `${hpPct}%` }} />
                        </div>
                      </div>

                      {/* Core Combat + Passives Grid */}
                      <div className="grid grid-cols-5 gap-1.5 text-center">
                        <div className="rounded-lg bg-[#0d131b] border border-slate-800 py-1.5 px-1">
                          <div className="text-[9px] font-bold uppercase text-slate-400 flex items-center justify-center gap-0.5">
                            <Shield className="w-2.5 h-2.5 text-amber-400" /> AC
                          </div>
                          <div className="text-sm font-extrabold text-white">{comp.ac.total}</div>
                        </div>
                        <div className="rounded-lg bg-[#0d131b] border border-slate-800 py-1.5 px-1">
                          <div className="text-[9px] font-bold uppercase text-slate-400 flex items-center justify-center gap-0.5">
                            <Eye className="w-2.5 h-2.5 text-sky-400" /> PP
                          </div>
                          <div className="text-sm font-extrabold text-white">{comp.passives.perception}</div>
                        </div>
                        <div className="rounded-lg bg-[#0d131b] border border-slate-800 py-1.5 px-1">
                          <div className="text-[9px] font-bold uppercase text-slate-400">Inv</div>
                          <div className="text-sm font-extrabold text-white">{comp.passives.investigation}</div>
                        </div>
                        <div className="rounded-lg bg-[#0d131b] border border-slate-800 py-1.5 px-1">
                          <div className="text-[9px] font-bold uppercase text-slate-400">Ins</div>
                          <div className="text-sm font-extrabold text-white">{comp.passives.insight}</div>
                        </div>
                        <div className="rounded-lg bg-[#0d131b] border border-slate-800 py-1.5 px-1">
                          <div className="text-[9px] font-bold uppercase text-slate-400">
                            {comp.spellcasting.hasSpellcasting ? 'DC' : 'Init'}
                          </div>
                          <div className="text-sm font-extrabold text-amber-300">
                            {comp.spellcasting.hasSpellcasting
                              ? comp.spellcasting.spellSaveDc
                              : formatSigned(comp.initiative.total)}
                          </div>
                        </div>
                      </div>

                      {/* Live Status Badges (Concentration, Wild Shape, Conditions, Exhaustion) */}
                      {(char.concentratingOn || activeWs || char.activeConditions.length > 0 || char.exhaustion > 0) && (
                        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800">
                          {char.concentratingOn && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-200 text-[10px] font-bold flex items-center gap-1">
                              <Sparkles className="w-3 h-3" /> Conc: {char.concentratingOn}
                            </span>
                          )}
                          {activeWs && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 text-[10px] font-bold">
                              Form: {activeWs.name} ({activeWs.hpCurrent}/{activeWs.hpMax})
                            </span>
                          )}
                          {char.activeConditions.map((cond) => (
                            <span
                              key={cond}
                              className="px-2 py-0.5 rounded bg-red-900/70 border border-red-500/50 text-red-200 text-[10px] font-bold"
                            >
                              {cond}
                            </span>
                          ))}
                          {char.exhaustion > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-900/70 border border-amber-500/50 text-amber-200 text-[10px] font-bold">
                              Exhaustion {char.exhaustion}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: Live Campaign Roll Feed */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0c1118] flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> Live Roll Feed
              </div>
              <span className="text-[10px] text-slate-400">
                {campaignRoom ? `Room: ${campaignRoom}` : 'Local session'}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {rollHistory.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-10">
                  Set a Campaign Room name above (same as your players) to watch live table rolls stream here in real time.
                </div>
              ) : (
                rollHistory.slice(0, 40).map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-lg border border-slate-800 bg-[#131a24] text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-100 truncate">
                        {r.characterName ? `${r.characterName} — ` : ''}
                        {r.label}
                      </span>
                      <span
                        className={`text-base font-extrabold shrink-0 ${
                          r.isNat20 || r.rollType === 'healing'
                            ? 'text-emerald-400'
                            : r.isNat1
                              ? 'text-red-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {r.total}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
                      <span>
                        {r.formula} → [{r.dice.map((d) => (d.dropped ? `(${d.value})` : d.value)).join(',')}]
                      </span>
                      {r.damageType && <span className="uppercase">{r.damageType}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
