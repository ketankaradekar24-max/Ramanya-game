import React from 'react';
import { RotateCcw, Home, Trophy, ShieldAlert } from 'lucide-react';
import type { HudSnapshot } from '../../game/core/types';

interface MissionOutcomeModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export const MissionOutcomeModal: React.FC<MissionOutcomeModalProps> = ({
  hud,
  onRestart,
  onReturnToTitle,
}) => {
  const isVictory = hud.phase === 'victory';
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = Math.floor(hud.elapsedSeconds % 60);

  return (
    <div className="fixed inset-0 z-35 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-amber-200/25 bg-[#111513] p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
          {isVictory ? <Trophy className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6 text-red-400" />}
        </div>

        <h2 className="font-display mt-4 text-2xl font-semibold text-stone-100">
          {isVictory ? 'Sanctuary Reached' : 'Fallen in Dandaka'}
        </h2>
        <p className="mt-2 text-sm text-stone-300">
          {isVictory
            ? 'You traversed the Forest of Dandaka, mastered the Kodanda bow, and secured the waterfall ashram.'
            : 'The Dandaka marauder overwhelmed your guard. Rise again and reclaim the woodland trail.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-stone-900/70 p-3 text-xs">
          <div>
            <div className="text-stone-400">Time</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-stone-100">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-stone-400">Targets</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-amber-300">
              {hud.targetsHit}
            </div>
          </div>
          <div>
            <div className="text-stone-400">Defeated</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-amber-300">
              {hud.enemiesDefeated}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{isVictory ? 'Play Again' : 'Retry Mission'}</span>
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-200 hover:bg-stone-800"
          >
            <Home className="h-4 w-4" />
            <span>Title Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
