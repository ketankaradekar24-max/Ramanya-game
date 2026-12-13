import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { terrainHeightAt } from '../world/TerrainMath';

export class ThirdPersonCamera {
  public camera: THREE.PerspectiveCamera;
  public yaw = Math.PI; // Facing -Z (north toward shrine & waterfall)
  public pitch = 0.22;

  private currentPos = new THREE.Vector3(0, 4, 20);
  private currentLookAt = new THREE.Vector3(0, 1.5, 14);
  private currentShoulder = 0.35;
  private currentDist = 4.6;

  private _pivot = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _forward = new THREE.Vector3();
  private _desiredPos = new THREE.Vector3();
  private _rayDir = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 320);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  applyLookDelta(dx: number, dy: number, sensitivity: number, invertY: boolean): void {
    const sens = 0.0024 * sensitivity;
    this.yaw -= dx * sens;
    const sign = invertY ? -1 : 1;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * sign, -0.48, 1.15);
  }

  getForwardXZ(out: THREE.Vector3): THREE.Vector3 {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    return out;
  }

  getRightXZ(out: THREE.Vector3): THREE.Vector3 {
    out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    return out;
  }

  getAimRay(physics: PhysicsWorld, maxRange = 110): { origin: THREE.Vector3; targetPoint: THREE.Vector3 } {
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const hit = physics.castRay(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: dir.x, y: dir.y, z: dir.z },
      maxRange,
      true
    );
    const targetPoint = hit
      ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z)
      : origin.clone().addScaledVector(dir, maxRange);
    return { origin, targetPoint };
  }

  snapTo(playerPos: THREE.Vector3): void {
    this._pivot.set(playerPos.x, playerPos.y + 1.48, playerPos.z);
    this.getForwardXZ(this._forward);
    this.currentPos.copy(this._pivot).addScaledVector(this._forward, -4.6);
    this.currentPos.y += 1.4;
    this.currentLookAt.copy(this._pivot);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    isAiming: boolean,
    isSprinting: boolean,
    physics: PhysicsWorld
  ): void {
    const targetFov = isAiming ? 43 : isSprinting ? 64 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    const targetDist = isAiming ? 2.45 : 4.65;
    const targetShoulder = isAiming ? 0.68 : 0.34;
    this.currentDist = THREE.MathUtils.damp(this.currentDist, targetDist, 12, dt);
    this.currentShoulder = THREE.MathUtils.damp(this.currentShoulder, targetShoulder, 12, dt);

    this._pivot.set(playerPos.x, playerPos.y + (isAiming ? 1.56 : 1.44), playerPos.z);
    this.getRightXZ(this._right);
    this._pivot.addScaledVector(this._right, this.currentShoulder);

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const offsetX = Math.sin(this.yaw) * cosP * this.currentDist;
    const offsetY = sinP * this.currentDist;
    const offsetZ = Math.cos(this.yaw) * cosP * this.currentDist;

    this._desiredPos.set(
      this._pivot.x + offsetX,
      this._pivot.y + offsetY,
      this._pivot.z + offsetZ
    );

    // Camera collision check via Rapier raycast from pivot -> desired camera position
    this._rayDir.subVectors(this._desiredPos, this._pivot);
    const desiredLen = this._rayDir.length();
    if (desiredLen > 0.01) {
      this._rayDir.divideScalar(desiredLen);
      const hit = physics.castRay(
        { x: this._pivot.x, y: this._pivot.y, z: this._pivot.z },
        { x: this._rayDir.x, y: this._rayDir.y, z: this._rayDir.z },
        desiredLen,
        true
      );
      if (hit && hit.tag?.kind !== 'enemy' && hit.tag?.kind !== 'target') {
        const safeDist = Math.max(0.75, hit.toi - 0.25);
        this._desiredPos.copy(this._pivot).addScaledVector(this._rayDir, safeDist);
      }
    }

    // Clamp above terrain floor
    const floorY = terrainHeightAt(this._desiredPos.x, this._desiredPos.z) + 0.42;
    if (this._desiredPos.y < floorY) {
      this._desiredPos.y = floorY;
    }

    const dampLambda = isAiming ? 22 : 16;
    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this._desiredPos.x, dampLambda, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this._desiredPos.y, dampLambda, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this._desiredPos.z, dampLambda, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, this._pivot.x, 20, dt);
    this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, this._pivot.y, 20, dt);
    this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, this._pivot.z, 20, dt);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}
