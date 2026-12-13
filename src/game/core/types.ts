export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type GamePhase = 'menu' | 'loading' | 'playing' | 'paused' | 'victory' | 'defeated';

export type RegionBiomeId = 'dandakaranya' | 'panchavati' | 'chitrakuta';

export type WeaponId = 'kodanda_bow' | 'khanda_sword' | 'shakti_spear' | 'agneyastra_bow';

export type WeaponCategory = 'ranged' | 'melee' | 'divine';

export type KandaId =
  | 'bala'
  | 'ayodhya'
  | 'aranya'
  | 'kishkindha'
  | 'sundara'
  | 'yuddha'
  | 'uttara';

export interface WeaponDefinition {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  sanskritName: string;
  category: WeaponCategory;
  damage: number;
  description: string;
  unlockedByDefault: boolean;
  isDivineAstra: boolean;
  cooldownSec: number;
}

export type PlayerLocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'aim_idle'
  | 'aim_move'
  | 'shoot'
  | 'melee_slash'
  | 'shield_block'
  | 'spear_thrust'
  | 'hurt';

export type EnemyState =
  | 'idle'
  | 'patrol'
  | 'detect'
  | 'chase'
  | 'attack'
  | 'hurt'
  | 'dead';

export interface GraphicsConfig {
  preset: GraphicsPreset;
  resolutionScale: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  vegetationDensity: number; // 0.25 to 1.0
  textureSize: number; // 256, 512, 1024
  antialias: boolean;
  fogEnabled: boolean;
  particlesEnabled: boolean;
}

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  mouseSensitivity: number;
  touchSensitivity: number;
  invertY: boolean;
  masterVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
  showFps: boolean;
  mobileControlsMode: 'auto' | 'always' | 'off';
}

export interface MissionObjective {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  active: boolean;
  progress?: number;
  target?: number;
  waypoint?: { x: number; y: number; z: number };
}

export interface HudSnapshot {
  phase: GamePhase;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  arrows: number;
  maxArrows: number;
  bowEquipped: boolean;
  bowFound: boolean;
  isAiming: boolean;
  drawCharge: number; // 0..1
  weapons: WeaponDefinition[];
  equippedWeaponId: WeaponId;
  unlockedWeaponIds: WeaponId[];
  astraCooldown: number;
  meleeCooldown: number;
  isBlocking: boolean;
  currentRegionId: RegionBiomeId;
  currentRegionName: string;
  locomotion: PlayerLocomotionState;
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  isSoftwareGl: boolean;
  activePrompt: string | null;
  damageFlash: number; // 0..1
  hitMarkerTimer: number; // >0 shows hit confirmation
  enemyHud: {
    visible: boolean;
    name: string;
    health: number;
    maxHealth: number;
    state: EnemyState;
    distance: number;
  } | null;
  missionTitle: string;
  missionSubtitle: string;
  objectives: MissionObjective[];
  currentObjectiveIndex: number;
  elapsedSeconds: number;
  enemiesDefeated: number;
  targetsHit: number;
  characterAssetMode: 'procedural-placeholder' | 'custom-glb';
  characterAssetLabel: string;
  pointerLocked: boolean;
}

export interface SaveData {
  id: string;
  timestamp: number;
  missionId: string;
  playerPosition: [number, number, number];
  playerYaw: number;
  health: number;
  arrows: number;
  bowFound: boolean;
  bowEquipped: boolean;
  equippedWeaponId?: WeaponId;
  unlockedWeaponIds?: WeaponId[];
  currentRegionId?: RegionBiomeId;
  completedObjectiveIds: string[];
  targetsHit: number;
  enemiesDefeated: number;
  elapsedSeconds: number;
}

export interface InputSnapshot {
  moveX: number; // -1..1 (right positive)
  moveY: number; // -1..1 (forward positive)
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  jumpPressed: boolean;
  aimHeld: boolean;
  blockHeld: boolean;
  shootDown: boolean;
  shootJustPressed: boolean;
  shootReleased: boolean;
  toggleBowPressed: boolean;
  cycleWeaponPressed: boolean;
  selectWeaponSlot: number | null;
  interactPressed: boolean;
  openMapPressed: boolean;
  pausePressed: boolean;
}

export interface CharacterProductionEntry {
  id: string;
  name: string;
  kanda: string;
  category:
    | 'Ayodhya & Royal Family'
    | 'Sages & Divine Figures'
    | 'Vanara Allies'
    | 'Lanka & Rakshasas'
    | 'Forest & Other Figures'
    | 'Supporting Populations';
  role: string;
  glbUrl: string | null;
  designStatus: 'completed' | 'in-progress' | 'planned';
  modelStatus: 'procedural-placeholder' | 'sculpted-glb' | 'planned';
  textureStatus: 'procedural-pbr' | 'final-pbr' | 'planned';
  riggingStatus: 'articulated-procedural' | 'skeletal-glb' | 'planned';
  animationStatus: 'procedural-kinematics' | 'mocap-clips' | 'planned';
  voiceStatus: 'sfx-only' | 'recorded' | 'planned';
  gameplayIntegration: 'playable' | 'enemy-ai' | 'planned';
  androidOptimization: 'instanced-lod-ready' | 'planned';
  pcOptimization: 'pbr-ready' | 'planned';
  testingStatus: 'phase1-active' | 'pending';
  notes: string;
}

export interface WorldLocationEntry {
  id: string;
  name: string;
  kanda: KandaId;
  kandaLabel: string;
  regionType: 'Kingdom' | 'Ashrama' | 'Forest' | 'River' | 'Mountain' | 'Ocean / Crossing' | 'Fortress';
  mapCoords: { x: number; y: number }; // 0..1000 normalized SVG atlas coordinates
  explorableBiomeId: RegionBiomeId | null;
  unlockedStatus: 'explorable-3d' | 'story-preview' | 'locked-stage';
  valmikiSource: string;
  traditionalIdentification: string;
  debatedGeography: string;
  creativeReconstruction: string;
  characters: string[];
  storyEvents: string[];
  missions: string[];
}

export interface StoryMissionEntry {
  id: string;
  kanda: KandaId;
  kandaTitle: string;
  stageOrder: number;
  chapterTitle: string;
  locationIds: string[];
  keyCharacters: string[];
  chronologicalSummary: string;
  unlocksAndRewards: string[];
  valmikiRef: string;
  gameplayStatus: 'playable-now' | 'in-production' | 'planned-stage';
  creativeGameplayNote: string;
}

export interface AssetManifestEntry {
  id: string;
  name: string;
  category:
    | 'Character'
    | 'Animation'
    | 'Weapon'
    | 'Environment'
    | 'Building'
    | 'Vegetation'
    | 'Texture'
    | 'Audio SFX'
    | 'Cinematic';
  targetFormat: string;
  sourceOrLicense: string;
  status: 'Procedural Active' | 'PBR Texture Active' | 'WebAudio Active' | 'Awaiting Studio Asset';
  qualityLevel: 'Placeholders Clearly Labeled' | 'AAA PBR Procedural' | 'Planned Studio GLB';
  mobileOptimization: string;
  pcOptimization: string;
}

export interface ProductionCheckItem {
  id: string;
  requirement: string;
  status: 'Complete' | 'Partial' | 'Asset Dependency';
  verificationNote: string;
}
