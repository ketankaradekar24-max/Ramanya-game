import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { EnemyState } from '../core/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { ProceduralTextures } from '../world/ProceduralTextures';
import { terrainHeightAt } from '../world/TerrainMath';

export interface EnemyUpdateResult {
  attackedPlayerDamage: number;
  alertTriggered: boolean;
}

function createMuscularLimb(len: number, topR: number, midR: number, botR: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(Math.max(0.01, botR * 0.7), 0),
    new THREE.Vector2(botR, len * 0.1),
    new THREE.Vector2(midR, len * 0.58),
    new THREE.Vector2(topR, len * 0.9),
    new THREE.Vector2(Math.max(0.01, topR * 0.75), len),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.translate(0, -len, 0);
  geo.computeVertexNormals();
  return geo;
}

export class ForestEnemy {
  public readonly id = 'dandaka_marauder_1';
  public readonly name = 'Rakshasa Forest Marauder';
  public root = new THREE.Group();
  public position = new THREE.Vector3();
  public maxHealth = 140;
  public health = 140;
  public state: EnemyState = 'patrol';

  private spawnPos: THREE.Vector3;
  private patrolPoints: THREE.Vector3[];
  private patrolIndex = 0;
  private stateTimer = 0;
  private attackCooldown = 0;
  private attackStrikeDone = false;
  private walkPhase = 0;
  private respawnTimer = 0;
  private yaw = 0;

  private physics: PhysicsWorld;
  private hitBody: RAPIER.RigidBody;
  private textures = new ProceduralTextures();

