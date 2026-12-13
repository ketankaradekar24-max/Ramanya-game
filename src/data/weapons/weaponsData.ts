import type { WeaponDefinition, WeaponId } from '../../game/core/types';

export interface BowWeaponSpec {
  id: string;
  name: string;
  baseDamage: number;
  maxDrawDamage: number;
  minDrawTime: number;
  fullDrawTime: number;
  minLaunchSpeed: number;
  maxLaunchSpeed: number;
  gravity: number;
  maxArrows: number;
  startingArrows: number;
  headshotMultiplier: number;
}

export const KODANDA_BOW: BowWeaponSpec = {
  id: 'kodanda_forest_bow',
  name: 'Kodanda Bow',
  baseDamage: 28,
  maxDrawDamage: 58,
  minDrawTime: 0.14,
  fullDrawTime: 0.85,
  minLaunchSpeed: 30,
  maxLaunchSpeed: 64,
  gravity: 11.5,
  maxArrows: 28,
  startingArrows: 22,
  headshotMultiplier: 1.5,
};

export const KHANDA_SPEC = {
  damage: 34,
  range: 3.35,
  arcDot: 0.32,
  cooldownSec: 0.46,
  blockReduction: 0.78,
};

export const SHAKTI_SPEAR_SPEC = {
  meleeDamage: 42,
  throwDamage: 64,
  launchSpeed: 42,
  gravity: 9.5,
  cooldownSec: 1.15,
};

export const AGNEYASTRA_SPEC = {
  damageMultiplier: 2.15,
  aoeRadius: 3.4,
  cooldownSec: 3.2,
};

export const WEAPONS_CATALOG: WeaponDefinition[] = [
  {
    id: 'kodanda_bow',
    slot: 1,
    name: 'Kodanda Bow',
    sanskritName: 'कोदण्ड धनुष',
    category: 'ranged',
    damage: 58,
    description:
      'Rama’s royal longbow with leather quiver. Hold Left-Click / Shoot to draw, Right-Click to zoom-aim.',
    unlockedByDefault: true,
    isDivineAstra: false,
    cooldownSec: 0.15,
  },
  {
    id: 'khanda_sword',
    slot: 2,
    name: 'Khanda & Shield',
    sanskritName: 'खड्ग एवं ढाल',
    category: 'melee',
    damage: 34,
    description:
      'Ayodhya double-edged royal sword & bronze shield. Left-Click to slash, hold Right-Click to guard.',
    unlockedByDefault: true,
    isDivineAstra: false,
    cooldownSec: 0.46,
  },
  {
    id: 'shakti_spear',
    slot: 3,
    name: 'Shakti Spear',
    sanskritName: 'शक्ति भाला',
    category: 'melee',
    damage: 64,
    description:
      'Ceremonial gilded lance unlocked at the Dandaka Stone Shrine. Pierces armored Rakshasas at range.',
    unlockedByDefault: false,
    isDivineAstra: false,
    cooldownSec: 1.15,
  },
  {
    id: 'agneyastra_bow',
    slot: 4,
    name: 'Agneyastra',
    sanskritName: 'आग्नेयास्त्र',
    category: 'divine',
    damage: 118,
    description:
      'Sacred fire-arrow invocation unlocked at the Stone Shrine. Releases a blazing solar burst on impact.',
    unlockedByDefault: false,
    isDivineAstra: true,
    cooldownSec: 3.2,
  },
];

export function getWeaponDef(id: WeaponId): WeaponDefinition {
  return WEAPONS_CATALOG.find((w) => w.id === id) ?? WEAPONS_CATALOG[0];
}
