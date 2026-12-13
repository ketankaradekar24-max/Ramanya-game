import React from 'react';
import { Play, RotateCcw, Settings, Users, Home, Map as MapIcon } from 'lucide-react';

interface PauseMenuProps {
  regionName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenWorldMap: () => void;
  onOpenSettings: () => void;
  onOpenRegistry: () => void;
  onReturnToTitle: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  regionName,
  onResume,
  onRestart,
  onOpenWorldMap,
  onOpenSettings,
  onOpenRegistry,
  onReturnToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm rounded-xl border border-amber-200/20 bg-[#111513] p-6 shadow-2xl">
        <h2 className="font-display text-center text-2xl font-semibold text-stone-100">
          Mission Paused
        </h2>
        <p className="mt-1 text-center text-xs text-stone-400">{regionName}</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400"
          >
            <Play className="h-4 w-4" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorldMap}
            className="flex items-center justify-center gap-2 rounded-lg border border-amber-300/30 bg-stone-900/80 px-4 py-2.5 text-sm font-medium text-amber-200 hover:bg-stone-800"
          >
            <MapIcon className="h-4 w-4 text-amber-300" />
            <span>Ramayana World Map</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900/80 px-4 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800"
          >
            <RotateCcw className="h-4 w-4 text-amber-300" />
            <span>Restart Mission</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900/80 px-4 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800"
          >
            <Settings className="h-4 w-4 text-amber-300" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenRegistry}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900/80 px-4 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800"
          >
            <Users className="h-4 w-4 text-amber-300" />
            <span>Cast, Story &amp; Quality Audit</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-stone-400 hover:text-stone-100"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Return to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};
