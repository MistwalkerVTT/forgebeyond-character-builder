import React, { useEffect } from 'react';
import { Dices, Settings2, TrendingDown, TrendingUp } from 'lucide-react';
import type { DiceRollRequest, RollMode } from '../types/dice';

export interface RollContextMenuState {
  x: number;
  y: number;
  request: DiceRollRequest;
  onCustomize?: () => void;
}

interface RollContextMenuProps {
  menu: RollContextMenuState | null;
  onRoll: (req: DiceRollRequest) => void;
  onClose: () => void;
}

export const RollContextMenu: React.FC<RollContextMenuProps> = ({ menu, onRoll, onClose }) => {
  useEffect(() => {
    if (!menu) return;
    const handleDismiss = () => onClose();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('click', handleDismiss);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleDismiss);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const left = Math.min(menu.x, typeof window !== 'undefined' ? window.innerWidth - 190 : menu.x);
  const top = Math.min(menu.y, typeof window !== 'undefined' ? window.innerHeight - 190 : menu.y);

  const fire = (mode: RollMode) => {
    onRoll({ ...menu.request, mode });
    onClose();
  };

  return (
    <div
      className="fixed z-[60] w-44 rounded-xl border border-slate-600 bg-[#141b24] text-slate-100 shadow-2xl py-1.5 text-xs overflow-hidden"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-800 truncate">
        {menu.request.label}
      </div>
      <button
        onClick={() => fire('advantage')}
        className="w-full px-3 py-2 flex items-center gap-2 hover:bg-emerald-900/50 text-emerald-300 font-bold cursor-pointer text-left"
      >
        <TrendingUp className="w-3.5 h-3.5" /> Advantage
      </button>
      <button
        onClick={() => fire('normal')}
        className="w-full px-3 py-2 flex items-center gap-2 hover:bg-white/10 text-slate-100 font-bold cursor-pointer text-left"
      >
        <Dices className="w-3.5 h-3.5 text-amber-400" /> Flat Roll
      </button>
      <button
        onClick={() => fire('disadvantage')}
        className="w-full px-3 py-2 flex items-center gap-2 hover:bg-red-900/50 text-red-300 font-bold cursor-pointer text-left"
      >
        <TrendingDown className="w-3.5 h-3.5" /> Disadvantage
      </button>
      {menu.onCustomize && (
        <button
          onClick={() => {
            menu.onCustomize?.();
            onClose();
          }}
          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-sky-900/50 text-sky-300 font-bold border-t border-slate-800 cursor-pointer text-left"
        >
          <Settings2 className="w-3.5 h-3.5" /> Customize
        </button>
      )}
    </div>
  );
};
