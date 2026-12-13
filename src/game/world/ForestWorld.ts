import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DANDAKA_WAYPOINTS } from '../../data/missions/dandakaMissionData';
import type { GraphicsConfig } from '../core/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { ProceduralTextures } from './ProceduralTextures';
import {
  TERRAIN_SEGMENTS,
  WORLD_SIZE,
  isOnStoneFord,
  pathMaskAt,
  riverCenterX,
  riverHalfWidth,
  terrainHeightAt,
  waterSurfaceHeightAt,
} from './TerrainMath';

export interface ArcheryTargetEntity {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  hitCount: number;
  wobbleTimer: number;
}

export interface ArrowPickupNode {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  respawnTimer: number;
}

export type RegionBiomeId = 'dandakaranya' | 'panchavati' | 'chitrakuta';

interface BiomePalette {
  fogColor: number;
  skyTop: number;
  skyMid: number;
  skyBottom: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  grassTint: number;
  leafTintA: number;
  leafTintB: number;
  waterColor: number;
}

const BIOME_PALETTES: Record<RegionBiomeId, BiomePalette> = {
  dandakaranya: {
    fogColor: 0xb9cbb6,
    skyTop: 0x4579a0,
    skyMid: 0x99bfc6,
    skyBottom: 0xc8d4bb,
    sunColor: 0xffeacc,
    sunIntensity: 2.35,
    hemiSky: 0xaad2e8,
    hemiGround: 0x3b4426,
    grassTint: 0x4b6332,
    leafTintA: 0x355f2a,
    leafTintB: 0x577c37,
    waterColor: 0x266b72,
  },
  panchavati: {
    fogColor: 0xcbc2a8,
    skyTop: 0x4f789c,
    skyMid: 0xb8c6be,
    skyBottom: 0xdccda9,
    sunColor: 0xffd7a3,
    sunIntensity: 2.45,
    hemiSky: 0xc2d8e4,
    hemiGround: 0x4b4628,
    grassTint: 0x5d6a33,
    leafTintA: 0x45692b,
    leafTintB: 0x6c8036,
    waterColor: 0x2b7570,
  },
  chitrakuta: {
    fogColor: 0xb6c7cf,
    skyTop: 0x3a6a98,
    skyMid: 0x8fb5cc,
    skyBottom: 0xc4d3d6,
    sunColor: 0xfff3de,
    sunIntensity: 2.25,
    hemiSky: 0xbad9ed,
    hemiGround: 0x3e4832,
    grassTint: 0x47663a,
    leafTintA: 0x2e5830,
    leafTintB: 0x4a7540,
    waterColor: 0x24647a,
  },
};

function createSculptedBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.15, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.8 + 0.7) * Math.cos(z * 2.5 - 0.4) * 0.22 +
      Math.sin(y * 3.6 + x * 1.9) * 0.12;
    const flattenBottom = y < -0.25 ? 0.65 : 1.0;
    const ridge = 1 + n;
    pos.setXYZ(i, x * ridge * 1.12, y * ridge * 0.76 * flattenBottom, z * ridge);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an articulated multi-branch tree trunk + flared buttress roots (no single cylinder!)
 */
function createBranchedTreeTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Flared root buttresses (4 angled root spurs at base)
  for (let r = 0; r < 4; r++) {
    const angle = (r / 4) * Math.PI * 2 + 0.35;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * 0.15, 1.15, Math.sin(angle) * 0.15),
      new THREE.Vector3(Math.cos(angle) * 0.48, 0.35, Math.sin(angle) * 0.48),
      new THREE.Vector3(Math.cos(angle) * 0.92, -0.18, Math.sin(angle) * 0.92),
    ]);
    parts.push(new THREE.TubeGeometry(rootCurve, 6, 0.17, 6, false));
  }

  // Organic tapering main trunk with subtle natural curve
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.2, 0),
    new THREE.Vector3(0.08, 1.8, -0.05),
    new THREE.Vector3(-0.06, 3.8, 0.08),
    new THREE.Vector3(0.04, 5.8, -0.04),
  ]);
  parts.push(new THREE.TubeGeometry(trunkCurve, 10, 0.34, 8, false));

  // 4 Primary gnarled limbs spreading outward to hold leaf cards
  const limbTargets = [
    [1.8, 6.9, 1.2],
    [-1.7, 7.2, 0.9],
    [0.8, 7.5, -1.8],
    [-1.1, 6.6, -1.5],
  ];
  for (let i = 0; i < limbTargets.length; i++) {
    const [tx, ty, tz] = limbTargets[i];
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.2 + (i % 2) * 0.65, 0),
      new THREE.Vector3(tx * 0.55, (4.4 + ty) * 0.52, tz * 0.55),
      new THREE.Vector3(tx, ty, tz),
    ]);
    parts.push(new THREE.TubeGeometry(branchCurve, 6, 0.12, 6, false));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

