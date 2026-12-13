import * as THREE from 'three';
import { AGNEYASTRA_SPEC, KHANDA_SPEC, KODANDA_BOW } from '../../data/weapons/weaponsData';
import type { AudioManager } from '../audio/AudioManager';
import type { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import type { InputSnapshot, PlayerLocomotionState } from '../core/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { BowWeapon } from '../weapons/BowWeapon';
import type { WeaponSystem } from '../weapons/WeaponSystem';
import { terrainHeightAt } from '../world/TerrainMath';
import type { RamaCharacter } from './RamaCharacter';

export interface PlayerUpdateOutput {
  movedDistance: number;
  didSprint: boolean;
  didJump: boolean;
  didShoot: boolean;
  didMeleeSlash: boolean;
  didSpearThrow: boolean;
  isBlocking: boolean;
  weaponSwitchPrompt: string | null;
}

export class PlayerController {
  public position = new THREE.Vector3(0, 0, 14);
  public yaw = Math.PI;
  public maxHealth = 100;
  public health = 100;
  public maxStamina = 100;
  public stamina = 100;
  public shrineBlessed = false;
  public locomotion: PlayerLocomotionState = 'idle';
  public damageFlash = 0;

  private velocityY = 0;
  private grounded = true;
  private footstepTimer = 0;
  private wasDrawing = false;

  private character: RamaCharacter;
  private bow: BowWeapon;
  private weaponSystem: WeaponSystem;
  private physics: PhysicsWorld;
  private audio: AudioManager;

  private _camFwd = new THREE.Vector3();
  private _camRight = new THREE.Vector3();
  private _moveDir = new THREE.Vector3();
  private _bowOrigin = new THREE.Vector3();
  private _shootDir = new THREE.Vector3();

  constructor(
    character: RamaCharacter,
    bow: BowWeapon,
    weaponSystem: WeaponSystem,
    physics: PhysicsWorld,
    audio: AudioManager
  ) {
    this.character = character;
    this.bow = bow;
    this.weaponSystem = weaponSystem;
    this.physics = physics;
    this.audio = audio;
  }

  spawnAt(x: number, z: number, yaw = Math.PI): void {
    const y = terrainHeightAt(x, z) + 0.05;
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.physics.setPlayerPosition(x, y, z);
    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.yaw;
  }

  takeDamage(amount: number, isBlocking = false): { blocked: boolean } {
    const actual = isBlocking ? Math.max(2, Math.round(amount * (1 - KHANDA_SPEC.blockReduction))) : amount;
    this.health = Math.max(0, this.health - actual);
    this.damageFlash = isBlocking ? 0.3 : 1.0;
    if (isBlocking) {
      this.audio.playShieldBlock();
    } else {
      this.character.triggerHurt();
      this.audio.playPlayerHurt();
    }
    return { blocked: isBlocking };
  }

  update(
    dt: number,
    elapsed: number,
    input: InputSnapshot,
    camera: ThirdPersonCamera
  ): PlayerUpdateOutput {
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    }

    let weaponSwitchPrompt: string | null = null;

    // Weapon Selection (Hotkeys 1..4 or Q cycle)
    if (input.selectWeaponSlot !== null) {
      if (this.weaponSystem.selectBySlot(input.selectWeaponSlot)) {
        this.bow.drawCharge = 0;
        this.bow.isDrawing = false;
        this.wasDrawing = false;
        this.bow.equipped = this.weaponSystem.isBowCategoryEquipped;
      } else {
        weaponSwitchPrompt = 'Unlock the Shakti Spear & Agneyastra at the Dandaka Stone Shrine';
      }
    } else if (input.cycleWeaponPressed || input.toggleBowPressed) {
      this.weaponSystem.cycleNextWeapon();
      this.bow.drawCharge = 0;
      this.bow.isDrawing = false;
      this.wasDrawing = false;
      this.bow.equipped = this.weaponSystem.isBowCategoryEquipped;
    }

    // Camera-relative movement direction
    camera.getForwardXZ(this._camFwd);
    camera.getRightXZ(this._camRight);
    this._moveDir
      .set(0, 0, 0)
      .addScaledVector(this._camFwd, input.moveY)
      .addScaledVector(this._camRight, input.moveX);

    const moveMag = Math.min(1, this._moveDir.length());
    if (moveMag > 0.01) {
      this._moveDir.normalize();
    }

    const equipped = this.weaponSystem.equippedWeapon;
    const isBowSelected = equipped === 'kodanda_bow' || equipped === 'agneyastra_bow';
    const isSwordSelected = equipped === 'khanda_sword';
    const isSpearSelected = equipped === 'shakti_spear';

    const isAiming =
      (isBowSelected && (input.aimHeld || input.shootDown)) ||
      (isSpearSelected && input.aimHeld);
    const isBlocking = isSwordSelected && input.blockHeld;
    const wantsSprint = input.sprint && moveMag > 0.25 && !isAiming && !isBlocking && this.stamina > 4;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 16);
    }

    const baseSpeed = isAiming || isBlocking ? 3.0 : wantsSprint ? 8.6 : moveMag > 0.65 ? 5.6 : 3.2;
    const horizSpeed = moveMag * baseSpeed;

    // Jump & gravity
    let didJump = false;
    if (input.jumpPressed && this.grounded) {
      this.velocityY = 8.4;
      this.grounded = false;
      didJump = true;
      this.audio.playJump();
    }
    this.velocityY = Math.max(-28, this.velocityY - 22 * dt);

    const prevX = this.position.x;
    const prevZ = this.position.z;

    const result = this.physics.movePlayer({
      x: this._moveDir.x * horizSpeed * dt,
      y: this.velocityY * dt,
      z: this._moveDir.z * horizSpeed * dt,
    });

    this.position.set(result.position.x, result.position.y, result.position.z);
    this.grounded = result.grounded;
    if (this.grounded && this.velocityY < 0) {
      this.velocityY = -1.2;
    }

    this.position.x = THREE.MathUtils.clamp(this.position.x, -92, 92);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -86, 92);

    const movedDistance = Math.hypot(this.position.x - prevX, this.position.z - prevZ);

    // Character facing: face camera forward during aiming/blocking/combat, else movement direction
    if (isAiming || isBlocking || input.shootJustPressed) {
      const targetYaw = camera.yaw + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 18);
    } else if (moveMag > 0.08) {
      const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 11);
    }

    // Weapon Actions: Archery / Agneyastra / Khanda Slash / Shakti Spear Throw
    let didShoot = false;
    let didMeleeSlash = false;
    let didSpearThrow = false;

    if (isBowSelected && this.bow.arrowCount > 0) {
      const isDivine = equipped === 'agneyastra_bow';
      if (input.shootDown) {
        if (isDivine && this.weaponSystem.astraCooldown > 0) {
          weaponSwitchPrompt = `Agneyastra recharging (${this.weaponSystem.astraCooldown.toFixed(1)}s)`;
        } else {
          if (!this.wasDrawing) {
            this.audio.playBowDraw();
          }
          this.wasDrawing = true;
          this.bow.isDrawing = true;
          this.bow.drawCharge = Math.min(1, this.bow.drawCharge + dt / KODANDA_BOW.fullDrawTime);
        }
      } else if (input.shootReleased && this.wasDrawing) {
        const charge = Math.max(0.25, this.bow.drawCharge);
        const { targetPoint } = camera.getAimRay(this.physics, 120);
        this._bowOrigin.set(this.position.x, this.position.y + 1.5, this.position.z);
        this._bowOrigin.addScaledVector(this._camRight, 0.18);
        this._bowOrigin.addScaledVector(this._camFwd, 0.45);

        this._shootDir.subVectors(targetPoint, this._bowOrigin).normalize();
        if (this.bow.fireArrow(this._bowOrigin, this._shootDir, charge, isDivine)) {
          didShoot = true;
          this.character.triggerShootRecoil();
          if (isDivine) {
            this.weaponSystem.astraCooldown = AGNEYASTRA_SPEC.cooldownSec;
            this.audio.playAgneyastraShot();
          } else {
            this.audio.playArrowShoot(charge);
          }
        }
        this.wasDrawing = false;
        this.bow.isDrawing = false;
        this.bow.drawCharge = 0;
      } else {
        this.wasDrawing = false;
        this.bow.isDrawing = false;
        this.bow.drawCharge = THREE.MathUtils.damp(this.bow.drawCharge, 0, 14, dt);
      }
    } else {
      this.wasDrawing = false;
      this.bow.isDrawing = false;
      this.bow.drawCharge = 0;

      if (isSwordSelected && input.shootJustPressed && this.weaponSystem.meleeCooldown <= 0) {
        didMeleeSlash = true;
        this.character.triggerMeleeSlash();
        this.audio.playSwordSlash();
      } else if (isSpearSelected && input.shootJustPressed && this.weaponSystem.spearCooldown <= 0) {
        const { targetPoint } = camera.getAimRay(this.physics, 90);
        this._bowOrigin.set(this.position.x, this.position.y + 1.48, this.position.z);
        this._bowOrigin.addScaledVector(this._camRight, 0.22);
        this._bowOrigin.addScaledVector(this._camFwd, 0.52);
        this._shootDir.subVectors(targetPoint, this._bowOrigin).normalize();
        if (this.weaponSystem.throwShaktiSpear(this._bowOrigin, this._shootDir)) {
          didSpearThrow = true;
          this.character.triggerSpearThrust();
          this.audio.playSpearThrow();
        }
      }
    }

    // Locomotion state resolution
    if (!this.grounded) {
      this.locomotion = this.velocityY > 0.5 ? 'jump' : 'fall';
    } else if (didMeleeSlash) {
      this.locomotion = 'melee_slash';
    } else if (didSpearThrow) {
      this.locomotion = 'spear_thrust';
    } else if (isBlocking) {
      this.locomotion = 'shield_block';
    } else if (isAiming) {
      this.locomotion = horizSpeed > 0.35 ? 'aim_move' : 'aim_idle';
    } else if (wantsSprint && horizSpeed > 5.8) {
      this.locomotion = 'sprint';
    } else if (horizSpeed > 3.6) {
      this.locomotion = 'run';
    } else if (horizSpeed > 0.35) {
      this.locomotion = 'walk';
    } else {
      this.locomotion = 'idle';
    }

    // Footstep SFX
    if (this.grounded && horizSpeed > 0.6) {
      this.footstepTimer -= dt * (wantsSprint ? 2.5 : 1.7);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.62;
        this.audio.playFootstep(wantsSprint);
      }
    } else {
      this.footstepTimer = 0.12;
    }

    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.yaw;
    this.character.update(
      dt,
      elapsed,
      this.locomotion,
      horizSpeed,
      equipped,
      this.weaponSystem.unlockedWeapons.has('shakti_spear'),
      isAiming,
      isBlocking,
      this.bow.drawCharge,
      this.bow.arrowCount,
      camera.pitch
    );

    return {
      movedDistance,
      didSprint: wantsSprint,
      didJump,
      didShoot,
      didMeleeSlash,
      didSpearThrow,
      isBlocking,
      weaponSwitchPrompt,
    };
  }
}
