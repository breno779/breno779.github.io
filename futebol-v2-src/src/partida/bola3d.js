import * as THREE from 'three';
import { FISICA } from '../config/fisica.js';
// Bola clássica: pinta de escuro a região dos 12 vértices do icosaedro, com costuras.
export function criaMalhaBola(cena) {
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(W, H), f = (1 + Math.sqrt(5)) / 2, v = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) v.push([0, a, b], [a, b, 0], [b, 0, a]); const n = Math.hypot(1, f);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = (y + .5) / H * Math.PI, p = x / W * Math.PI * 2, d = [-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)];
    const o = v.map(q => (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / n).sort((a, b) => b - a), i = (y * W + x) * 4;
    const k = o[0] > .935 ? 22 : o[0] > .925 ? 150 : o[0] - o[1] < .012 ? 175 : 242; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0); const mapa = new THREE.CanvasTexture(cv); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.SphereGeometry(FISICA.bola.raio, 28, 20), new THREE.MeshStandardMaterial({ map: mapa, roughness: .38 })); m.castShadow = true; cena.add(m);
  const q = new THREE.Quaternion(), e = new THREE.Vector3();
  return { malha: m, atualiza(b, k, dt) { m.position.set(b.ant.x + (b.pos.x - b.ant.x) * k, b.ant.y + (b.pos.y - b.ant.y) * k, b.ant.z + (b.pos.z - b.ant.z) * k);
    const w = b.corpo.angvel(); e.set(w.x, w.y, w.z); const a = e.length(); if (a > .01) m.quaternion.premultiply(q.setFromAxisAngle(e.normalize(), Math.min(a * dt, 1.2))); } };
}
