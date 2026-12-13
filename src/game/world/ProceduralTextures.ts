import * as THREE from 'three';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fbm2D(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    const xi = Math.floor(x * freq);
    const yi = Math.floor(y * freq);
    const xf = x * freq - xi;
    const yf = y * freq - yi;
    const u = xf * xf * (3 - 2 * xf);
    const w = yf * yf * (3 - 2 * yf);
    const a = hash2D(xi, yi);
    const b = hash2D(xi + 1, yi);
    const c = hash2D(xi, yi + 1);
    const d = hash2D(xi + 1, yi + 1);
    v += amp * ((a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

export class ProceduralTextures {
  private created: THREE.Texture[] = [];

  private register<T extends THREE.Texture>(tex: T): T {
    this.created.push(tex);
    return tex;
  }

  /**
   * Generates a tangent-space normal map from a procedural height buffer
   */
  private buildNormalMapFromHeight(
    heightBuf: Float32Array,
    size: number,
    strength: number,
    repeatX: number,
    repeatY: number,
    maxAnisotropy: number
  ): THREE.DataTexture {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = (heightBuf[y * size + xp] - heightBuf[y * size + xm]) * strength;
        const dy = (heightBuf[yp * size + x] - heightBuf[ym * size + x]) * strength;
        const len = Math.hypot(dx, dy, 1);
        const idx = (y * size + x) * 4;
        data[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.floor(((1 / len) * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return this.register(tex);
  }

  createBarkTextures(
    size = 512,
    maxAnisotropy = 4
  ): { map: THREE.CanvasTexture; normalMap: THREE.DataTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const heightBuf = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * 14;
        const v = (y / size) * 4;
        const ridge = Math.sin(u * Math.PI * 2 + fbm2D(u * 1.4, v * 2.2) * 3.6) * 0.5 + 0.5;
        const grain = fbm2D(u * 4.5, v * 12.0);
        const moss = Math.max(0, fbm2D(u * 1.2 + 5, v * 1.6 + 2) - 0.58) * 2.2;
        const h = ridge * 0.65 + grain * 0.35;
        heightBuf[y * size + x] = h;

        let r = 46 + h * 48;
        let g = 34 + h * 36;
        let b = 24 + h * 24;
        if (moss > 0) {
          r = r * (1 - moss) + 64 * moss;
          g = g * (1 - moss) + 84 * moss;
          b = b * (1 - moss) + 42 * moss;
        }
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.max(0, Math.floor(r)));
        img.data[idx + 1] = Math.min(255, Math.max(0, Math.floor(g)));
        img.data[idx + 2] = Math.min(255, Math.max(0, Math.floor(b)));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 4);
    map.anisotropy = maxAnisotropy;
    this.register(map);

    const normalMap = this.buildNormalMapFromHeight(heightBuf, size, 2.8, 2, 4, maxAnisotropy);
    return { map, normalMap };
  }

  createGroundTextures(
    size = 512,
    maxAnisotropy = 4
  ): { map: THREE.CanvasTexture; normalMap: THREE.DataTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const heightBuf = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * 10;
        const v = (y / size) * 10;
        const soil = fbm2D(u, v);
        const pebble = fbm2D(u * 4.5 + 11, v * 4.5 + 7);
        const h = soil * 0.6 + pebble * 0.4;
        heightBuf[y * size + x] = h;

        const r = 74 + h * 58;
        const g = 86 + h * 54;
        const b = 52 + h * 34;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.floor(r));
        img.data[idx + 1] = Math.min(255, Math.floor(g));
        img.data[idx + 2] = Math.min(255, Math.floor(b));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Scatter realistic fallen dried leaves & twigs on the forest floor
    for (let i = 0; i < 480; i++) {
      const lx = hash2D(i, 3.3) * size;
      const ly = hash2D(i, 9.7) * size;
      const len = 3 + hash2D(i, 12.9) * 5;
      const rot = hash2D(i, 21.1) * Math.PI * 2;
      const leafPick = hash2D(i, 17.4);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle =
        leafPick < 0.4
          ? 'rgba(116, 82, 42, 0.55)'
          : leafPick < 0.75
            ? 'rgba(92, 102, 46, 0.48)'
            : 'rgba(138, 104, 54, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, len, len * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(28, 28);
    map.anisotropy = maxAnisotropy;
    this.register(map);

    const normalMap = this.buildNormalMapFromHeight(heightBuf, size, 1.9, 28, 28, maxAnisotropy);
    return { map, normalMap };
  }

  createStoneTextures(
    size = 512,
    maxAnisotropy = 4
  ): { map: THREE.CanvasTexture; normalMap: THREE.DataTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const heightBuf = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * 7;
        const v = (y / size) * 7;
        const strata = fbm2D(u * 0.9, v * 2.6);
        const crack = Math.abs(fbm2D(u * 2.4 + 4, v * 2.4 + 9) - 0.5) * 2;
        const h = strata * 0.7 + crack * 0.3;
        heightBuf[y * size + x] = h;

        const moss = Math.max(0, fbm2D(u * 1.4 + 9, v * 1.4 + 3) - 0.56) * 1.8;
        let r = 82 + h * 68;
        let g = 80 + h * 65;
        let b = 74 + h * 58;
        if (moss > 0) {
          r = r * (1 - moss) + 64 * moss;
          g = g * (1 - moss) + 92 * moss;
          b = b * (1 - moss) + 46 * moss;
        }
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.floor(r));
        img.data[idx + 1] = Math.min(255, Math.floor(g));
        img.data[idx + 2] = Math.min(255, Math.floor(b));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.anisotropy = maxAnisotropy;
    this.register(map);

    const normalMap = this.buildNormalMapFromHeight(heightBuf, size, 2.5, 2, 2, maxAnisotropy);
    return { map, normalMap };
  }

  /**
   * Alpha-tested botanical leaf cluster sprite sheet for natural tree canopies (never spheres!)
   */
  createLeafClusterTexture(size = 512, maxAnisotropy = 4): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Central woody twig stem
    ctx.strokeStyle = '#3b2b1d';
    ctx.lineWidth = size * 0.018;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.96);
    ctx.quadraticCurveTo(size * 0.48, size * 0.55, size * 0.52, size * 0.14);
    ctx.stroke();

    // Sub-twigs and individual elliptical tropical Indian Sal/Banyan leaves
    const drawLeaf = (cx: number, cy: number, len: number, wid: number, angle: number, hue: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, -len, 0, len);
      grad.addColorStop(0, `hsl(${hue}, 44%, 28%)`);
      grad.addColorStop(0.55, `hsl(${hue + 4}, 48%, 35%)`);
      grad.addColorStop(1, `hsl(${hue + 8}, 40%, 21%)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.8, 0, -len);
      ctx.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.3, 0, 0);
      ctx.fill();

      // Central midrib vein
      ctx.strokeStyle = 'rgba(185, 210, 120, 0.35)';
      ctx.lineWidth = Math.max(1, size * 0.004);
      ctx.beginPath();
      ctx.moveTo(0, -len * 0.06);
      ctx.lineTo(0, -len * 0.9);
      ctx.stroke();
      ctx.restore();
    };

    for (let i = 0; i < 44; i++) {
      const t = i / 44;
      const spread = 0.28 + Math.sin(t * Math.PI) * 0.25;
      const cx = size * (0.5 + (hash2D(i, 1.9) - 0.5) * spread * 1.45);
      const cy = size * (0.18 + t * 0.72 + (hash2D(i, 4.3) - 0.5) * 0.12);
      const angle = (hash2D(i, 7.1) - 0.5) * Math.PI * 1.5;
      const len = size * (0.14 + hash2D(i, 11.4) * 0.11);
      const wid = len * (0.42 + hash2D(i, 15.8) * 0.14);
      const hue = 84 + hash2D(i, 19.2) * 26;
      drawLeaf(cx, cy, len, wid, angle, hue);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return this.register(tex);
  }

  createTargetTexture(size = 256, maxAnisotropy = 4): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const c = size / 2;

    ctx.fillStyle = '#c49d62';
    ctx.fillRect(0, 0, size, size);

    // Woven straw concentric fibers
    for (let r = 0; r < size * 0.48; r += 3) {
      ctx.strokeStyle = r % 6 === 0 ? 'rgba(95, 68, 34, 0.25)' : 'rgba(235, 205, 145, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const rings = [
      { r: 0.42, color: '#8f6c3d' },
      { r: 0.34, color: '#efe6cf' },
      { r: 0.24, color: '#9c2d23' },
      { r: 0.15, color: '#efe6cf' },
      { r: 0.075, color: '#d49a2a' },
    ];

    for (const ring of rings) {
      ctx.fillStyle = ring.color;
      ctx.beginPath();
      ctx.arc(c, c, size * ring.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return this.register(tex);
  }

  createSilkTexture(size = 256, baseHex = '#d49a2a', stripeHex = '#9b2b23'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Fine silk warp/weft weave
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 240, 200, 0.09)' : 'rgba(60, 35, 10, 0.06)';
      ctx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = 'rgba(255, 232, 185, 0.04)';
      ctx.fillRect(x, 0, 1, size);
    }

    // Zari ornamental border
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, size * 0.84, size, size * 0.1);
    ctx.fillStyle = '#f2cc6e';
    ctx.fillRect(0, size * 0.815, size, size * 0.022);
    ctx.fillRect(0, size * 0.945, size, size * 0.015);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return this.register(tex);
  }

  createSkinTexture(size = 256, baseHex = '#6285ad'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic skin tone variation (never flat plastic!)
    for (let i = 0; i < 650; i++) {
      const x = hash2D(i, 2.7) * size;
      const y = hash2D(i, 8.1) * size;
      const r = 2 + hash2D(i, 13.5) * 9;
      ctx.fillStyle =
        hash2D(i, 4.9) > 0.5
          ? 'rgba(130, 165, 205, 0.07)'
          : 'rgba(54, 78, 110, 0.07)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.register(tex);
  }

  dispose(): void {
    this.created.forEach((t) => t.dispose());
    this.created = [];
  }
}
