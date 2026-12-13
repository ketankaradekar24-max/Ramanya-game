import * as THREE from 'three';
import { KHANDA_SPEC, SHAKTI_SPEAR_SPEC } from '../../data/weapons/weaponsData';
import type { WeaponId } from '../core/types';
import type { PhysicsWorld, RayHitResult } from '../physics/PhysicsWorld';

interface ThrownSpear {
  mesh: THREE.Group;
  trail: THREE.Line;
  trailPositions: number[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
}

interface SlashVfx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export interface WeaponCombatImpact {
  hitEnemyDamage: number;
  hitTargetId?: string;
  position: THREE.Vector3;
  kind: 'melee' | 'spear';
}

export class WeaponSystem {
  private scene: THREE.Scene;
  private physics: PhysicsWorld;

  public equippedWeapon: WeaponId = 'kodanda_bow';
  public unlockedWeapons = new Set<WeaponId>(['kodanda_bow', 'khanda_sword']);

  public meleeCooldown = 0;
  public spearCooldown = 0;
  public astraCooldown = 0;

  private thrownSpears: ThrownSpear[] = [];
  private slashEffects: SlashVfx[] = [];
  private _nextPos = new THREE.Vector3();
  private _dir = new THREE.Vector3();

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;
  }

  get isBowCategoryEquipped(): boolean {
    return this.equippedWeapon === 'kodanda_bow' || this.equippedWeapon === 'agneyastra_bow';
  }

  unlockWeapon(id: WeaponId): boolean {
    if (this.unlockedWeapons.has(id)) return false;
    this.unlockedWeapons.add(id);
    return true;
  }

  selectWeapon(id: WeaponId): boolean {
    if (!this.unlockedWeapons.has(id)) return false;
    this.equippedWeapon = id;
    return true;
  }

  selectBySlot(slot: number): boolean {
    const order: WeaponId[] = ['kodanda_bow', 'khanda_sword', 'shakti_spear', 'agneyastra_bow'];
    const target = order[slot - 1];
    if (!target) return false;
    return this.selectWeapon(target);
  }

  cycleNextWeapon(): WeaponId {
    const order: WeaponId[] = ['kodanda_bow', 'khanda_sword', 'shakti_spear', 'agneyastra_bow'];
    const unlocked = order.filter((w) => this.unlockedWeapons.has(w));
    if (unlocked.length === 0) return this.equippedWeapon;
    const idx = unlocked.indexOf(this.equippedWeapon);
    const next = unlocked[(idx + 1) % unlocked.length];
    this.equippedWeapon = next;
    return next;
  }