/**
 * Builds an organic cluster of crossed botanical leaf-card planes (not spheres!)
 */
function createLeafClusterCanopyGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const centers = [
    [1.6, 6.9, 1.1, 2.9],
    [-1.6, 7.1, 0.8, 2.8],
    [0.7, 7.4, -1.6, 2.7],
    [-1.0, 6.7, -1.3, 2.6],
    [0.0, 8.1, 0.0, 3.2],
    [0.9, 6.1, 0.2, 2.3],
    [-0.7, 6.0, -0.2, 2.3],
  ];

  centers.forEach(([cx, cy, cz, size], idx) => {
    for (let k = 0; k < 2; k++) {
      const plane = new THREE.PlaneGeometry(size, size * 0.9);
      plane.rotateY((idx * 0.9 + k * Math.PI * 0.48));
      plane.rotateX((k === 0 ? 0.35 : -0.32) + (idx % 3) * 0.1);
      plane.translate(cx, cy, cz);
      cards.push(plane);
    }
  });

  const merged = mergeGeometries(cards, false);
  cards.forEach((c) => c.dispose());
  return merged;
}

/**
 * Crossed tufted forest grass & fern blade cluster
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const plane = new THREE.PlaneGeometry(0.65, 0.68, 1, 2);
    // Curve the upper tip slightly outward
    const pos = plane.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      if (py > 0.2) pos.setZ(v, 0.12);
    }
    plane.translate(0, 0.32, 0);
    plane.rotateY((i / 4) * Math.PI);
    plane.computeVertexNormals();
    blades.push(plane);
  }
  const merged = mergeGeometries(blades, false);
  blades.forEach((b) => b.dispose());
  return merged;
}

export class ForestWorld {
  private scene: THREE.Scene;
  private physics: PhysicsWorld;
  private textures: ProceduralTextures;

  private root = new THREE.Group();
  private foliageGroup = new THREE.Group();
  private landmarksGroup = new THREE.Group();

  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private waterMesh!: THREE.Mesh;
  private waterfallMesh!: THREE.Mesh;
  private mistPoints: THREE.Points | null = null;
  private mistPositions: Float32Array | null = null;
  private pollenPoints: THREE.Points | null = null;
  private pollenPositions: Float32Array | null = null;
  private flockBirds: THREE.Group[] = [];

  public bowShrineGroup = new THREE.Group();
  public floatingBowMesh = new THREE.Group();
  public sanctuaryBeacon = new THREE.Group();
  public weaponRackGroup = new THREE.Group();
  public targets: ArcheryTargetEntity[] = [];
  public arrowPickups: ArrowPickupNode[] = [];
  public currentBiome: RegionBiomeId = 'dandakaranya';

  private windTime = { value: 0 };
  private waterTime = { value: 0 };

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;
    this.textures = new ProceduralTextures();
    this.scene.add(this.root);
  }

  private clearRoot(): void {
    this.mistPoints = null;
    this.mistPositions = null;
    this.pollenPoints = null;
    this.pollenPositions = null;
    this.flockBirds = [];
    this.targets = [];
    this.arrowPickups = [];

    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.foliageGroup = new THREE.Group();
    this.landmarksGroup = new THREE.Group();
    this.bowShrineGroup = new THREE.Group();
    this.floatingBowMesh = new THREE.Group();
    this.sanctuaryBeacon = new THREE.Group();
    this.weaponRackGroup = new THREE.Group();
    this.root.add(this.foliageGroup, this.landmarksGroup);
  }

  build(
    graphics: GraphicsConfig,
    maxAnisotropy: number,
    biome: RegionBiomeId = this.currentBiome
  ): void {
    this.currentBiome = biome;
    this.clearRoot();
    const palette = BIOME_PALETTES[biome];

    this.setupSkyAndLighting(graphics, palette);
    this.buildTerrain(graphics, maxAnisotropy, palette);
    this.buildRiverAndWaterfall(graphics, palette);
    this.buildStoneFord(graphics, maxAnisotropy);
    this.buildInstancedForest(graphics, maxAnisotropy, palette);
    this.buildVolumetricLightShafts(graphics);
    this.buildWildlifeAndAtmosphere(graphics);
    this.buildBowShrine(maxAnisotropy);
    this.buildArcheryTargets(maxAnisotropy);
    this.buildSanctuaryGate(maxAnisotropy);
    this.buildArrowPickups();
  }

  private setupSkyAndLighting(graphics: GraphicsConfig, palette: BiomePalette): void {
    const fogColor = new THREE.Color(palette.fogColor);
    this.scene.background = fogColor;
    this.scene.fog = graphics.fogEnabled ? new THREE.FogExp2(palette.fogColor, 0.0078) : null;

    // Atmospheric Rayleigh-inspired gradient sky dome
    const skyGeo = new THREE.SphereGeometry(220, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(palette.skyTop) },
        midColor: { value: new THREE.Color(palette.skyMid) },
        bottomColor: { value: new THREE.Color(palette.skyBottom) },
        sunDir: { value: new THREE.Vector3(0.55, 0.65, 0.42).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.04, 0.26, h));
          col = mix(col, topColor, smoothstep(0.26, 0.85, h));
          float sunGlow = pow(max(0.0, dot(dir, sunDir)), 24.0);
          float sunHalo = pow(max(0.0, dot(dir, sunDir)), 4.0);
          col += vec3(1.0, 0.88, 0.62) * (sunGlow * 0.45 + sunHalo * 0.12);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.root.add(new THREE.Mesh(skyGeo, skyMat));

    this.hemiLight = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.78);
    this.hemiLight.position.set(0, 65, 0);
    this.root.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(palette.sunColor, palette.sunIntensity);
    this.dirLight.position.set(40, 56, 30);
    this.dirLight.castShadow = graphics.shadowsEnabled;
    this.dirLight.shadow.mapSize.set(graphics.shadowMapSize, graphics.shadowMapSize);
    const d = 52;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 155;
    this.dirLight.shadow.bias = -0.00045;
    this.dirLight.shadow.normalBias = 0.025;
    this.root.add(this.dirLight);
    this.root.add(this.dirLight.target);

    this.fillLight = new THREE.DirectionalLight(0x88b4cc, 0.44);
    this.fillLight.position.set(-34, 18, -28);
    this.root.add(this.fillLight);
  }

  private buildTerrain(
    graphics: GraphicsConfig,
    maxAnisotropy: number,
    palette: BiomePalette
  ): void {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colGrass = new THREE.Color(palette.grassTint);
    const colMoss = new THREE.Color(0x364d24);
    const colPath = new THREE.Color(0x876e4f);
    const colSand = new THREE.Color(0x84785e);
    const colRock = new THREE.Color(0x5b5954);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeightAt(x, z);
      pos.setY(i, y);

      const path = pathMaskAt(x, z);
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      const riverDist = Math.abs(x - rx);

      tmp.copy(colGrass);
      if (y > 4.0) {
        tmp.lerp(colRock, Math.min(1, (y - 4.0) / 5.2));
      } else if (riverDist < rw * 1.4 && z > -55) {
        tmp.lerp(colSand, 0.74);
      } else {
        const mossBlend = 0.5 + 0.5 * Math.sin(x * 0.14 + z * 0.11);
        tmp.lerp(colMoss, mossBlend * 0.48);
        tmp.lerp(colPath, path * 0.74);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const { map: groundTex, normalMap: groundNormal } = this.textures.createGroundTextures(
      graphics.textureSize,
      maxAnisotropy
    );
    const mat = new THREE.MeshStandardMaterial({
      map: groundTex,
      normalMap: groundNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    });

    const terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.receiveShadow = true;
    this.root.add(terrainMesh);

    this.physics.createHeightfieldTerrain(
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS,
      WORLD_SIZE,
      WORLD_SIZE,
      terrainHeightAt
    );
  }

  private buildRiverAndWaterfall(graphics: GraphicsConfig, palette: BiomePalette): void {
    const segZ = 96;
    const segX = 14;
    const riverGeo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ;
      const z = -55 + v * 145;
      const cx = riverCenterX(z);
      const hw = riverHalfWidth(z) * 1.15;
      const y = waterSurfaceHeightAt(z);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const x = cx + (u - 0.5) * 2 * hw;
        positions.push(x, y, z);
        uvs.push(u, v * 16);
      }
    }

    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    riverGeo.setIndex(indices);
    riverGeo.computeVertexNormals();

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: palette.waterColor,
      roughness: 0.09,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      reflectivity: 0.9,
      transparent: true,
      opacity: 0.82,
    });

    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.y += sin(position.x * 2.1 + uTime * 2.6) * 0.032 + cos(position.z * 1.6 - uTime * 3.4) * 0.032;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float flow1 = sin(vMapUv.x * 26.0 + vMapUv.y * 12.0 - uTime * 3.6);
           float flow2 = cos(vMapUv.x * 18.0 - vMapUv.y * 9.0 - uTime * 2.7);
           float caustic = smoothstep(0.35, 0.95, 0.5 + 0.25 * (flow1 + flow2));
           float bankFoam = smoothstep(0.38, 0.5, abs(vMapUv.x - 0.5));
           diffuseColor.rgb += vec3(0.09, 0.16, 0.16) * caustic + vec3(0.28, 0.34, 0.34) * bankFoam;`
        );
    };

    this.waterMesh = new THREE.Mesh(riverGeo, waterMat);
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);

    // Northern Cliff Waterfall
    const wfX = riverCenterX(-55);
    const wfGeo = new THREE.PlaneGeometry(7.6, 17.0, 12, 20);
    const wfMat = new THREE.MeshStandardMaterial({
      color: 0xb7e4e8,
      emissive: 0x1b464d,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    wfMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterTime;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float streak = sin(vUv.x * 28.0) * 0.5 + 0.5;
           float flow = sin(vUv.y * 20.0 + uTime * 9.5) * 0.5 + 0.5;
           float foam = smoothstep(0.22, 0.92, streak * 0.55 + flow * 0.65);
           diffuseColor.rgb = mix(vec3(0.18, 0.52, 0.6), vec3(0.92, 0.98, 1.0), foam);`
        );
    };
    this.waterfallMesh = new THREE.Mesh(wfGeo, wfMat);
    this.waterfallMesh.position.set(wfX, 6.2, -57.2);
    this.waterfallMesh.rotation.x = 0.16;
    this.root.add(this.waterfallMesh);

    const { map: stoneTex, normalMap: stoneNormal } = this.textures.createStoneTextures(
      graphics.textureSize,
      4
    );
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      normalMap: stoneNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.86,
      metalness: 0.05,
    });
    const cliffRockGeo = createSculptedBoulderGeometry();
    const leftCliff = new THREE.Mesh(cliffRockGeo, stoneMat);
    leftCliff.position.set(wfX - 6.4, 5.2, -57.5);
    leftCliff.scale.set(3.8, 7.6, 3.4);
    leftCliff.castShadow = true;
    leftCliff.receiveShadow = true;

    const rightCliff = new THREE.Mesh(cliffRockGeo, stoneMat);
    rightCliff.position.set(wfX + 6.4, 5.4, -57.5);
    rightCliff.scale.set(3.8, 7.9, 3.4);
    rightCliff.castShadow = true;
    rightCliff.receiveShadow = true;
    this.root.add(leftCliff, rightCliff);

    if (graphics.particlesEnabled) {
      const count = 95;
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posArr[i * 3] = wfX + (Math.random() - 0.5) * 8.5;
        posArr[i * 3 + 1] = -0.3 + Math.random() * 4.8;
        posArr[i * 3 + 2] = -55.5 + (Math.random() - 0.5) * 4.8;
      }
      const mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const mistMat = new THREE.PointsMaterial({
        color: 0xeaf8f9,
        size: 1.25,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      this.mistPoints = new THREE.Points(mistGeo, mistMat);
      this.mistPositions = posArr;
      this.root.add(this.mistPoints);
    }
  }

  private buildStoneFord(graphics: GraphicsConfig, maxAnisotropy: number): void {
    const { map, normalMap } = this.textures.createStoneTextures(graphics.textureSize, maxAnisotropy);
    const stoneMat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      roughness: 0.85,
      metalness: 0.05,
    });
    const stepGeo = createSculptedBoulderGeometry();
    const zSteps = [-23.8, -22.1, -20.4];
    for (const z of zSteps) {
      const cx = riverCenterX(z);
      for (let dx = -3.8; dx <= 3.8; dx += 1.85) {
        const x = cx + dx + Math.sin(z + dx) * 0.25;
        const y = waterSurfaceHeightAt(z) - 0.1;
        const stone = new THREE.Mesh(stepGeo, stoneMat);
        stone.position.set(x, y, z);
        stone.rotation.y = dx * 0.7;
        stone.scale.set(0.95, 0.38, 0.8);
        stone.receiveShadow = true;
        stone.castShadow = true;
        this.root.add(stone);
      }
    }
  }

  private buildInstancedForest(
    graphics: GraphicsConfig,
    maxAnisotropy: number,
    palette: BiomePalette
  ): void {
    const density = graphics.vegetationDensity;
    const { map: barkTex, normalMap: barkNormal } = this.textures.createBarkTextures(
      graphics.textureSize,
      maxAnisotropy
    );
    const { map: stoneTex, normalMap: stoneNormal } = this.textures.createStoneTextures(
      graphics.textureSize,
      maxAnisotropy
    );
    const leafTex = this.textures.createLeafClusterTexture(graphics.textureSize, maxAnisotropy);

    const treePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number }> = [];
    const maxTrees = Math.floor(230 * (0.45 + density * 0.55));
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 700 && treePositions.length < maxTrees; i++) {
      const x = (rand() - 0.5) * 185;
      const z = (rand() - 0.5) * 185;
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      if (Math.abs(x - rx) < rw + 3.2 && z > -58) continue;
      if (pathMaskAt(x, z) > 0.36) continue;
      if (Math.hypot(x, z - 14) < 8) continue;
      if (Math.hypot(x - DANDAKA_WAYPOINTS.bowShrine.x, z - DANDAKA_WAYPOINTS.bowShrine.z) < 7.5) continue;
      if (Math.hypot(x - DANDAKA_WAYPOINTS.archeryRange.x, z - DANDAKA_WAYPOINTS.archeryRange.z) < 11) continue;
      if (Math.hypot(x - DANDAKA_WAYPOINTS.enemyCamp.x, z - DANDAKA_WAYPOINTS.enemyCamp.z) < 10) continue;
      if (Math.hypot(x - DANDAKA_WAYPOINTS.sanctuaryGate.x, z - DANDAKA_WAYPOINTS.sanctuaryGate.z) < 9) continue;

      const y = terrainHeightAt(x, z);
      const scale = 0.85 + rand() * 0.65;
      treePositions.push({ x, y, z, scale, rot: rand() * Math.PI * 2, tint: rand() });
    }

    // Articulated rooted & branched Sal/Banyan trunks + alpha-tested leaf-cluster canopy cards
    const trunkGeo = createBranchedTreeTrunkGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      normalMap: barkNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.92,
      metalness: 0.02,
    });

    const canopyGeo = createLeafClusterCanopyGeometry();
    const foliageMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.02,
    });
    foliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float sway = sin(uTime * 1.6 + position.x * 0.9 + position.y * 0.6) * 0.11 * smoothstep(4.5, 9.5, position.y);
           transformed.x += sway;
           transformed.z += sway * 0.4;`
        );
    };

    const count = treePositions.length;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, foliageMat, count);

    trunkInst.castShadow = graphics.shadowsEnabled;
    trunkInst.receiveShadow = true;
    canopyInst.castShadow = graphics.shadowsEnabled;
    canopyInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const c1 = new THREE.Color(palette.leafTintA);
    const c2 = new THREE.Color(palette.leafTintB);
    const cOut = new THREE.Color();

    treePositions.forEach((t, idx) => {
      dummy.position.set(t.x, t.y - 0.12, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      canopyInst.setMatrixAt(idx, dummy.matrix);

      cOut.copy(c1).lerp(c2, t.tint);
      canopyInst.setColorAt(idx, cOut);

      if (Math.hypot(t.x, t.z) < 76) {
        this.physics.addStaticCylinder(t.x, t.y, t.z, 3.0 * t.scale, 0.42 * t.scale, { kind: 'tree' });
      }
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();

    this.foliageGroup.add(trunkInst, canopyInst);

    // Sculpted Geological Boulders (multi-octave displaced icosahedrons with normal maps)
    const rockCount = Math.floor(95 * (0.5 + density * 0.5));
    const rockGeo = createSculptedBoulderGeometry();
    const rockMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      normalMap: stoneNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.87,
      metalness: 0.04,
    });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockInst.castShadow = graphics.shadowsEnabled;
    rockInst.receiveShadow = true;

    let rPlaced = 0;
    for (let i = 0; i < 280 && rPlaced < rockCount; i++) {
      const x = (rand() - 0.5) * 150;
      const z = (rand() - 0.5) * 150;
      if (isOnStoneFord(x, z)) continue;
      if (Math.hypot(x, z - 14) < 6) continue;
      const y = terrainHeightAt(x, z);
      const s = 0.65 + rand() * 1.15;
      dummy.position.set(x, y + 0.28 * s, z);
      dummy.rotation.set(rand() * 1.2, rand() * 3.14, rand() * 1.2);
      dummy.scale.set(s * 1.18, s * 0.72, s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rPlaced, dummy.matrix);

      if (Math.hypot(x, z) < 72 && s > 0.85) {
        this.physics.addStaticSphere(x, y + 0.3 * s, z, 0.9 * s, { kind: 'rock' });
      }
      rPlaced++;
    }
    rockInst.count = rPlaced;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    this.foliageGroup.add(rockInst);

    // Alpha-tested botanical undergrowth & grass tufts with wind sway
    const grassCount = Math.floor(950 * density);
    const grassGeo = createGrassTuftGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.x += sin(uTime * 2.4 + position.z * 3.0) * 0.08 * smoothstep(0.05, 0.65, position.y);`
        );
    };

    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    grassInst.receiveShadow = true;
    const fg1 = new THREE.Color(0x477030);
    const fg2 = new THREE.Color(0x708b3f);
    let gPlaced = 0;
    for (let i = 0; i < grassCount * 2 && gPlaced < grassCount; i++) {
      const x = (rand() - 0.5) * 140;
      const z = (rand() - 0.5) * 140;
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      if (Math.abs(x - rx) < rw + 0.6 && z > -55) continue;
      if (pathMaskAt(x, z) > 0.58) continue;
      const y = terrainHeightAt(x, z);
      const s = 0.65 + rand() * 0.95;
      dummy.position.set(x, y - 0.06, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s * 0.95, s);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gPlaced, dummy.matrix);
      grassInst.setColorAt(gPlaced, cOut.copy(fg1).lerp(fg2, rand()));
      gPlaced++;
    }
    grassInst.count = gPlaced;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    this.foliageGroup.add(grassInst);
  }

  private buildVolumetricLightShafts(graphics: GraphicsConfig): void {
    if (graphics.preset === 'low') return;
    const shaftGeo = new THREE.ConeGeometry(4.2, 24, 12, 1, true);
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe4aa,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const shaftSpots = [
      { x: 9, z: -8 },
      { x: -3, z: 2 },
      { x: 18, z: -20 },
      { x: -14, z: -30 },
      { x: 3, z: -48 },
    ];
    for (const s of shaftSpots) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(s.x, terrainHeightAt(s.x, s.z) + 10.5, s.z);
      shaft.rotation.z = -0.35;
      shaft.rotation.x = 0.24;
      this.root.add(shaft);
    }
  }

  private buildWildlifeAndAtmosphere(graphics: GraphicsConfig): void {
    // Forest pollen / golden sunlit dust motes
    if (graphics.particlesEnabled) {
      const count = 140;
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posArr[i * 3] = (Math.random() - 0.5) * 65;
        posArr[i * 3 + 1] = 0.8 + Math.random() * 5.5;
        posArr[i * 3 + 2] = -20 + (Math.random() - 0.5) * 75;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xffe7a8,
        size: 0.14,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      this.pollenPoints = new THREE.Points(pGeo, pMat);
      this.pollenPositions = posArr;
      this.root.add(this.pollenPoints);
    }

    // Soaring forest birds circling high above the Dandaka river valley
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x2f2b27, roughness: 0.75 });
    for (let i = 0; i < 6; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), wingMat);
      body.rotation.x = Math.PI / 2;
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.15), wingMat);
      wingL.position.set(-0.22, 0, 0);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.15), wingMat);
      wingR.position.set(0.22, 0, 0);
      bird.add(body, wingL, wingR);
      bird.userData = {
        angle: (i / 6) * Math.PI * 2,
        radius: 22 + (i % 3) * 8,
        height: 17 + (i % 3) * 3.2,
        speed: 0.22 + (i % 2) * 0.07,
      };
      this.flockBirds.push(bird);
      this.root.add(bird);
    }
  }

  private buildBowShrine(maxAnisotropy: number): void {
    const pos = DANDAKA_WAYPOINTS.bowShrine;
    const y = terrainHeightAt(pos.x, pos.z);
    this.bowShrineGroup.position.set(pos.x, y, pos.z);

    const { map: stoneTex, normalMap: stoneNormal } = this.textures.createStoneTextures(
      256,
      maxAnisotropy
    );
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      normalMap: stoneNormal,
      roughness: 0.78,
      metalness: 0.08,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a136,
      roughness: 0.26,
      metalness: 0.88,
    });

    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.36, 8), stoneMat);
    base1.position.y = 0.18;
    base1.receiveShadow = true;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.45, 8), stoneMat);
    base2.position.y = 0.58;
    base2.receiveShadow = true;
    base2.castShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.95, 8), stoneMat);
    pedestal.position.y = 1.25;
    pedestal.castShadow = true;
    this.bowShrineGroup.add(base1, base2, pedestal);

    // Ceremonial Astra / Weapon Cache Relic above altar
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.78, 0.14),
      new THREE.Vector3(0, -0.35, -0.14),
      new THREE.Vector3(0, 0, -0.22),
      new THREE.Vector3(0, 0.35, -0.14),
      new THREE.Vector3(0, 0.78, 0.14),
    ]);
    const relicBow = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 24, 0.032, 8, false), goldMat);
    const relicAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.02, 8, 28),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xd48712,
        emissiveIntensity: 1.0,
      })
    );
    this.floatingBowMesh.add(relicBow, relicAura);
    this.floatingBowMesh.position.set(0, 2.45, 0);
    this.bowShrineGroup.add(this.floatingBowMesh);

    const shrineGlow = new THREE.PointLight(0xf6be55, 2.0, 12, 2);
    shrineGlow.position.set(0, 2.4, 0);
    this.bowShrineGroup.add(shrineGlow);

    this.physics.addStaticCylinder(pos.x, y, pos.z, 0.9, 0.65, { kind: 'rock' });
    this.landmarksGroup.add(this.bowShrineGroup);
  }

  private buildArcheryTargets(maxAnisotropy: number): void {
    const base = DANDAKA_WAYPOINTS.archeryRange;
    const offsets = [
      { dx: -3.5, dz: -4 },
      { dx: 1.5, dz: -7 },
      { dx: 6.2, dz: -3.5 },
    ];
    const targetTex = this.textures.createTargetTexture(256, maxAnisotropy);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.88 });
    const faceMat = new THREE.MeshStandardMaterial({ map: targetTex, roughness: 0.78 });

    this.targets = offsets.map((off, idx) => {
      const tx = base.x + off.dx;
      const tz = base.z + off.dz;
      const ty = terrainHeightAt(tx, tz);
      const group = new THREE.Group();
      group.position.set(tx, ty, tz);
      group.lookAt(base.x - 6, ty + 1.2, base.z + 10);

      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), woodMat);
      legL.position.set(-0.45, 0.9, -0.15);
      legL.rotation.z = -0.18;
      legL.castShadow = true;
      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), woodMat);
      legR.position.set(0.45, 0.9, -0.15);
      legR.rotation.z = 0.18;
      legR.castShadow = true;
      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), woodMat);
      legB.position.set(0, 0.9, -0.55);
      legB.rotation.x = 0.25;

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 24), faceMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0, 1.45, 0);
      disc.castShadow = true;
      disc.receiveShadow = true;

      group.add(legL, legR, legB, disc);
      this.landmarksGroup.add(group);

      const id = `archery_target_${idx}`;
      this.physics.addStaticSphere(tx, ty + 1.45, tz, 0.82, { kind: 'target', targetId: id });

      return {
        id,
        mesh: group,
        position: new THREE.Vector3(tx, ty + 1.45, tz),
        hitCount: 0,
        wobbleTimer: 0,
      };
    });
  }

  private buildSanctuaryGate(maxAnisotropy: number): void {
    const pos = DANDAKA_WAYPOINTS.sanctuaryGate;
    const y = terrainHeightAt(pos.x, pos.z);
    this.sanctuaryBeacon.position.set(pos.x, y, pos.z);

    const { map: stoneTex, normalMap: stoneNormal } = this.textures.createStoneTextures(
      256,
      maxAnisotropy
    );
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      normalMap: stoneNormal,
      roughness: 0.82,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe2ab43,
      emissive: 0x72490d,
      emissiveIntensity: 0.5,
      roughness: 0.28,
      metalness: 0.85,
    });

    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 4.2, 12), stoneMat);
    pL.position.set(-2.3, 2.1, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 4.2, 12), stoneMat);
    pR.position.set(2.3, 2.1, 0);
    pR.castShadow = true;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.65, 0.95), stoneMat);
    lintel.position.set(0, 4.35, 0);
    lintel.castShadow = true;
    const kalash = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), goldMat);
    kalash.position.set(0, 5.15, 0);

    const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 32), goldMat);
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = 0.08;

    const beaconLight = new THREE.PointLight(0xffcb6b, 2.2, 16, 2);
    beaconLight.position.set(0, 2.8, 0);

    this.sanctuaryBeacon.add(pL, pR, lintel, kalash, beaconRing, beaconLight);
    this.landmarksGroup.add(this.sanctuaryBeacon);
  }

  private buildArrowPickups(): void {
    const spots = [
      { x: 14, z: -14 },
      { x: 18, z: -26 },
      { x: -10, z: -26 },
    ];
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x8d6338, roughness: 0.75 });
    const fletchMat = new THREE.MeshStandardMaterial({ color: 0xc93a2b, roughness: 0.65 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xe6b54a,
      emissive: 0x996b14,
      emissiveIntensity: 0.6,
      roughness: 0.35,
    });

    this.arrowPickups = spots.map((s, idx) => {
      const y = terrainHeightAt(s.x, s.z);
      const group = new THREE.Group();
      group.position.set(s.x, y, s.z);

      const quiverBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.65, 10), shaftMat);
      quiverBody.position.y = 0.45;
      quiverBody.rotation.z = 0.25;
      group.add(quiverBody);

      for (let a = 0; a < 4; a++) {
        const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.75, 5), fletchMat);
        arrow.position.set((a - 1.5) * 0.04, 0.65, 0);
        arrow.rotation.z = 0.25;
        group.add(arrow);
      }

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 20), glowMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      group.add(ring);

      this.landmarksGroup.add(group);
      return {
        id: `quiver_cache_${idx}`,
        mesh: group,
        position: new THREE.Vector3(s.x, y, s.z),
        collected: false,
        respawnTimer: 0,
      };
    });
  }

  onTargetHit(targetId: string): ArcheryTargetEntity | null {
    const t = this.targets.find((item) => item.id === targetId);
    if (!t) return null;
    t.hitCount += 1;
    t.wobbleTimer = 0.45;
    return t;
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3, shrineRelicClaimed: boolean): void {
    this.windTime.value = elapsed;
    this.waterTime.value = elapsed;

    this.dirLight.position.set(playerPos.x + 36, playerPos.y + 52, playerPos.z + 28);
    this.dirLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);

    this.floatingBowMesh.visible = !shrineRelicClaimed;
    if (!shrineRelicClaimed) {
      this.floatingBowMesh.position.y = 2.4 + Math.sin(elapsed * 2.2) * 0.14;
      this.floatingBowMesh.rotation.y = elapsed * 0.8;
    }

    for (const t of this.targets) {
      if (t.wobbleTimer > 0) {
        t.wobbleTimer = Math.max(0, t.wobbleTimer - dt);
        t.mesh.rotation.x = Math.sin(t.wobbleTimer * 28) * 0.12 * t.wobbleTimer;
      } else {
        t.mesh.rotation.x = 0;
      }
    }

    for (const p of this.arrowPickups) {
      if (p.collected) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.collected = false;
          p.mesh.visible = true;
        }
      } else {
        p.mesh.children[0].rotation.y = elapsed * 1.1;
      }
    }

    if (this.mistPoints && this.mistPositions) {
      const wfX = riverCenterX(-55);
      for (let i = 0; i < this.mistPositions.length; i += 3) {
        this.mistPositions[i + 1] += dt * 1.15;
        if (this.mistPositions[i + 1] > 4.8) {
          this.mistPositions[i] = wfX + (Math.random() - 0.5) * 8.5;
          this.mistPositions[i + 1] = -0.2;
          this.mistPositions[i + 2] = -55.5 + (Math.random() - 0.5) * 4.8;
        }
      }
      this.mistPoints.geometry.attributes.position.needsUpdate = true;
    }

    if (this.pollenPoints && this.pollenPositions) {
      for (let i = 0; i < this.pollenPositions.length; i += 3) {
        this.pollenPositions[i] += Math.sin(elapsed * 0.7 + i) * dt * 0.25;
        this.pollenPositions[i + 1] += Math.cos(elapsed * 0.9 + i) * dt * 0.14;
      }
      this.pollenPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Animate circling forest birds
    for (let i = 0; i < this.flockBirds.length; i++) {
      const b = this.flockBirds[i];
      const d = b.userData as { angle: number; radius: number; height: number; speed: number };
      d.angle += dt * d.speed;
      const x = Math.cos(d.angle) * d.radius;
      const z = -22 + Math.sin(d.angle) * d.radius;
      b.position.set(x, d.height + Math.sin(elapsed * 1.5 + i) * 0.6, z);
      b.rotation.y = -d.angle;
      const flap = Math.sin(elapsed * 9 + i * 1.3) * 0.45;
      b.children[1].rotation.z = flap;
      b.children[2].rotation.z = -flap;
    }
  }

  getRiverProximity(pos: THREE.Vector3): number {
    const rx = riverCenterX(pos.z);
    const distRiver = Math.abs(pos.x - rx);
    const distWaterfall = Math.hypot(pos.x - riverCenterX(-55), pos.z + 55);
    const riverFactor = Math.max(0, 1 - distRiver / 28);
    const wfFactor = Math.max(0, 1 - distWaterfall / 36);
    return Math.max(riverFactor * 0.7, wfFactor);
  }

  dispose(): void {
    this.clearRoot();
    this.textures.dispose();
    this.scene.remove(this.root);
  }
}
