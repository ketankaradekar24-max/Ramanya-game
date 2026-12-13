import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DANDAKA_WAYPOINTS } from '../../data/missions/dandakaMissionData';
import { KODANDA_BOW, WEAPONS_CATALOG } from '../../data/weapons/weaponsData';
import { PlatformAdapter } from '../../platform/PlatformAdapter';
import { AudioManager } from '../audio/AudioManager';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { ForestEnemy } from '../enemies/ForestEnemy';
import { InputManager } from '../input/InputManager';
import { MissionManager } from '../missions/MissionManager';
import { PhysicsWorld, type RayHitResult } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { RamaCharacter } from '../player/RamaCharacter';
import { DEFAULT_SETTINGS, SaveManager } from '../save/SaveManager';
import { BowWeapon } from '../weapons/BowWeapon';
import { WeaponSystem } from '../weapons/WeaponSystem';
import { ForestWorld, type RegionBiomeId } from '../world/ForestWorld';
import { terrainHeightAt } from '../world/TerrainMath';
import { AssetLoader } from './AssetLoader';
import { resolveEffectiveGraphics } from './GraphicsPresets';
import type { GamePhase, GameSettings, HudSnapshot, SaveData, WeaponId } from './types';

const REGION_DISPLAY_NAMES: Record<RegionBiomeId, string> = {
  dandakaranya: 'Dandakaranya Wilderness',
  panchavati: 'Panchavati · Godavari Bank',
  chitrakuta: 'Chitrakuta · Mandakini Valley',
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private cameraCtrl!: ThirdPersonCamera;
  private physics = new PhysicsWorld();
  private world!: ForestWorld;
  private rama!: RamaCharacter;
  private bow!: BowWeapon;
  private weaponSystem!: WeaponSystem;
  private player!: PlayerController;
  private enemy!: ForestEnemy;
  private mission!: MissionManager;
  private audio = new AudioManager();
  public input = new InputManager();
  public saveManager = new SaveManager();
  private assetLoader = new AssetLoader();

  private isSoftwareGl = false;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private phase: GamePhase = 'menu';
  private currentRegion: RegionBiomeId = 'dandakaranya';

  private frameId = 0;
  private lastTimeMs = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private saveTimer = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private currentFrameMs = 16.6;
  private hitMarkerTimer = 0;
  private promptTimer = 0;
  private activePrompt: string | null = null;
  private disposed = false;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextError: (msg: string) => void;
  private onOpenMapRequested: () => void;
  private onResizeBound: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextError: (msg: string) => void,
    onOpenMapRequested: () => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextError = onContextError;
    this.onOpenMapRequested = onOpenMapRequested;
    this.onResizeBound = this.handleResize.bind(this);
  }

  async init(): Promise<SaveData | null> {
    this.settings = await this.saveManager.loadSettings();
    const saved = await this.saveManager.loadProgress();
    const platform = PlatformAdapter.detect();
    this.isSoftwareGl = detectSoftwareWebGL();
    const gfx = resolveEffectiveGraphics(
      this.settings.graphicsPreset,
      this.isSoftwareGl,
      platform.pixelRatioCap
    );

    await this.physics.init();

    this.renderer = new THREE.WebGLRenderer({
      antialias: gfx.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(gfx.resolutionScale);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextError('WebGL rendering context was interrupted.');
    });

    this.container.innerHTML = '';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cameraCtrl = new ThirdPersonCamera(w / Math.max(1, h));

    this.world = new ForestWorld(this.scene, this.physics);
    this.world.build(gfx, this.renderer.capabilities.getMaxAnisotropy(), this.currentRegion);

    this.rama = new RamaCharacter(this.scene);
    this.bow = new BowWeapon(this.scene, this.physics);
    this.weaponSystem = new WeaponSystem(this.scene, this.physics);
    this.player = new PlayerController(
      this.rama,
      this.bow,
      this.weaponSystem,
      this.physics,
      this.audio
    );

    this.physics.createPlayerController(0, terrainHeightAt(0, 14), 14);
    this.player.spawnAt(0, 14, Math.PI);
    this.cameraCtrl.snapTo(this.player.position);

    this.enemy = new ForestEnemy(
      this.scene,
      this.physics,
      DANDAKA_WAYPOINTS.enemyCamp.x,
      DANDAKA_WAYPOINTS.enemyCamp.z
    );

    this.mission = new MissionManager(this.scene);
    this.audio.applySettings(this.settings);
    this.input.attach(canvas);
    this.input.setPointerLockAllowed(false);

    window.addEventListener('resize', this.onResizeBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    this.lastTimeMs = performance.now();
    this.emitHud();
    this.startLoop();

    return saved;
  }

  private setTimedPrompt(msg: string, seconds = 3.2): void {
    this.activePrompt = msg;
    this.promptTimer = seconds;
  }

  startNewGame(): void {
    this.audio.unlock();
    this.bow.reset();
    this.weaponSystem.reset(false);
    this.bow.equipped = true;
    this.player.shrineBlessed = false;
    this.player.health = this.player.maxHealth;
    this.player.stamina = this.player.maxStamina;
    this.player.spawnAt(0, 14, Math.PI);
    this.cameraCtrl.yaw = Math.PI;
    this.cameraCtrl.pitch = 0.22;
    this.cameraCtrl.snapTo(this.player.position);
    this.enemy.reset();
    this.mission.reset();
    this.hitMarkerTimer = 0;
    this.setTimedPrompt('Kodanda Bow & Royal Khanda equipped — Keys 1-4 switch weapons, M opens World Map', 4.5);
    void this.saveManager.clearProgress();
    this.setPhase('playing');
  }

  continueGame(saved: SaveData): void {
    this.audio.unlock();
    this.bow.reset();
    this.weaponSystem.reset(false);

    if (saved.unlockedWeaponIds && saved.unlockedWeaponIds.length > 0) {
      saved.unlockedWeaponIds.forEach((id) => this.weaponSystem.unlockWeapon(id));
    }
    if (saved.bowFound) {
      this.weaponSystem.unlockWeapon('shakti_spear');
      this.weaponSystem.unlockWeapon('agneyastra_bow');
    }
    this.player.shrineBlessed = saved.bowFound;

    if (saved.equippedWeaponId) {
      this.weaponSystem.selectWeapon(saved.equippedWeaponId);
    }
    this.bow.equipped = this.weaponSystem.isBowCategoryEquipped;
    this.bow.arrowCount = Math.max(8, saved.arrows);

    if (saved.currentRegionId && saved.currentRegionId !== this.currentRegion) {
      this.switchRegion(saved.currentRegionId, false);
    }

    this.player.health = Math.max(25, saved.health);
    this.player.stamina = this.player.maxStamina;
    this.player.spawnAt(saved.playerPosition[0], saved.playerPosition[2], saved.playerYaw);
    this.cameraCtrl.yaw = saved.playerYaw + Math.PI;
    this.cameraCtrl.snapTo(this.player.position);
    this.mission.restoreFromSave(
      saved.completedObjectiveIds,
      saved.targetsHit,
      saved.enemiesDefeated,
      saved.elapsedSeconds
    );
    if (saved.enemiesDefeated > 0) {
      this.enemy.state = 'dead';
      this.enemy.health = 0;
    } else {
      this.enemy.reset();
    }
    this.setPhase('playing');
  }

  switchRegion(biome: RegionBiomeId, startPlaying = true): void {
    this.currentRegion = biome;
    const platform = PlatformAdapter.detect();
    const gfx = resolveEffectiveGraphics(
      this.settings.graphicsPreset,
      this.isSoftwareGl,
      platform.pixelRatioCap
    );
    this.world.build(gfx, this.renderer.capabilities.getMaxAnisotropy(), biome);
    this.player.spawnAt(0, 14, Math.PI);
    this.cameraCtrl.snapTo(this.player.position);
    this.enemy.reset();
    this.setTimedPrompt(`Entered ${REGION_DISPLAY_NAMES[biome]}`, 3.6);
    if (startPlaying) {
      this.audio.unlock();
      this.setPhase('playing');
    } else {
      this.emitHud();
    }
  }

  selectWeapon(id: WeaponId): void {
    if (this.weaponSystem.selectWeapon(id)) {
      this.bow.drawCharge = 0;
      this.bow.isDrawing = false;
      this.bow.equipped = this.weaponSystem.isBowCategoryEquipped;
      this.emitHud();
    } else {
      this.setTimedPrompt('Approach the Dandaka Stone Shrine to unlock this weapon', 2.8);
      this.emitHud();
    }
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    this.input.resetTransient();
    const isPlaying = next === 'playing';
    this.input.setPointerLockAllowed(isPlaying && !PlatformAdapter.detect().hasTouch);
    if (!isPlaying) {
      this.input.releasePointerLock();
    }
    this.emitHud();
  }

  resumeGame(): void {
    this.audio.unlock();
    this.setPhase('playing');
  }

  updateSettings(next: GameSettings): void {
    const presetChanged = next.graphicsPreset !== this.settings.graphicsPreset;
    this.settings = { ...next };
    this.audio.applySettings(this.settings);
    void this.saveManager.saveSettings(this.settings);

    if (presetChanged) {
      const platform = PlatformAdapter.detect();
      const gfx = resolveEffectiveGraphics(
        this.settings.graphicsPreset,
        this.isSoftwareGl,
        platform.pixelRatioCap
      );
      this.renderer.setPixelRatio(gfx.resolutionScale);
      this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
      this.world.build(gfx, this.renderer.capabilities.getMaxAnisotropy(), this.currentRegion);
    }
    this.emitHud();
  }

  async loadCustomRamaGlb(file: File): Promise<void> {
    const loaded = await this.assetLoader.loadFromFile(file);
    this.rama.replaceWithGlbModel(loaded);
    this.emitHud();
  }

  private handleResize(): void {
    if (!this.renderer || !this.cameraCtrl) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cameraCtrl.resize(w, h);
    this.renderer.setSize(w, h);
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
      this.lastTimeMs = now;

      this.updateFrame(dt);
      this.renderer.render(this.scene, this.cameraCtrl.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private applyImpactToTag(tag: RayHitResult['tag'], damage: number, impactPos: THREE.Vector3): void {
    if (tag?.kind === 'enemy') {
      this.audio.playImpact('enemy');
      this.hitMarkerTimer = 0.28;
      const knock = new THREE.Vector3()
        .subVectors(this.enemy.position, this.player.position)
        .setY(0)
        .normalize();
      const res = this.enemy.takeDamage(damage, knock);
      if (res.killed) {
        const advanced = this.mission.recordEnemyDefeated();
        if (advanced) this.audio.playChime(false);
      }
    } else if (tag?.kind === 'target') {
      this.audio.playImpact('target');
      this.hitMarkerTimer = 0.25;
      this.world.onTargetHit(tag.targetId);
      const advanced = this.mission.recordTargetHit();
      if (advanced) this.audio.playChime(false);
    } else {
      this.audio.playImpact('world');
      void impactPos;
    }
  }

  private updateFrame(dt: number): void {
    const frameStart = performance.now();
    this.elapsed += dt;

    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    const inputSnap = this.input.consumeSnapshot();
    if (inputSnap.openMapPressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.setPhase('paused');
      this.onOpenMapRequested();
      return;
    }
    if (inputSnap.pausePressed) {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        return;
      } else if (this.phase === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (this.phase === 'menu') {
      this.cameraCtrl.yaw = Math.PI + Math.sin(this.elapsed * 0.15) * 0.35;
      this.cameraCtrl.pitch = 0.24;
      this.cameraCtrl.update(dt, this.player.position, false, false, this.physics);
      this.world.update(dt, this.elapsed, this.player.position, this.player.shrineBlessed);
      this.rama.update(
        dt,
        this.elapsed,
        'idle',
        0,
        this.weaponSystem.equippedWeapon,
        this.weaponSystem.unlockedWeapons.has('shakti_spear'),
        false,
        false,
        0,
        this.bow.arrowCount,
        0
      );
      return;
    }

    if (this.phase !== 'playing') {
      this.world.update(dt, this.elapsed, this.player.position, this.player.shrineBlessed);
      return;
    }

    // Active Gameplay Step
    const sensitivity = PlatformAdapter.detect().hasTouch
      ? this.settings.touchSensitivity
      : this.settings.mouseSensitivity;
    this.cameraCtrl.applyLookDelta(
      inputSnap.lookDeltaX,
      inputSnap.lookDeltaY,
      sensitivity,
      this.settings.invertY
    );

    const playerOut = this.player.update(dt, this.elapsed, inputSnap, this.cameraCtrl);
    if (playerOut.weaponSwitchPrompt) {
      this.setTimedPrompt(playerOut.weaponSwitchPrompt, 2.2);
    }

    const isAiming = this.player.locomotion === 'aim_idle' || this.player.locomotion === 'aim_move';
    this.cameraCtrl.update(
      dt,
      this.player.position,
      isAiming,
      this.player.locomotion === 'sprint',
      this.physics
    );

    // Handle Khanda Sword Melee Slash
    if (playerOut.didMeleeSlash) {
      const fwd = new THREE.Vector3();
      this.cameraCtrl.getForwardXZ(fwd);
      const meleeHit = this.weaponSystem.triggerMeleeSlash(
        this.player.position,
        fwd,
        this.enemy.position,
        this.enemy.state !== 'dead',
        this.world.targets
      );
      if (meleeHit) {
        if (meleeHit.hitEnemyDamage > 0) {
          this.applyImpactToTag({ kind: 'enemy', enemyId: this.enemy.id }, meleeHit.hitEnemyDamage, meleeHit.position);
        } else if (meleeHit.hitTargetId) {
          this.applyImpactToTag({ kind: 'target', targetId: meleeHit.hitTargetId }, 0, meleeHit.position);
        }
      }
    }

    // Timed prompt decay & Stone Shrine Blessing (unlocks Shakti Spear & Agneyastra)
    if (this.promptTimer > 0) {
      this.promptTimer -= dt;
      if (this.promptTimer <= 0) {
        this.activePrompt = null;
      }
    }

    if (!this.player.shrineBlessed) {
      const shrineDist = Math.hypot(
        this.player.position.x - DANDAKA_WAYPOINTS.bowShrine.x,
        this.player.position.z - DANDAKA_WAYPOINTS.bowShrine.z
      );
      if (shrineDist < 3.4) {
        this.player.shrineBlessed = true;
        this.weaponSystem.unlockWeapon('shakti_spear');
        this.weaponSystem.unlockWeapon('agneyastra_bow');
        this.mission.recordBowFound();
        this.audio.playChime(false);
        this.setTimedPrompt(
          'Shakti Spear (3) & Agneyastra Fire-Arrow (4) awakened at the Stone Shrine!',
          4.8
        );
      } else if (shrineDist < 8.5 && this.promptTimer <= 0) {
        this.activePrompt = 'Approach the Stone Shrine to awaken Shakti Spear & Agneyastra';
      }
    }

    for (const pickup of this.world.arrowPickups) {
      if (!pickup.collected && pickup.position.distanceTo(this.player.position) < 2.1) {
        if (this.bow.arrowCount < KODANDA_BOW.maxArrows) {
          pickup.collected = true;
          pickup.respawnTimer = 20;
          pickup.mesh.visible = false;
          this.bow.arrowCount = Math.min(KODANDA_BOW.maxArrows, this.bow.arrowCount + 8);
          this.audio.playChime(false);
          this.setTimedPrompt('+8 Arrows recovered from forest cache', 2.4);
        }
      }
    }

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    }

    // Update Arrows & Agneyastra impacts
    const arrowStep = this.bow.update(dt, this.player.position);
    if (arrowStep.recovered > 0) {
      this.setTimedPrompt(`Recovered +${arrowStep.recovered} lodged arrow`, 2.0);
    }

    for (const impact of arrowStep.impacts) {
      this.applyImpactToTag(impact.hit.tag, impact.damage, impact.position);
      // Agneyastra AoE splash against enemy even if ground nearby was struck
      if (
        impact.isDivineFire &&
        impact.hit.tag?.kind !== 'enemy' &&
        this.enemy.state !== 'dead' &&
        impact.position.distanceTo(this.enemy.position) < 3.5
      ) {
        this.applyImpactToTag({ kind: 'enemy', enemyId: this.enemy.id }, Math.round(impact.damage * 0.65), impact.position);
      }
    }

    // Update Shakti Spear projectiles & slash VFX
    const spearImpacts = this.weaponSystem.update(dt);
    for (const spHit of spearImpacts) {
      this.applyImpactToTag(spHit.hit.tag, spHit.damage, this.player.position);
    }

    // Update Enemy FSM AI
    const enemyRes = this.enemy.update(dt, this.player.position);
    if (enemyRes.alertTriggered) {
      this.audio.playEnemyAlert();
    }
    if (enemyRes.attackedPlayerDamage > 0) {
      const dmgRes = this.player.takeDamage(enemyRes.attackedPlayerDamage, playerOut.isBlocking);
      if (dmgRes.blocked) {
        this.setTimedPrompt('Shield Guard absorbed Rakshasa strike!', 1.5);
      }
      if (this.player.health <= 0) {
        this.setPhase('defeated');
        return;
      }
    }

    this.world.update(dt, this.elapsed, this.player.position, this.player.shrineBlessed);
    this.audio.update(dt, this.elapsed, this.world.getRiverProximity(this.player.position));

    const missionRes = this.mission.update(
      dt,
      this.elapsed,
      this.player.position,
      playerOut.movedDistance,
      playerOut.didSprint,
      playerOut.didJump,
      this.player.shrineBlessed
    );
    if (missionRes.objectiveAdvanced && !missionRes.missionCompleted) {
      this.audio.playChime(false);
    }
    if (missionRes.missionCompleted) {
      this.audio.playChime(true);
      this.persistProgress();
      this.setPhase('victory');
      return;
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      this.persistProgress();
    }

    this.currentFrameMs = performance.now() - frameStart;
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private persistProgress(): void {
    void this.saveManager.saveProgress({
      playerPosition: [this.player.position.x, this.player.position.y, this.player.position.z],
      playerYaw: this.player.yaw,
      health: this.player.health,
      arrows: this.bow.arrowCount,
      bowFound: this.player.shrineBlessed,
      bowEquipped: this.weaponSystem.isBowCategoryEquipped,
      equippedWeaponId: this.weaponSystem.equippedWeapon,
      unlockedWeaponIds: Array.from(this.weaponSystem.unlockedWeapons),
      currentRegionId: this.currentRegion,
      completedObjectiveIds: this.mission.objectives.filter((o) => o.completed).map((o) => o.id),
      targetsHit: this.mission.targetsHit,
      enemiesDefeated: this.mission.enemiesDefeated,
      elapsedSeconds: this.mission.elapsedSeconds,
    });
  }

  private emitHud(): void {
    const enemyDist = this.enemy ? this.enemy.position.distanceTo(this.player.position) : 999;
    const showEnemyHud = this.enemy && this.enemy.state !== 'dead' && enemyDist < 28;

    this.onHudUpdate({
      phase: this.phase,
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      arrows: this.bow.arrowCount,
      maxArrows: KODANDA_BOW.maxArrows,
      bowEquipped: this.weaponSystem ? this.weaponSystem.isBowCategoryEquipped : true,
      bowFound: true,
      isAiming: this.player.locomotion === 'aim_idle' || this.player.locomotion === 'aim_move',
      drawCharge: this.bow.drawCharge,
      weapons: WEAPONS_CATALOG,
      equippedWeaponId: this.weaponSystem ? this.weaponSystem.equippedWeapon : 'kodanda_bow',
      unlockedWeaponIds: this.weaponSystem
        ? Array.from(this.weaponSystem.unlockedWeapons)
        : ['kodanda_bow', 'khanda_sword'],
      astraCooldown: this.weaponSystem ? Number(this.weaponSystem.astraCooldown.toFixed(1)) : 0,
      meleeCooldown: this.weaponSystem ? Number(this.weaponSystem.meleeCooldown.toFixed(1)) : 0,
      isBlocking: this.player.locomotion === 'shield_block',
      currentRegionId: this.currentRegion,
      currentRegionName: REGION_DISPLAY_NAMES[this.currentRegion],
      locomotion: this.player.locomotion,
      fps: this.currentFps,
      frameTimeMs: Number(this.currentFrameMs.toFixed(1)),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      isSoftwareGl: this.isSoftwareGl,
      activePrompt: this.activePrompt,
      damageFlash: this.player.damageFlash,
      hitMarkerTimer: this.hitMarkerTimer,
      enemyHud: showEnemyHud
        ? {
            visible: true,
            name: this.enemy.name,
            health: this.enemy.health,
            maxHealth: this.enemy.maxHealth,
            state: this.enemy.state,
            distance: Math.round(enemyDist),
          }
        : null,
      missionTitle: this.mission.title,
      missionSubtitle: this.mission.subtitle,
      objectives: this.mission.objectives.map((o) => ({ ...o })),
      currentObjectiveIndex: this.mission.currentObjectiveIndex,
      elapsedSeconds: this.mission.elapsedSeconds,
      enemiesDefeated: this.mission.enemiesDefeated,
      targetsHit: this.mission.targetsHit,
      characterAssetMode: this.rama.isCustomGlb ? 'custom-glb' : 'procedural-placeholder',
      characterAssetLabel: this.rama.isCustomGlb
        ? 'Custom GLB Character Loaded'
        : 'Anatomical Placeholder Rig (Ready for GLB)',
      pointerLocked: this.input.pointerLocked,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    this.input.detach();
    this.audio.dispose();
    this.world?.dispose();
    this.rama?.dispose();
    this.bow?.dispose();
    this.weaponSystem?.dispose();
    this.enemy?.dispose();
    this.mission?.dispose();
    this.physics.dispose();
    this.renderer?.dispose();
  }
}
