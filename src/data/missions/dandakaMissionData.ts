import type { MissionObjective } from '../../game/core/types';

export const MISSION_DANDAKA_ID = 'mission_01_dandaka';
export const MISSION_DANDAKA_TITLE = 'The Forest of Dandaka';
export const MISSION_DANDAKA_SUBTITLE = 'Phase 1.5 · Aranya Exploration & Combat';
export const MISSION_DANDAKA_DISCLAIMER =
  'Gameplay chapter set in the Dandaka wilderness. Designed as an interactive training & combat chapter inspired by the Aranya Kanda rather than a verbatim sarga adaptation.';

export const DANDAKA_WAYPOINTS = {
  explorePoint: { x: 0, z: 6 },
  bowShrine: { x: 11, z: -10 },
  archeryRange: { x: 22, z: -24 },
  enemyCamp: { x: -16, z: -32 },
  sanctuaryGate: { x: 3, z: -50 },
};

export function createInitialDandakaObjectives(): MissionObjective[] {
  return [
    {
      id: 'explore_forest',
      title: 'Explore the Dandaka clearing',
      description: 'Survey the ancient woodland trail with your equipped Kodanda Bow and Royal Khanda.',
      completed: false,
      active: true,
      progress: 0,
      target: 14,
      waypoint: { x: 4, y: 0, z: 2 },
    },
    {
      id: 'learn_movement',
      title: 'Master stride and leap',
      description: 'Sprint along the forest path and jump over roots before entering deeper woods.',
      completed: false,
      active: false,
      progress: 0,
      target: 2, // sprint + jump
      waypoint: { x: 8, y: 0, z: -4 },
    },
    {
      id: 'find_bow',
      title: 'Awaken the Stone Shrine Arms',
      description: 'Approach the ancient Stone Shrine to unlock the Shakti Spear and Agneyastra fire-arrow.',
      completed: false,
      active: false,
      waypoint: { x: DANDAKA_WAYPOINTS.bowShrine.x, y: 0, z: DANDAKA_WAYPOINTS.bowShrine.z },
    },
    {
      id: 'practice_aiming',
      title: 'Strike the forest targets',
      description: 'Loose arrows or hurl the Shakti Spear to strike at least 2 woven training targets.',
      completed: false,
      active: false,
      progress: 0,
      target: 2,
      waypoint: { x: DANDAKA_WAYPOINTS.archeryRange.x, y: 0, z: DANDAKA_WAYPOINTS.archeryRange.z },
    },
    {
      id: 'defeat_enemy',
      title: 'Defeat the Dandaka marauder',
      description: 'Vanquish the Rakshasa sentinel guarding the ravine using archery, Agneyastra, or Khanda.',
      completed: false,
      active: false,
      progress: 0,
      target: 1,
      waypoint: { x: DANDAKA_WAYPOINTS.enemyCamp.x, y: 0, z: DANDAKA_WAYPOINTS.enemyCamp.z },
    },
    {
      id: 'reach_destination',
      title: 'Reach the Waterfall Sanctuary',
      description: 'Ascend to the sacred ashram stone beside the Dandaka waterfall.',
      completed: false,
      active: false,
      waypoint: { x: DANDAKA_WAYPOINTS.sanctuaryGate.x, y: 0, z: DANDAKA_WAYPOINTS.sanctuaryGate.z },
    },
  ];
}
