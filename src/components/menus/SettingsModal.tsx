import React from 'react';
import { X } from 'lucide-react';
import type { GameSettings, GraphicsPreset } from '../../game/core/types';

interface SettingsModalProps {
  settings: GameSettings;
  isSoftwareGl: boolean;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const PRESETS: Array<{ value: GraphicsPreset; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'ultra', label: 'Ultra' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isSoftwareGl,
  onChange,
  onClose,
}) => {
  const update = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-amber-200/20 bg-[#111513] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-xl font-semibold text-stone-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
            aria-label="Close Settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* Graphics Preset */}
          <div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-stone-200">Graphics Quality</span>
              {isSoftwareGl && (
                <span className="text-[11px] text-amber-300">Software WebGL safe mode</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg bg-stone-900 p-1">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => update({ graphicsPreset: p.value })}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    settings.graphicsPreset === p.value
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Controls */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="font-medium text-stone-200">Audio</div>
            <label className="flex items-center justify-between gap-4 text-xs text-stone-300">
              <span>Master Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => update({ masterVolume: Number(e.target.value) })}
                className="w-40 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-xs text-stone-300">
              <span>Forest & River Ambience</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ambienceVolume}
                onChange={(e) => update({ ambienceVolume: Number(e.target.value) })}
                className="w-40 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-xs text-stone-300">
              <span>Combat & Bow SFX</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update({ sfxVolume: Number(e.target.value) })}
                className="w-40 accent-amber-400"
              />
            </label>
          </div>

          {/* Camera & Controls */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="font-medium text-stone-200">Controls & Camera</div>
            <label className="flex items-center justify-between gap-4 text-xs text-stone-300">
              <span>Mouse Sensitivity ({settings.mouseSensitivity.toFixed(2)}x)</span>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={settings.mouseSensitivity}
                onChange={(e) => update({ mouseSensitivity: Number(e.target.value) })}
                className="w-40 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-xs text-stone-300">
              <span>Touch Look Sensitivity ({settings.touchSensitivity.toFixed(2)}x)</span>
              <input
                type="range"
                min={0.4}
                max={2.5}
                step={0.05}
                value={settings.touchSensitivity}
                onChange={(e) => update({ touchSensitivity: Number(e.target.value) })}
                className="w-40 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-stone-300">
              <span>Invert Camera Y-Axis</span>
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={(e) => update({ invertY: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
            <div className="flex items-center justify-between text-xs text-stone-300">
              <span>Mobile Touch Controls</span>
              <div className="flex gap-1 rounded-md bg-stone-900 p-1">
                {(['auto', 'always', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update({ mobileControlsMode: mode })}
                    className={`rounded px-2.5 py-1 capitalize ${
                      settings.mobileControlsMode === mode
                        ? 'bg-amber-500 text-stone-950 font-semibold'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-xs text-stone-300">
              <span>Show FPS & Performance Monitor</span>
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => update({ showFps: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
