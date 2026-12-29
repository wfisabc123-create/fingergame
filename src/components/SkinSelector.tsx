import React from 'react';
import { Check, Hand } from 'lucide-react';
import { HAND_SKINS } from '../game/skins';
import type { HandSkinProfile } from '../game/types';
import { RealisticHand } from './RealisticHand';

interface SkinSelectorProps {
  selectedId: string;
  onSelect: (skin: HandSkinProfile) => void;
  compact?: boolean;
}

export const SkinSelector: React.FC<SkinSelectorProps> = ({
  selectedId,
  onSelect,
  compact = false,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-black text-stone-300">
          <Hand className="w-3.5 h-3.5 text-amber-400" />
          <span>내 손 스타일 선택</span>
        </div>
        <span className="text-[11px] text-stone-400">
          {HAND_SKINS.find((s) => s.id === selectedId)?.subtitle}
        </span>
      </div>

      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3 sm:grid-cols-6'
        }`}
      >
        {HAND_SKINS.map((skin) => {
          const active = skin.id === selectedId;
          return (
            <button
              key={skin.id}
              type="button"
              onClick={() => onSelect(skin)}
              className={`relative flex flex-col items-center rounded-xl border p-2 transition-all active:scale-95 ${
                active
                  ? 'bg-amber-400/15 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                  : 'bg-stone-900/70 border-stone-800 hover:border-stone-600'
              }`}
            >
              {active && (
                <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </div>
              )}
              <div className={compact ? 'scale-[0.72] -my-5' : 'scale-[0.8] -my-4'}>
                <RealisticHand
                  count={2}
                  side="left"
                  perspective="player"
                  skin={skin}
                  compact
                />
              </div>
              <span
                className={`mt-1 text-[11px] font-black truncate max-w-full ${
                  active ? 'text-amber-300' : 'text-stone-300'
                }`}
              >
                {skin.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