  triggerMeleeSlash(
    playerPos: THREE.Vector3,
    forwardXZ: THREE.Vector3,
    enemyPos: THREE.Vector3,
    enemyAlive: boolean,
    targets: { id: string; position: THREE.Vector3 }[]
  ): WeaponCombatImpact | null {
    if (this.meleeCooldown > 0) return null;
    this.meleeCooldown = KHANDA_SPEC.cooldownSec;

    // Spawn golden curved blade arc visual
    const arcGeo = new THREE.RingGeometry(0.95, 1.55, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xf4cf6b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.position.set(playerPos.x, playerPos.y + 1.15, playerPos.z);
    arcMesh.rotation.x = -Math.PI / 2;
    arcMesh.rotation.z = -Math.atan2(forwardXZ.x, forwardXZ.z) + Math.PI / 2;
    this.scene.add(arcMesh);
    this.slashEffects.push({ mesh: arcMesh, age: 0, maxAge: 0.24 });

    // Check forward arc collision against enemy
    if (enemyAlive) {
      const toEnemy = new THREE.Vector3().subVectors(enemyPos, playerPos);
      const dist = toEnemy.length();
      if (dist <= KHANDA_SPEC.range) {
        toEnemy.y = 0;
        toEnemy.normalize();
        const dot = forwardXZ.x * toEnemy.x + forwardXZ.z * toEnemy.z;
        if (dot >= KHANDA_SPEC.arcDot || dist < 1.5) {
          return {
            hitEnemyDamage: KHANDA_SPEC.damage,
            position: enemyPos.clone().setY(enemyPos.y + 1.2),
            kind: 'melee',
          };
        }
      }
    }

    // Check melee reach against wooden targets
    for (const t of targets) {
      const dist = t.position.distanceTo(playerPos);
      if (dist <= KHANDA_SPEC.range + 0.4) {
        return {
          hitEnemyDamage: 0,
          hitTargetId: t.id,
          position: t.position.clone(),
          kind: 'melee',
        };
      }
    }

    return null;
  }

  throwShaktiSpear(origin: THREE.Vector3, aimDir: THREE.Vector3): boolean {
    if (this.spearCooldown > 0) return false;
    this.spearCooldown = SHAKTI_SPEAR_SPEC.cooldownSec;

    const g = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.016, 1.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3718, roughness: 0.5 })
    );
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: 0xf4c85b, metalness: 0.88, roughness: 0.22 })
    );
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 1.02;
    g.add(shaft, blade);

    g.position.copy(origin);
    this._nextPos.copy(origin).add(aimDir);
    g.lookAt(this._nextPos);
    this.scene.add(g);

    const trailGeo = new THREE.BufferGeometry();
    const trailPositions = [origin.x, origin.y, origin.z, origin.x, origin.y, origin.z];
    trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailPositions, 3));
    const trail = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0xf0c965, transparent: true, opacity: 0.72 })
    );
    this.scene.add(trail);

    this.thrownSpears.push({
      mesh: g,
      trail,
      trailPositions,
      position: origin.clone(),
      velocity: aimDir.clone().normalize().multiplyScalar(SHAKTI_SPEAR_SPEC.launchSpeed),
      age: 0,
    });

    return true;
  }

  update(dt: number): { hit: RayHitResult; damage: number }[] {
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.spearCooldown > 0) this.spearCooldown = Math.max(0, this.spearCooldown - dt);
    if (this.astraCooldown > 0) this.astraCooldown = Math.max(0, this.astraCooldown - dt);

    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const s = this.slashEffects[i];
      s.age += dt;
      const t = s.age / s.maxAge;
      s.mesh.scale.setScalar(1 + t * 0.45);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.78);
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashEffects.splice(i, 1);
      }
    }

    const spearImpacts: { hit: RayHitResult; damage: number }[] = [];
    for (let i = this.thrownSpears.length - 1; i >= 0; i--) {
      const sp = this.thrownSpears[i];
      sp.age += dt;
      if (sp.age > 3.8) {
        this.removeSpearAt(i);
        continue;
      }

      sp.velocity.y -= SHAKTI_SPEAR_SPEC.gravity * dt;
      this._nextPos.copy(sp.position).addScaledVector(sp.velocity, dt);
      this._dir.subVectors(this._nextPos, sp.position);
      const stepDist = this._dir.length();

      if (stepDist > 0.0001) {
        this._dir.divideScalar(stepDist);
        const hit = this.physics.castRay(
          { x: sp.position.x, y: sp.position.y, z: sp.position.z },
          { x: this._dir.x, y: this._dir.y, z: this._dir.z },
          stepDist + 0.2,
          true
        );
        if (hit) {
          spearImpacts.push({ hit, damage: SHAKTI_SPEAR_SPEC.throwDamage });
          this.removeSpearAt(i);
          continue;
        }
      }

      sp.position.copy(this._nextPos);
      sp.mesh.position.copy(sp.position);
      this._nextPos.copy(sp.position).add(sp.velocity);
      sp.mesh.lookAt(this._nextPos);

      sp.trailPositions.push(sp.position.x, sp.position.y, sp.position.z);
      if (sp.trailPositions.length > 36) {
        sp.trailPositions.splice(0, 3);
      }
      sp.trail.geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(sp.trailPositions, 3)
      );
      sp.trail.geometry.computeBoundingSphere();
    }

    return spearImpacts;
  }

  private removeSpearAt(index: number): void {
    const sp = this.thrownSpears[index];
    this.scene.remove(sp.mesh);
    this.scene.remove(sp.trail);
    sp.trail.geometry.dispose();
    (sp.trail.material as THREE.Material).dispose();
    sp.mesh.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.thrownSpears.splice(index, 1);
  }

  reset(keepUnlocked = false): void {
    while (this.thrownSpears.length > 0) this.removeSpearAt(0);
    while (this.slashEffects.length > 0) {
      const s = this.slashEffects.pop()!;
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    }
    this.meleeCooldown = 0;
    this.spearCooldown = 0;
    this.astraCooldown = 0;
    if (!keepUnlocked) {
      this.unlockedWeapons = new Set<WeaponId>(['kodanda_bow', 'khanda_sword']);
      this.equippedWeapon = 'kodanda_bow';
    }
  }

  dispose(): void {
    this.reset(true);
  }
}
