import * as THREE from "three";

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return { c, ctx: c.getContext("2d")! };
}

/** value-noise height field -> grayscale canvas */
function noiseHeight(size: number, scale: number, octaves: number): Float32Array {
  const h = new Float32Array(size * size);
  const rnd = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const lerp = (a: number, b: number, t: number) => a + (b - a) * (t * t * (3 - 2 * t));
  const val = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = rnd(xi, yi), b = rnd(xi + 1, yi), c = rnd(xi, yi + 1), d = rnd(xi + 1, yi + 1);
    return lerp(lerp(a, b, xf), lerp(c, d, xf), yf);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let amp = 1, freq = scale, sum = 0, norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += val((x / size) * freq, (y / size) * freq) * amp;
        norm += amp; amp *= 0.5; freq *= 2;
      }
      h[y * size + x] = sum / norm;
    }
  return h;
}

/** Derive a tangent-space normal map from a height field. */
function heightToNormal(h: Float32Array, size: number, strength: number): THREE.Texture {
  const { c, ctx } = canvas(size);
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len) * 0.5 * 255 + 127;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function tint(h: Float32Array, size: number, base: [number, number, number], contrast: number): THREE.Texture {
  const { c, ctx } = canvas(size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = (h[i] - 0.5) * contrast + 1;
    img.data[i * 4] = Math.min(255, base[0] * v);
    img.data[i * 4 + 1] = Math.min(255, base[1] * v);
    img.data[i * 4 + 2] = Math.min(255, base[2] * v);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface SurfaceTex { map: THREE.Texture; normalMap: THREE.Texture; }

let cache: Record<string, SurfaceTex> = {};

export function asphalt(): SurfaceTex {
  if (cache.asphalt) return cache.asphalt;
  const h = noiseHeight(256, 24, 4);
  cache.asphalt = { map: tint(h, 256, [46, 48, 54], 0.5), normalMap: heightToNormal(h, 256, 2.2) };
  return cache.asphalt;
}
export function concrete(): SurfaceTex {
  if (cache.concrete) return cache.concrete;
  const h = noiseHeight(256, 10, 4);
  cache.concrete = { map: tint(h, 256, [150, 150, 148], 0.45), normalMap: heightToNormal(h, 256, 1.6) };
  return cache.concrete;
}
export function sand(): SurfaceTex {
  if (cache.sand) return cache.sand;
  const h = noiseHeight(256, 40, 3);
  cache.sand = { map: tint(h, 256, [224, 206, 164], 0.3), normalMap: heightToNormal(h, 256, 1.1) };
  return cache.sand;
}

/** Radial glow sprite (for lights/particles/neon halos). */
let glowTex: THREE.Texture | null = null;
export function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const { c, ctx } = canvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Soft round alpha for particles (rain streak / splash / smoke). */
let smokeTex: THREE.Texture | null = null;
export function smoke(): THREE.Texture {
  if (smokeTex) return smokeTex;
  const { c, ctx } = canvas(64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  smokeTex = new THREE.CanvasTexture(c);
  return smokeTex;
}

export function disposeTextures() { cache = {}; glowTex = null; smokeTex = null; }
