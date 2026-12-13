import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface LoadedCharacterModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  isCustomGlb: boolean;
}

export class AssetLoader {
  private loader = new GLTFLoader();
  private cache = new Map<string, GLTF>();

  async loadOptionalGLB(url: string | null): Promise<LoadedCharacterModel | null> {
    if (!url) return null;
    try {
      if (this.cache.has(url)) {
        const cached = this.cache.get(url)!;
        return {
          scene: cached.scene.clone(true),
          animations: cached.animations,
          isCustomGlb: true,
        };
      }
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.loader.load(url, resolve, undefined, reject);
      });
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
      this.cache.set(url, gltf);
      return {
        scene: gltf.scene.clone(true),
        animations: gltf.animations,
        isCustomGlb: true,
      };
    } catch {
      return null;
    }
  }

  async loadFromFile(file: File): Promise<LoadedCharacterModel> {
    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });

    // Normalize scale to ~1.82m human height and bottom-center pivot
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.001) {
      const scale = 1.82 / size.y;
      gltf.scene.scale.multiplyScalar(scale);
    }
    const postBox = new THREE.Box3().setFromObject(gltf.scene);
    const center = new THREE.Vector3();
    postBox.getCenter(center);
    gltf.scene.position.set(-center.x, -postBox.min.y, -center.z);

    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    return {
      scene: gltf.scene,
      animations: gltf.animations,
      isCustomGlb: true,
    };
  }
}
