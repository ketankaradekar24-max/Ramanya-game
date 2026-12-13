export const WORLD_SIZE = 240;
export const TERRAIN_SEGMENTS = 128;

export function riverCenterX(z: number): number {
  return -6 + Math.sin(z * 0.065) * 9.5 + Math.cos(z * 0.025) * 3.0;
}

export function riverHalfWidth(z: number): number {
  if (z < -48) {
    // Waterfall plunge pool widens slightly
    return 6.8;
  }
  return 4.3 + Math.sin(z * 0.09) * 0.7;
}

export function isOnStoneFord(x: number, z: number): boolean {
  // Natural stepping-stone / shallow ford crossing near z = -22
  return z > -25.5 && z < -18.5 && Math.abs(x - riverCenterX(z)) < 5.5;
}

export function pathMaskAt(x: number, z: number): number {
  // Winding dirt trail from spawn (0, 14) -> bow shrine (11, -10) -> archery (22, -24) and across ford (-16, -32) -> waterfall (3, -50)
  const d1 = Math.abs(x - (Math.sin(z * 0.08) * 3.5 + (z < 0 ? -z * 0.35 : 0)));
  const d2 = Math.hypot(x - 11, z + 10);
  const d3 = Math.hypot(x - 20, z + 23);
  const d4 = Math.hypot(x + 14, z + 30);
  const d5 = Math.hypot(x - 3, z + 49);

  const trail = Math.exp(-(d1 * d1) / 14);
  const clearings =
    Math.exp(-(d2 * d2) / 36) +
    Math.exp(-(d3 * d3) / 48) +
    Math.exp(-(d4 * d4) / 45) +
    Math.exp(-(d5 * d5) / 55);
  return Math.min(1, trail + clearings * 0.85);
}

export function terrainHeightAt(x: number, z: number): number {
  // Gentle multi-octave rolling forest hills
  let h =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 2.1 +
    Math.sin(x * 0.075 + 1.1) * Math.sin(z * 0.068 - 0.5) * 0.85 +
    Math.cos((x + z) * 0.019) * 1.4;

  // Flatten playable central clearings slightly for crisp footing
  const centerDist = Math.hypot(x, z + 18);
  const clearingFlatten = Math.exp(-(centerDist * centerDist) / 2600);
  h *= 1 - clearingFlatten * 0.48;

  // Northern waterfall cliff escarpment (z < -56)
  if (z < -53) {
    const cliffT = Math.min(1, (-53 - z) / 18);
    const smooth = cliffT * cliffT * (3 - 2 * cliffT);
    h += smooth * 15.5;
  }

  // Natural outer valley rim (> 82m from center) so world never ends in an empty void
  const radial = Math.hypot(x, z);
  if (radial > 78) {
    const rim = Math.min(1, (radial - 78) / 36);
    h += rim * rim * 16.0;
  }

  // Carve river channel (for z >= -55)
  if (z >= -56) {
    const rx = riverCenterX(z);
    const rw = riverHalfWidth(z);
    const distRiver = Math.abs(x - rx);
    if (distRiver < rw * 1.9) {
      const bank = Math.max(0, 1 - distRiver / (rw * 1.9));
      const smoothBank = bank * bank * (3 - 2 * bank);
      const fordRaise = isOnStoneFord(x, z) ? 0.95 : 0;
      h -= smoothBank * (2.35 - fordRaise);
    }
  }

  return h;
}

export function waterSurfaceHeightAt(z: number): number {
  // Slight gentle downstream slope
  return -0.65 - Math.max(-55, Math.min(80, z)) * 0.004;
}
