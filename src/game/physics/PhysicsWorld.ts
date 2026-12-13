import RAPIER from '@dimforge/rapier3d-compat';

export type ColliderTag =
  | { kind: 'terrain' }
  | { kind: 'tree' }
  | { kind: 'rock' }
  | { kind: 'target'; targetId: string }
  | { kind: 'enemy'; enemyId: string }
  | { kind: 'player' };

export interface RayHitResult {
  toi: number;
  point: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
  colliderHandle: number;
  tag?: ColliderTag;
}

export class PhysicsWorld {
  private world!: RAPIER.World;
  private characterController!: RAPIER.KinematicCharacterController;
  private playerBody!: RAPIER.RigidBody;
  private playerCollider!: RAPIER.Collider;
  private colliderTags = new Map<number, ColliderTag>();
  private accumulator = 0;
  private initialized = false;

  async init(): Promise<void> {
    if (!this.initialized) {
      await RAPIER.init();
      this.initialized = true;
    }
    this.world = new RAPIER.World({ x: 0, y: -22, z: 0 });
    this.colliderTags.clear();

    this.characterController = this.world.createCharacterController(0.06);
    this.characterController.enableAutostep(0.45, 0.25, true);
    this.characterController.enableSnapToGround(0.35);
    this.characterController.setMaxSlopeClimbAngle((48 * Math.PI) / 180);
    this.characterController.setMinSlopeSlideAngle((52 * Math.PI) / 180);
  }

  createHeightfieldTerrain(
    segmentsX: number,
    segmentsZ: number,
    worldSizeX: number,
    worldSizeZ: number,
    heightSampler: (x: number, z: number) => number
  ): void {
    // Rapier heightfield takes nrows x ncols heights (column-major)
    const nrows = segmentsZ + 1;
    const ncols = segmentsX + 1;
    const heights = new Float32Array(nrows * ncols);

    for (let col = 0; col < ncols; col++) {
      const u = col / segmentsX;
      const x = (u - 0.5) * worldSizeX;
      for (let row = 0; row < nrows; row++) {
        const v = row / segmentsZ;
        const z = (v - 0.5) * worldSizeZ;
        heights[col * nrows + row] = heightSampler(x, z);
      }
    }

    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const colliderDesc = RAPIER.ColliderDesc.heightfield(
      segmentsZ,
      segmentsX,
      heights,
      { x: worldSizeX, y: 1, z: worldSizeZ }
    );
    const collider = this.world.createCollider(colliderDesc, body);
    this.colliderTags.set(collider.handle, { kind: 'terrain' });
  }

  createPlayerController(x: number, y: number, z: number): void {
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.95, z);
    this.playerBody = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(0.5, 0.4);
    this.playerCollider = this.world.createCollider(colliderDesc, this.playerBody);
    this.colliderTags.set(this.playerCollider.handle, { kind: 'player' });
  }

  setPlayerPosition(x: number, y: number, z: number): void {
    if (!this.playerBody) return;
    this.playerBody.setTranslation({ x, y: y + 0.95, z }, true);
  }

  movePlayer(desiredDelta: { x: number; y: number; z: number }): {
    position: { x: number; y: number; z: number };
    grounded: boolean;
  } {
    this.characterController.computeColliderMovement(this.playerCollider, desiredDelta);
    const corrected = this.characterController.computedMovement();
    const cur = this.playerBody.translation();
    const nextX = cur.x + corrected.x;
    const nextY = cur.y + corrected.y;
    const nextZ = cur.z + corrected.z;
    this.playerBody.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    this.world.step();
    const pos = this.playerBody.translation();
    return {
      position: { x: pos.x, y: pos.y - 0.95, z: pos.z },
      grounded: this.characterController.computedGrounded(),
    };
  }

  addStaticCylinder(x: number, y: number, z: number, halfHeight: number, radius: number, tag: ColliderTag): number {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y + halfHeight, z));
    const collider = this.world.createCollider(RAPIER.ColliderDesc.cylinder(halfHeight, radius), body);
    this.colliderTags.set(collider.handle, tag);
    return collider.handle;
  }

  addStaticSphere(x: number, y: number, z: number, radius: number, tag: ColliderTag): number {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const collider = this.world.createCollider(RAPIER.ColliderDesc.ball(radius), body);
    this.colliderTags.set(collider.handle, tag);
    return collider.handle;
  }

  createEnemyHitCollider(
    x: number,
    y: number,
    z: number,
    halfHeight: number,
    radius: number,
    enemyId: string
  ): { body: RAPIER.RigidBody; handle: number } {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + halfHeight + radius, z)
    );
    const collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(halfHeight, radius), body);
    this.colliderTags.set(collider.handle, { kind: 'enemy', enemyId });
    return { body, handle: collider.handle };
  }

  step(dt: number): void {
    const fixedStep = 1 / 60;
    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= fixedStep) {
      this.world.step();
      this.accumulator -= fixedStep;
    }
  }

  castRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxToi: number,
    ignorePlayer = true
  ): RayHitResult | null {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxToi,
      true,
      undefined,
      undefined,
      ignorePlayer ? this.playerCollider : undefined
    );
    if (!hit) return null;
    const p = ray.pointAt(hit.timeOfImpact);
    return {
      toi: hit.timeOfImpact,
      point: { x: p.x, y: p.y, z: p.z },
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
      colliderHandle: hit.collider.handle,
      tag: this.colliderTags.get(hit.collider.handle),
    };
  }

  dispose(): void {
    this.colliderTags.clear();
    if (this.world) {
      this.world.free();
    }
  }
}
