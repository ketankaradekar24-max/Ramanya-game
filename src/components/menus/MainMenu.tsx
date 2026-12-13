import React from 'react';
import { Play, RotateCcw, Settings, Users, Map as MapIcon } from 'lucide-react';
import { MISSION_DANDAKA_DISCLAIMER } from '../../data/missions/dandakaMissionData';
import type { SaveData } from '../../game/core/types';

interface MainMenuProps {
  savedGame: SaveData | null;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenWorldMap: () => void;
  onOpenSettings: () => void;
  onOpenRegistry: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  savedGame,
  onStartNew,
  onContinue,
  onOpenWorldMap,
  onOpenSettings,
  onOpenRegistry,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-start bg-gradient-to-r from-[#090c0a]/92 via-[#090c0a]/65 to-transparent p-6 sm:p-12">
      <div className="max-w-lg space-y-6">
        <div>
          <div className="text-xs font-medium tracking-widest text-amber-300/90">
            PHASE 1.5 · DANDAKARANYA, PANCHAVATI &amp; CHITRAKUTA
          </div>
          <h1 className="font-display mt-2 text-3xl sm:text-5xl font-semibold tracking-wide text-stone-100 text-balance">
            Ramayana: The Epic of Dharma
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-300">
            Enter the ancient woodland as Shri Rama armed with the Kodanda Bow and Royal Khanda.
            Master ranged and melee combat, awaken divine astras at the stone shrine, and explore
            the complete 7-Kanda Ramayana World Atlas.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:max-w-xs">
          {savedGame && (
            <button
              type="button"
              onClick={onContinue}
              className="flex items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>Continue Mission</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartNew}
            className={`flex items-center justify-center gap-2.5 rounded-lg px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
              savedGame
                ? 'border border-amber-300/35 bg-[#141916]/90 text-stone-100 hover:bg-[#1c231f]'
                : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
            }`}
          >
            {savedGame ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{savedGame ? 'New Mission' : 'Play Mission'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorldMap}
            className="flex items-center justify-center gap-2.5 rounded-lg border border-amber-300/30 bg-[#121614]/85 px-5 py-2.5 text-sm font-medium text-amber-200 transition-colors hover:border-amber-300/60 hover:text-amber-100 whitespace-nowrap"
          >
            <MapIcon className="h-4 w-4 text-amber-300" />
            <span>Ramayana World Map</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-[#121614]/85 px-5 py-2.5 text-sm font-medium text-stone-200 transition-colors hover:border-amber-200/35 hover:text-white whitespace-nowrap"
          >
            <Settings className="h-4 w-4 text-amber-300" />
            <span>Graphics &amp; Controls</span>
          </button>

          <button
            type="button"
            onClick={onOpenRegistry}
            className="flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-[#121614]/85 px-5 py-2.5 text-sm font-medium text-stone-200 transition-colors hover:border-amber-200/35 hover:text-white whitespace-nowrap"
          >
            <Users className="h-4 w-4 text-amber-300" />
            <span>Cast, Story &amp; Quality Audit</span>
          </button>
        </div>

        <p className="max-w-md text-[11px] leading-relaxed text-stone-400">
          {MISSION_DANDAKA_DISCLAIMER}
        </p>
      </div>
    </div>
  );
};
