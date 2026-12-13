import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/core/GameEngine';
import type { GameSettings, HudSnapshot, RegionBiomeId, SaveData } from './game/core/types';
import { DEFAULT_SETTINGS } from './game/save/SaveManager';
import { PlatformAdapter } from './platform/PlatformAdapter';
import { GameHud } from './components/HUD/GameHud';
import { MobileTouchControls } from './components/controls/MobileTouchControls';
import { MainMenu } from './components/menus/MainMenu';
import { PauseMenu } from './components/menus/PauseMenu';
import { SettingsModal } from './components/menus/SettingsModal';
import { MissionOutcomeModal } from './components/menus/MissionOutcomeModal';
import { CharacterRegistryModal } from './components/menus/CharacterRegistryModal';
import { WorldMapModal } from './components/map/WorldMapModal';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [loading, setLoading] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [savedGame, setSavedGame] = useState<SaveData | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [showRegistry, setShowRegistry] = useState(false);
  const [showWorldMap, setShowWorldMap] = useState(false);
  const [hasTouch, setHasTouch] = useState(false);

  useEffect(() => {
    setHasTouch(PlatformAdapter.detect().hasTouch);
    const onResize = () => setHasTouch(PlatformAdapter.detect().hasTouch);
    window.addEventListener('resize', onResize);

    const host = canvasHostRef.current;
    if (!host) return () => window.removeEventListener('resize', onResize);

    let mounted = true;
    const engine = new GameEngine(
      host,
      (snapshot) => {
        if (mounted) setHud(snapshot);
      },
      (errMsg) => {
        if (mounted) setContextError(errMsg);
      },
      () => {
        if (mounted) setShowWorldMap(true);
      }
    );
    engineRef.current = engine;

    engine
      .init()
      .then(async (saved) => {
        if (!mounted) return;
        const loadedSettings = await engine.saveManager.loadSettings();
        setSettings(loadedSettings);
        setSavedGame(saved);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setContextError(err instanceof Error ? err.message : 'Unable to initialize 3D game engine.');
        setLoading(false);
      });

    return () => {
      mounted = false;
      window.removeEventListener('resize', onResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const showMobileControls =
    settings.mobileControlsMode === 'always' ||
    (settings.mobileControlsMode === 'auto' && hasTouch);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleStartNew = () => {
    setShowSettings(false);
    setShowRegistry(false);
    setShowWorldMap(false);
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    if (!savedGame) return;
    setShowSettings(false);
    setShowRegistry(false);
    setShowWorldMap(false);
    engineRef.current?.continueGame(savedGame);
  };

  const handleOpenMapFromHud = () => {
    engineRef.current?.setPhase('paused');
    setShowWorldMap(true);
  };

  const handleExploreBiome = (biomeId: RegionBiomeId) => {
    setShowWorldMap(false);
    setShowSettings(false);
    setShowRegistry(false);
    engineRef.current?.switchRegion(biomeId, true);
  };

  const handleReturnToTitle = async () => {
    setShowSettings(false);
    setShowRegistry(false);
    setShowWorldMap(false);
    if (engineRef.current) {
      const latest = await engineRef.current.saveManager.loadProgress();
      setSavedGame(latest);
      engineRef.current.setPhase('menu');
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0e0d]">
      {/* Dedicated WebGL Canvas Mount */}
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      {/* Loading Backdrop */}
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e0d] p-6 text-center">
          <div className="font-display text-2xl font-semibold tracking-wider text-amber-300">
            Ramayana: The Epic of Dharma
          </div>
          <div className="mt-2 text-xs text-stone-400">
            Initializing 3D world, physics, and Dandaka forest...
          </div>
          <div className="mt-5 h-1.5 w-52 overflow-hidden rounded-full bg-stone-800">
            <div className="h-full w-2/3 rounded-full bg-amber-400" />
          </div>
        </div>
      )}

      {/* WebGL Error Fallback */}
      {contextError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e0d]/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-red-400/30 bg-[#151212] p-6">
            <h2 className="font-display text-xl font-semibold text-red-300">
              3D Graphics Unavailable
            </h2>
            <p className="mt-2 text-sm text-stone-300">{contextError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-stone-950"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Main Title Screen */}
      {!loading && !contextError && hud?.phase === 'menu' && (
        <MainMenu
          savedGame={savedGame}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenWorldMap={() => setShowWorldMap(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenRegistry={() => setShowRegistry(true)}
        />
      )}

      {/* Active Gameplay HUD & Touch Controls */}
      {!loading && !contextError && hud?.phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            showFps={settings.showFps}
            showMobileControls={showMobileControls}
            onPause={() => engineRef.current?.setPhase('paused')}
            onOpenMap={handleOpenMapFromHud}
            onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
          />
          {showMobileControls && engineRef.current && (
            <MobileTouchControls
              input={engineRef.current.input}
              equippedWeaponId={hud.equippedWeaponId}
              touchSensitivity={settings.touchSensitivity}
              onOpenMap={handleOpenMapFromHud}
            />
          )}
        </>
      )}

      {/* Pause Menu */}
      {!loading && !contextError && hud?.phase === 'paused' && !showWorldMap && !showSettings && !showRegistry && (
        <PauseMenu
          regionName={hud.currentRegionName}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handleStartNew}
          onOpenWorldMap={() => setShowWorldMap(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenRegistry={() => setShowRegistry(true)}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* Mission Outcome (Victory / Defeated) */}
      {!loading &&
        !contextError &&
        hud &&
        (hud.phase === 'victory' || hud.phase === 'defeated') && (
          <MissionOutcomeModal
            hud={hud}
            onRestart={handleStartNew}
            onReturnToTitle={handleReturnToTitle}
          />
        )}

      {/* Settings Modal */}
      {showSettings && hud && (
        <SettingsModal
          settings={settings}
          isSoftwareGl={hud.isSoftwareGl}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Character, Story, Manifest & Production Audit Modal */}
      {showRegistry && hud && (
        <CharacterRegistryModal
          currentMode={hud.characterAssetMode}
          onUploadGlb={async (file) => {
            if (engineRef.current) {
              await engineRef.current.loadCustomRamaGlb(file);
            }
          }}
          onClose={() => setShowRegistry(false)}
        />
      )}

      {/* Complete Interactive Ramayana World Map */}
      {showWorldMap && hud && (
        <WorldMapModal
          currentRegionId={hud.currentRegionId}
          onExploreBiome={handleExploreBiome}
          onClose={() => setShowWorldMap(false)}
        />
      )}
    </div>
  );
}
