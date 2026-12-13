import React from 'react';
import { Pause, Crosshair, Map as MapIcon, Lock, Shield, Flame, Sword } from 'lucide-react';
import type { HudSnapshot, WeaponId } from '../../game/core/types';

interface GameHudProps {
  hud: HudSnapshot;
  showFps: boolean;
  showMobileControls: boolean;
  onPause: () => void;
  onOpenMap: () => void;
  onSelectWeapon: (id: WeaponId) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  showFps,
  showMobileControls,
  onPause,
  onOpenMap,
  onSelectWeapon,
}) => {
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const staminaPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const activeObj = hud.objectives.find((o) => o.active) ?? hud.objectives[hud.objectives.length - 1];
  const activeWeapon = hud.weapons.find((w) => w.id === hud.equippedWeaponId) ?? hud.weapons[0];
  const isBowActive =
    hud.equippedWeaponId === 'kodanda_bow' || hud.equippedWeaponId === 'agneyastra_bow';
  const spreadPx = isBowActive ? Math.round(14 - hud.drawCharge * 10) : 14;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Damage Vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: hud.damageFlash * 0.65,
            boxShadow: 'inset 0 0 110px 40px rgba(185, 28, 28, 0.85)',
          }}
        />
      )}

      {/* Top Row: Mission Tracker (Left) + Enemy Bar (Center) + Map / Pause / FPS (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Mission Objective & Region Indicator */}
        <div className="max-w-xs sm:max-w-sm rounded-lg border border-amber-200/15 bg-[#0c100e]/82 px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-3 text-[11px] font-medium tracking-wider text-amber-300/90">
            <span>{hud.currentRegionName}</span>
            <span className="font-mono-tabular text-stone-400">
              {hud.objectives.filter((o) => o.completed).length}/{hud.objectives.length}
            </span>
          </div>
          {activeObj && (
            <div className="mt-1">
              <div className="text-sm font-semibold text-stone-100">{activeObj.title}</div>
              <div className="mt-0.5 text-xs leading-snug text-stone-300/90">
                {activeObj.description}
              </div>
              {activeObj.target !== undefined && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-150"
                      style={{
                        width: `${Math.min(100, ((activeObj.progress ?? 0) / activeObj.target) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[11px] text-amber-300">
                    {activeObj.progress ?? 0}/{activeObj.target}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Enemy Boss/Scout Health Bar */}
        {hud.enemyHud && hud.enemyHud.visible && (
          <div className="hidden sm:flex min-w-[240px] flex-col items-center rounded-lg border border-red-400/20 bg-[#0c100e]/85 px-4 py-2 shadow-lg">
            <div className="flex w-full items-center justify-between text-xs font-medium text-stone-100">
              <span>{hud.enemyHud.name}</span>
              <span className="font-mono-tabular text-stone-400">{hud.enemyHud.distance}m</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-stone-800">
              <div
                className="h-full bg-gradient-to-r from-red-700 to-amber-600 transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.enemyHud.health / hud.enemyHud.maxHealth) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Top-Right World Map, Pause & Optional FPS Readout */}
        <div className="flex items-start gap-2">
          {showFps && (
            <div className="rounded-md border border-white/10 bg-[#0c100e]/85 px-2.5 py-1.5 text-right font-mono-tabular text-[11px] text-stone-200">
              <div>{hud.fps} FPS · {hud.frameTimeMs} ms</div>
              <div className="text-stone-400">
                {hud.drawCalls} calls · {Math.round(hud.triangles / 1000)}k tris
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenMap}
            className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-lg border border-amber-200/20 bg-[#0c100e]/85 px-3 text-xs font-semibold text-stone-100 transition-colors hover:border-amber-300/45 hover:bg-[#171e1a] whitespace-nowrap shrink-0"
            aria-label="Open World Map"
          >
            <MapIcon className="h-4 w-4 text-amber-300" />
            <span className="hidden sm:inline">Map (M)</span>
          </button>
          <button
            type="button"
            onClick={onPause}
            className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-lg border border-amber-200/20 bg-[#0c100e]/85 px-3 text-xs font-semibold text-stone-100 transition-colors hover:border-amber-300/45 hover:bg-[#171e1a] whitespace-nowrap shrink-0"
            aria-label="Pause Game"
          >
            <Pause className="h-4 w-4 text-amber-300" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Center Crosshair & Hit Confirmation */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
        {isBowActive || hud.equippedWeaponId === 'shakti_spear' ? (
          <div className="relative flex items-center justify-center">
            <div
              className={`h-1.5 w-1.5 rounded-full ${
                hud.equippedWeaponId === 'agneyastra_bow'
                  ? 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.95)]'
                  : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
              }`}
            />
            <div
              className="absolute h-0.5 w-2.5 bg-stone-100/90 transition-transform duration-75"
              style={{ transform: `translateX(-${spreadPx}px)` }}
            />
            <div
              className="absolute h-0.5 w-2.5 bg-stone-100/90 transition-transform duration-75"
              style={{ transform: `translateX(${spreadPx}px)` }}
            />
            <div
              className="absolute h-2.5 w-0.5 bg-stone-100/90 transition-transform duration-75"
              style={{ transform: `translateY(-${spreadPx}px)` }}
            />
            <div
              className="absolute h-2.5 w-0.5 bg-stone-100/90 transition-transform duration-75"
              style={{ transform: `translateY(${spreadPx}px)` }}
            />
            {hud.hitMarkerTimer > 0 && (
              <div className="absolute h-5 w-5 rotate-45 border-2 border-amber-400" />
            )}
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            <div className="h-1.5 w-1.5 rounded-full bg-white/60" />
            {hud.isBlocking && (
              <div className="absolute h-8 w-8 rounded-full border-2 border-amber-300/70" />
            )}
            {hud.hitMarkerTimer > 0 && (
              <div className="absolute h-5 w-5 rotate-45 border-2 border-amber-400" />
            )}
          </div>
        )}
      </div>

      {/* Bottom Row: Prompts + Health / Weapon Hotbar / Quiver */}
      <div className="flex flex-col gap-2">
        {hud.activePrompt && (
          <div className="mx-auto rounded-md border border-amber-300/30 bg-[#0c100e]/90 px-4 py-1.5 text-center text-xs font-medium text-amber-200 shadow">
            {hud.activePrompt}
          </div>
        )}

        <div
          className={`flex items-end justify-between gap-3 ${
            showMobileControls ? 'mb-36 sm:mb-40' : ''
          }`}
        >
          {/* Health, Stamina & Character Asset Label */}
          <div className="w-52 sm:w-64 rounded-lg border border-amber-200/15 bg-[#0c100e]/85 px-3.5 py-2.5 shadow-lg">
            <div className="flex items-center justify-between text-xs font-medium text-stone-200">
              <span>Shri Rama</span>
              <span className="font-mono-tabular text-stone-300">
                {Math.round(hud.health)}/{hud.maxHealth}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-stone-800">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-150"
                style={{ width: `${healthPct}%` }}
              />
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-sm bg-stone-800">
              <div
                className="h-full bg-amber-400/90 transition-all duration-75"
                style={{ width: `${staminaPct}%` }}
              />
            </div>
            <div className="mt-1.5 truncate text-[10px] text-stone-400">
              {hud.characterAssetLabel}
            </div>
          </div>

          {/* 4-Slot Interactive Weapon Hotbar */}
          <div className="hidden md:flex flex-col items-center gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-amber-200/15 bg-[#0c100e]/85 p-1.5 shadow-lg">
              {hud.weapons.map((w) => {
                const unlocked = hud.unlockedWeaponIds.includes(w.id);
                const selected = hud.equippedWeaponId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onSelectWeapon(w.id)}
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                      selected
                        ? 'border-amber-300/70 bg-amber-500/25 text-amber-200'
                        : unlocked
                          ? 'border-white/10 bg-stone-900/80 text-stone-300 hover:border-white/25'
                          : 'border-white/5 bg-stone-950/60 text-stone-500'
                    }`}
                  >
                    <span className="font-mono-tabular text-[10px] text-stone-400">{w.slot}</span>
                    {!unlocked && <Lock className="h-3 w-3 text-stone-500" />}
                    {w.id === 'agneyastra_bow' && unlocked && (
                      <Flame className="h-3.5 w-3.5 text-orange-400" />
                    )}
                    {w.id === 'khanda_sword' && <Sword className="h-3.5 w-3.5 text-amber-300" />}
                    <span>{w.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="hidden xl:flex items-center gap-2.5 text-[10px] text-stone-400">
              <span>WASD Move</span>
              <span>·</span>
              <span>Shift Sprint</span>
              <span>·</span>
              <span>Space Jump</span>
              <span>·</span>
              <span>{isBowActive ? 'RMB Aim · LMB Draw/Shoot' : 'RMB Guard · LMB Strike'}</span>
              <span>·</span>
              <span>1-4 / Q Weapon</span>
            </div>
          </div>

          {/* Active Weapon & Arrow Quiver Readout */}
          <div className="rounded-lg border border-amber-200/15 bg-[#0c100e]/85 px-3.5 py-2.5 text-right shadow-lg">
            <div className="flex items-center justify-end gap-2 text-xs font-medium text-stone-200">
              {hud.equippedWeaponId === 'agneyastra_bow' ? (
                <Flame className="h-3.5 w-3.5 text-orange-400" />
              ) : hud.equippedWeaponId === 'khanda_sword' ? (
                <Shield className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Crosshair className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>{activeWeapon.name}</span>
            </div>
            <div className="mt-0.5 font-mono-tabular text-lg font-semibold text-amber-300">
              {isBowActive
                ? `${hud.arrows} / ${hud.maxArrows}`
                : hud.equippedWeaponId === 'khanda_sword'
                  ? hud.isBlocking
                    ? 'GUARD'
                    : 'MELEE'
                  : 'LANCE'}
            </div>
            {hud.equippedWeaponId === 'agneyastra_bow' && hud.astraCooldown > 0 && (
              <div className="text-[10px] text-orange-300">
                Astra CD: {hud.astraCooldown.toFixed(1)}s
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