  // Articulated rig joints
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private bodyMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, physics: PhysicsWorld, spawnX: number, spawnZ: number) {
    this.physics = physics;
    const y = terrainHeightAt(spawnX, spawnZ);
    this.spawnPos = new THREE.Vector3(spawnX, y, spawnZ);
    this.position.copy(this.spawnPos);
    this.patrolPoints = [
      new THREE.Vector3(spawnX - 4, terrainHeightAt(spawnX - 4, spawnZ + 3), spawnZ + 3),
      new THREE.Vector3(spawnX + 5, terrainHeightAt(spawnX + 5, spawnZ - 4), spawnZ - 4),
      new THREE.Vector3(spawnX + 1, terrainHeightAt(spawnX + 1, spawnZ + 6), spawnZ + 6),
    ];

    const skinTex = this.textures.createSkinTexture(256, '#4f3b33');
    this.bodyMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.62,
      metalness: 0.08,
    });

    this.buildModel();
    this.root.position.copy(this.position);
    scene.add(this.root);

    const hit = this.physics.createEnemyHitCollider(spawnX, y, spawnZ, 0.72, 0.52, this.id);
    this.hitBody = hit.body;
  }

  private buildModel(): void {
    const stoneTex = this.textures.createStoneTextures(256, 2);
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x352b24,
      normalMap: stoneTex.normalMap,
      roughness: 0.42,
      metalness: 0.74,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb88635,
      roughness: 0.28,
      metalness: 0.86,
    });
    const clothMat = new THREE.MeshStandardMaterial({
      map: this.textures.createSilkTexture(128, '#5f1b17', '#b57d29'),
      roughness: 0.76,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff6a00,
      emissiveIntensity: 1.4,
    });

    this.torsoGroup.position.y = 1.05;
    this.root.add(this.torsoGroup);

    // Sculpted Muscular Armored Torso (2.05m stature)
    const chestGeo = createMuscularLimb(0.58, 0.28, 0.295, 0.205);
    chestGeo.translate(0, 0.56, 0);
    const chest = new THREE.Mesh(chestGeo, this.bodyMat);
    chest.scale.set(1.22, 1, 0.84);
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    const breastplate = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.23, 0.36, 12), armorMat);
    breastplate.scale.set(1.2, 1, 0.86);
    breastplate.position.y = 0.33;
    breastplate.castShadow = true;
    this.torsoGroup.add(breastplate);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), brassMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.04;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.3, 0.35, 12), clothMat);
    skirt.position.y = -0.14;
    this.torsoGroup.add(belt, skirt);

    // Sculpted fierce head + horned bronze helm
    this.headGroup.position.y = 0.64;
    this.torsoGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), this.bodyMat);
    skull.scale.set(0.92, 1.08, 1.0);
    skull.position.y = 0.1;
    skull.castShadow = true;
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      armorMat
    );
    helm.position.y = 0.11;
    this.headGroup.add(skull, helm);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.19, 7), brassMat);
      horn.position.set(side * 0.12, 0.23, 0);
      horn.rotation.z = side * -0.52;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), eyeMat);
      eye.position.set(side * 0.048, 0.115, 0.13);
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.045, 5), new THREE.MeshStandardMaterial({ color: 0xddd4c0 }));
      tusk.position.set(side * 0.036, 0.045, 0.135);
      tusk.rotation.x = -0.2;
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), armorMat);
      pauldron.scale.set(1.2, 0.82, 1.0);
      pauldron.position.set(side * 0.36, 0.49, 0);
      this.headGroup.add(horn, eye, tusk);
      this.torsoGroup.add(pauldron);
    });

    // Sculpted Arms + Heavy War Mace
    this.leftArm.position.set(-0.36, 0.48, 0);
    const lArmMesh = new THREE.Mesh(createMuscularLimb(0.62, 0.075, 0.072, 0.05), this.bodyMat);
    lArmMesh.castShadow = true;
    this.leftArm.add(lArmMesh);
    this.torsoGroup.add(this.leftArm);

    this.rightArm.position.set(0.36, 0.48, 0);
    const rArmMesh = new THREE.Mesh(createMuscularLimb(0.62, 0.075, 0.072, 0.05), this.bodyMat);
    rArmMesh.castShadow = true;
    this.rightArm.add(rArmMesh);

    const maceHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.85, 8), armorMat);
    maceHandle.position.set(0, -0.62, 0.25);
    maceHandle.rotation.x = Math.PI / 2 - 0.2;
    const maceHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), brassMat);
    maceHead.position.set(0, -0.7, 0.65);
    maceHead.castShadow = true;
    this.rightArm.add(maceHandle, maceHead);
    this.torsoGroup.add(this.rightArm);

    // Sculpted Legs
    this.leftLeg.position.set(-0.14, 1.0, 0);
    const lLegMesh = new THREE.Mesh(createMuscularLimb(0.96, 0.1, 0.092, 0.064), this.bodyMat);
    lLegMesh.castShadow = true;
    this.leftLeg.add(lLegMesh);

    this.rightLeg.position.set(0.14, 1.0, 0);
    const rLegMesh = new THREE.Mesh(createMuscularLimb(0.96, 0.1, 0.092, 0.064), this.bodyMat);
    rLegMesh.castShadow = true;
    this.rightLeg.add(rLegMesh);

    this.root.add(this.leftLeg, this.rightLeg);
  }

  takeDamage(amount: number, knockbackDir?: THREE.Vector3): { killed: boolean } {
    if (this.state === 'dead') return { killed: false };
    this.health = Math.max(0, this.health - amount);
    this.bodyMat.emissive.setHex(0xb82018);
    this.bodyMat.emissiveIntensity = 1.1;

    if (knockbackDir) {
      this.position.x += knockbackDir.x * 0.65;
      this.position.z += knockbackDir.z * 0.65;
      this.position.y = terrainHeightAt(this.position.x, this.position.z);
    }

    if (this.health <= 0) {
      this.state = 'dead';
      this.stateTimer = 0;
      this.respawnTimer = 18;
      this.hitBody.setNextKinematicTranslation({ x: this.position.x, y: -50, z: this.position.z });
      return { killed: true };
    }

    this.state = 'hurt';
    this.stateTimer = 0.32;
    return { killed: false };
  }

  reset(): void {
    this.health = this.maxHealth;
    this.state = 'patrol';
    this.position.copy(this.spawnPos);
    this.root.position.copy(this.position);
    this.root.rotation.set(0, 0, 0);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.bodyMat.emissiveIntensity = 0;
    this.attackCooldown = 0;
    this.respawnTimer = 0;
    this.hitBody.setNextKinematicTranslation({
      x: this.position.x,
      y: this.position.y + 1.05,
      z: this.position.z,
    });
  }

  update(dt: number, playerPos: THREE.Vector3): EnemyUpdateResult {
    let attackedPlayerDamage = 0;
    let alertTriggered = false;

    this.bodyMat.emissiveIntensity = Math.max(0, this.bodyMat.emissiveIntensity - dt * 4.5);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const distToPlayer = this.position.distanceTo(playerPos);

    if (this.state === 'dead') {
      this.stateTimer += dt;
      this.root.rotation.x = THREE.MathUtils.damp(this.root.rotation.x, -Math.PI / 2, 7, dt);
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.reset();
      }
      return { attackedPlayerDamage: 0, alertTriggered: false };
    }

    if (this.state === 'hurt') {
      this.stateTimer -= dt;
      this.torsoGroup.rotation.x = -0.25;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    } else if (this.state === 'idle') {
      this.stateTimer -= dt;
      if (distToPlayer < 22) {
        this.state = 'detect';
        this.stateTimer = 0.55;
        alertTriggered = true;
      } else if (this.stateTimer <= 0) {
        this.state = 'patrol';
      }
    } else if (this.state === 'patrol') {
      if (distToPlayer < 22) {
        this.state = 'detect';
        this.stateTimer = 0.55;
        alertTriggered = true;
      } else {
        const target = this.patrolPoints[this.patrolIndex];
        const dx = target.x - this.position.x;
        const dz = target.z - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
          this.state = 'idle';
          this.stateTimer = 1.6;
        } else {
          this.moveTowards(dx / d, dz / d, 2.2, dt);
        }
      }
    } else if (this.state === 'detect') {
      this.stateTimer -= dt;
      this.facePoint(playerPos.x, playerPos.z, dt);
      this.rightArm.rotation.x = -1.6;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    } else if (this.state === 'chase') {
      if (distToPlayer > 34) {
        this.state = 'patrol';
      } else if (distToPlayer < 2.35 && this.attackCooldown <= 0) {
        this.state = 'attack';
        this.stateTimer = 0.78;
        this.attackStrikeDone = false;
      } else {
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        if (d > 1.8) {
          this.moveTowards(dx / d, dz / d, 4.4, dt);
        } else {
          this.facePoint(playerPos.x, playerPos.z, dt);
        }
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      this.facePoint(playerPos.x, playerPos.z, dt);
      if (this.stateTimer > 0.42) {
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -2.2, 12, dt);
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, -0.18, 10, dt);
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0.55, 22, dt);
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.25, 16, dt);
        if (!this.attackStrikeDone && this.stateTimer <= 0.36) {
          this.attackStrikeDone = true;
          if (distToPlayer < 2.85) {
            attackedPlayerDamage = 18;
          }
        }
      }
      if (this.stateTimer <= 0) {
        this.attackCooldown = 1.25;
        this.state = 'chase';
      }
    }

    if (this.state !== 'attack' && this.state !== 'detect') {
      const moving = this.state === 'patrol' || this.state === 'chase';
      if (moving) {
        this.walkPhase += dt * (this.state === 'chase' ? 9.5 : 5.2);
        const s = Math.sin(this.walkPhase);
        this.leftLeg.rotation.x = s * 0.55;
        this.rightLeg.rotation.x = -s * 0.55;
        this.leftArm.rotation.x = -s * 0.45;
        this.rightArm.rotation.x = s * 0.45 - 0.2;
        this.torsoGroup.rotation.x = this.state === 'chase' ? 0.14 : 0.04;
      } else {
        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 8, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 8, dt);
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0, 8, dt);
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.25, 8, dt);
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0, 8, dt);
      }
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.hitBody.setNextKinematicTranslation({
      x: this.position.x,
      y: this.position.y + 1.05,
      z: this.position.z,
    });

    return { attackedPlayerDamage, alertTriggered };
  }

  private moveTowards(nx: number, nz: number, speed: number, dt: number): void {
    this.position.x += nx * speed * dt;
    this.position.z += nz * speed * dt;
    this.position.y = terrainHeightAt(this.position.x, this.position.z);
    const targetYaw = Math.atan2(nx, nz);
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8);
  }

  private facePoint(tx: number, tz: number, dt: number): void {
    const targetYaw = Math.atan2(tx - this.position.x, tz - this.position.z);
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 10);
  }

  dispose(): void {
    this.textures.dispose();
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
  }
}
