import * as THREE from 'three';
import {
  DANDAKA_WAYPOINTS,
  MISSION_DANDAKA_SUBTITLE,
  MISSION_DANDAKA_TITLE,
  createInitialDandakaObjectives,
} from '../../data/missions/dandakaMissionData';
import type { MissionObjective } from '../core/types';

export class MissionManager {
  public title = MISSION_DANDAKA_TITLE;
  public subtitle = MISSION_DANDAKA_SUBTITLE;
  public objectives: MissionObjective[] = createInitialDandakaObjectives();
  public targetsHit = 0;
  public enemiesDefeated = 0;
  public elapsedSeconds = 0;
  public completed = false;

  private exploredDist = 0;
  private hasSprinted = false;
  private hasJumped = false;
  private waypointMesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.OctahedronGeometry(0.32, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf4c152,
      emissive: 0xc28114,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.6,
      transparent: true,
      opacity: 0.85,
    });
    this.waypointMesh = new THREE.Mesh(geo, mat);
    scene.add(this.waypointMesh);
  }

  get currentObjectiveIndex(): number {
    const idx = this.objectives.findIndex((o) => !o.completed);
    return idx === -1 ? this.objectives.length - 1 : idx;
  }

  get currentObjective(): MissionObjective {
    return this.objectives[this.currentObjectiveIndex];
  }

  restoreFromSave(completedIds: string[], targetsHit: number, enemiesDefeated: number, elapsedSeconds: number): void {
    this.objectives = createInitialDandakaObjectives();
    for (const obj of this.objectives) {
      if (completedIds.includes(obj.id)) {
        obj.completed = true;
        obj.active = false;
        if (obj.target !== undefined) obj.progress = obj.target;
      }
    }
    this.targetsHit = targetsHit;
    this.enemiesDefeated = enemiesDefeated;
    this.elapsedSeconds = elapsedSeconds;
    const next = this.objectives.find((o) => !o.completed);
    if (next) next.active = true;
    this.completed = this.objectives.every((o) => o.completed);
  }

  reset(): void {
    this.objectives = createInitialDandakaObjectives();
    this.targetsHit = 0;
    this.enemiesDefeated = 0;
    this.elapsedSeconds = 0;
    this.exploredDist = 0;
    this.hasSprinted = false;
    this.hasJumped = false;
    this.completed = false;
  }

  private completeObjective(id: string): boolean {
    const idx = this.objectives.findIndex((o) => o.id === id);
    if (idx === -1 || this.objectives[idx].completed) return false;
    this.objectives[idx].completed = true;
    this.objectives[idx].active = false;
    if (this.objectives[idx].target !== undefined) {
      this.objectives[idx].progress = this.objectives[idx].target;
    }
    const next = this.objectives.find((o) => !o.completed);
    if (next) {
      next.active = true;
    } else {
      this.completed = true;
    }
    return true;
  }

  recordTargetHit(): boolean {
    this.targetsHit += 1;
    const obj = this.objectives.find((o) => o.id === 'practice_aiming');
    if (obj && !obj.completed) {
      obj.progress = Math.min(obj.target ?? 2, (obj.progress ?? 0) + 1);
      if ((obj.progress ?? 0) >= (obj.target ?? 2)) {
        return this.completeObjective('practice_aiming');
      }
    }
    return false;
  }

  recordEnemyDefeated(): boolean {
    this.enemiesDefeated += 1;
    const obj = this.objectives.find((o) => o.id === 'defeat_enemy');
    if (obj && !obj.completed) {
      return this.completeObjective('defeat_enemy');
    }
    return false;
  }

  recordBowFound(): boolean {
    return this.completeObjective('find_bow');
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    movedDist: number,
    didSprint: boolean,
    didJump: boolean,
    bowFound: boolean
  ): { objectiveAdvanced: boolean; missionCompleted: boolean } {
    if (!this.completed) {
      this.elapsedSeconds += dt;
    }

    let objectiveAdvanced = false;

    const current = this.currentObjective;
    if (current.id === 'explore_forest') {
      this.exploredDist += movedDist;
      current.progress = Math.min(14, Math.floor(this.exploredDist));
      if (this.exploredDist >= 14) {
        objectiveAdvanced = this.completeObjective('explore_forest');
      }
    } else if (current.id === 'learn_movement') {
      if (didSprint) this.hasSprinted = true;
      if (didJump) this.hasJumped = true;
      current.progress = (this.hasSprinted ? 1 : 0) + (this.hasJumped ? 1 : 0);
      if (this.hasSprinted && this.hasJumped) {
        objectiveAdvanced = this.completeObjective('learn_movement');
      }
    } else if (current.id === 'find_bow' && bowFound) {
      objectiveAdvanced = this.completeObjective('find_bow');
    } else if (current.id === 'reach_destination') {
      const distGate = Math.hypot(
        playerPos.x - DANDAKA_WAYPOINTS.sanctuaryGate.x,
        playerPos.z - DANDAKA_WAYPOINTS.sanctuaryGate.z
      );
      if (distGate < 3.6) {
        objectiveAdvanced = this.completeObjective('reach_destination');
      }
    }

    // Update floating 3D waypoint indicator above current objective location
    const activeObj = this.objectives.find((o) => o.active);
    if (activeObj?.waypoint && !this.completed) {
      this.waypointMesh.visible = true;
      this.waypointMesh.position.set(
        activeObj.waypoint.x,
        playerPos.y + 2.7 + Math.sin(elapsed * 2.5) * 0.25,
        activeObj.waypoint.z
      );
      this.waypointMesh.rotation.y = elapsed * 1.8;
    } else {
      this.waypointMesh.visible = false;
    }

    return {
      objectiveAdvanced,
      missionCompleted: this.completed && objectiveAdvanced,
    };
  }

  dispose(): void {
    this.waypointMesh.geometry.dispose();
    (this.waypointMesh.material as THREE.Material).dispose();
  }
}
