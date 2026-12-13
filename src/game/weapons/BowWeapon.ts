import * as THREE from 'three';
import { AGNEYASTRA_SPEC, KODANDA_BOW } from '../../data/weapons/weaponsData';
import type { PhysicsWorld, RayHitResult } from '../physics/PhysicsWorld';

export interface ActiveArrow {
  mesh: THREE.Group;
  trail: THREE.Line;
  trailPositions: number[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  isDivineFire: boolean;
  alive: boolean;
  lodged: boolean;
  age: number;
}

export interface ArrowImpactEvent {
  hit: RayHitResult;
  damage: number;
  position: THREE.Vector3;
  isDivineFire: boolean;
}

interface BurstEffect {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export class BowWeapon {
  private scene: THREE.Scene;
  private physics: PhysicsWorld;
  private arrows: ActiveArrow[] = [];
  private bursts: BurstEffect[] = [];

  private shaftMat: THREE.MeshStandardMaterial;
  private tipMat: THREE.MeshStandardMaterial;
  private fletchMat: THREE.MeshStandardMaterial;
  private trailMat: THREE.LineBasicMaterial;
  private fireTipMat: THREE.MeshStandardMaterial;
  private fireTrailMat: THREE.LineBasicMaterial;

  public equipped = true;
  public drawCharge = 0;
  public isDrawing = false;
  public arrowCount = KODANDA_BOW.startingArrows;

  private _nextPos = new THREE.Vector3();
  private _dir = new THREE.Vector3();

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;
    this.shaftMat = new THREE.MeshStandardMaterial({ color: 0xa0753f, roughness: 0.65 });
    this.tipMat = new THREE.MeshStandardMaterial({ color: 0xe3e7ed, metalness: 0.88, roughness: 0.22 });
    this.fletchMat = new THREE.MeshStandardMaterial({ color: 0xdf3b2c, roughness: 0.65 });
    this.trailMat = new THREE.LineBasicMaterial({ color: 0xf6d57a, transparent: true, opacity: 0.58 });

    this.fireTipMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff6200,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    this.fireTrailMat = new THREE.LineBasicMaterial({ color: 0xff7b1c, transparent: true, opacity: 0.88 });
  }

  private createArrowMesh(isDivineFire: boolean): THREE.Group {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.94, 6),
      isDivineFire ? this.fireTipMat : this.shaftMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.castShadow = true;

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(isDivineFire ? 0.032 : 0.022, 0.095, 4),
      isDivineFire ? this.fireTipMat : this.tipMat
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.49;

    const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 3), this.fletchMat);
    fletch.rotation.x = -Math.PI / 2;
    fletch.position.z = -0.39;

    g.add(shaft, tip, fletch);

    if (isDivineFire) {
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.55 })
      );
      aura.position.z = 0.42;
      g.add(aura);
    }

    return g;
  }

  private spawnFireBurst(pos: THREE.Vector3): void {
    const geo = new THREE.SphereGeometry(0.45, 14, 12);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff9326,
      transparent: true,
      opacity: 0.82,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.bursts.push({ mesh, age: 0, maxAge: 0.42 });
  }

  fireArrow(
    origin: THREE.Vector3,
    aimDirection: THREE.Vector3,
    charge: number,
    isDivineFire = false
  ): boolean {
    if (!this.equipped || this.arrowCount <= 0) return false;
    this.arrowCount -= 1;

    const clamped = Math.max(0.2, Math.min(1, charge));
    const speed =
      THREE.MathUtils.lerp(KODANDA_BOW.minLaunchSpeed, KODANDA_BOW.maxLaunchSpeed, clamped) *
      (isDivineFire ? 1.15 : 1);
    const baseDmg = THREE.MathUtils.lerp(KODANDA_BOW.baseDamage, KODANDA_BOW.maxDrawDamage, clamped);
    const damage = Math.round(baseDmg * (isDivineFire ? AGNEYASTRA_SPEC.damageMultiplier : 1));

    const mesh = this.createArrowMesh(isDivineFire);
    mesh.position.copy(origin);
    this._nextPos.copy(origin).add(aimDirection);
    mesh.lookAt(this._nextPos);
    this.scene.add(mesh);

    const trailGeo = new THREE.BufferGeometry();
    const trailPositions = [origin.x, origin.y, origin.z, origin.x, origin.y, origin.z];
    trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailPositions, 3));
    const trail = new THREE.Line(trailGeo, isDivineFire ? this.fireTrailMat : this.trailMat);
    this.scene.add(trail);

    this.arrows.push({
      mesh,
      trail,
      trailPositions,
      position: origin.clone(),
      velocity: aimDirection.clone().normalize().multiplyScalar(speed),
      damage,
      isDivineFire,
      alive: true,
      lodged: false,
      age: 0,
    });

    return true;
  }

  update(dt: number, playerPos: THREE.Vector3): { impacts: ArrowImpactEvent[]; recovered: number } {
    const impacts: ArrowImpactEvent[] = [];
    let recovered = 0;

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const t = b.age / b.maxAge;
      const scale = 1 + t * 5.2;
      b.mesh.scale.setScalar(scale);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.8);
      if (b.age >= b.maxAge) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.age += dt;

      if (a.lodged) {
        if (a.age > 0.6 && this.arrowCount < KODANDA_BOW.maxArrows && a.position.distanceTo(playerPos) < 2.2) {
          this.arrowCount += 1;
          recovered += 1;
          this.removeArrowAt(i);
          continue;
        }
        if (a.age > 24) {
          this.removeArrowAt(i);
        }
        continue;
      }

      if (!a.alive || a.age > 8) {
        this.removeArrowAt(i);
        continue;
      }

      a.velocity.y -= KODANDA_BOW.gravity * (a.isDivineFire ? 0.55 : 1) * dt;
      this._nextPos.copy(a.position).addScaledVector(a.velocity, dt);
      this._dir.subVectors(this._nextPos, a.position);
      const stepDist = this._dir.length();

      if (stepDist > 0.0001) {
        this._dir.divideScalar(stepDist);
        const hit = this.physics.castRay(
          { x: a.position.x, y: a.position.y, z: a.position.z },
          { x: this._dir.x, y: this._dir.y, z: this._dir.z },
          stepDist + 0.16,
          true
        );

        if (hit) {
          a.position.set(hit.point.x, hit.point.y, hit.point.z);
          a.mesh.position.copy(a.position);
          a.lodged = true;
          a.age = 0;
          a.trail.visible = false;

          if (a.isDivineFire) {
            this.spawnFireBurst(a.position);
          }

          impacts.push({
            hit,
            damage: a.damage,
            position: a.position.clone(),
            isDivineFire: a.isDivineFire,
          });

          if (hit.tag?.kind === 'enemy' || a.isDivineFire) {
            this.removeArrowAt(i);
          }
          continue;
        }
      }

      a.position.copy(this._nextPos);
      a.mesh.position.copy(a.position);
      this._nextPos.copy(a.position).add(a.velocity);
      a.mesh.lookAt(this._nextPos);

      a.trailPositions.push(a.position.x, a.position.y, a.position.z);
      if (a.trailPositions.length > 42) {
        a.trailPositions.splice(0, 3);
      }
      a.trail.geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(a.trailPositions, 3)
      );
      a.trail.geometry.computeBoundingSphere();
    }

    return { impacts, recovered };
  }

  private removeArrowAt(index: number): void {
    const a = this.arrows[index];
    this.scene.remove(a.mesh);
    this.scene.remove(a.trail);
    a.trail.geometry.dispose();
    this.arrows.splice(index, 1);
  }

  reset(): void {
    while (this.arrows.length > 0) {
      this.removeArrowAt(0);
    }
    while (this.bursts.length > 0) {
      const b = this.bursts.pop()!;
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.drawCharge = 0;
    this.isDrawing = false;
    this.arrowCount = KODANDA_BOW.startingArrows;
  }

  dispose(): void {
    this.reset();
    this.shaftMat.dispose();
    this.tipMat.dispose();
    this.fletchMat.dispose();
    this.trailMat.dispose();
    this.fireTipMat.dispose();
    this.fireTrailMat.dispose();
  }
}
