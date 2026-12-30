// Ashlock — Resonance magic. Four notes, each with note/colour/shape. Combining notes = Chord.
import * as THREE from 'three';

export interface NoteDef { id: number; key: string; color: number; dmg: number; speed: number; radius: number; cost: number; cooldown: number; }

// Glint (bright cyan dart), Kindle (orange fire burst), Gust (green shock ring), Ward (blue self-aegis+heal)
export const NOTES: NoteDef[] = [
  { id: 0, key: 'note_glint', color: 0x5fe0ff, dmg: 14, speed: 34, radius: 0.35, cost: 0, cooldown: 0.22 },
  { id: 1, key: 'note_kindle', color: 0xff7a2a, dmg: 22, speed: 22, radius: 0.5, cost: 18, cooldown: 0.5 },
  { id: 2, key: 'note_gust', color: 0x7fffb0, dmg: 10, speed: 40, radius: 0.6, cost: 14, cooldown: 0.55 },
  { id: 3, key: 'note_ward', color: 0x6ab0ff, dmg: 0, speed: 0, radius: 0, cost: 30, cooldown: 2.2 },
];

export interface Projectile {
  mesh: THREE.Mesh; light?: THREE.PointLight; vel: THREE.Vector3; note: number;
  life: number; dmg: number; radius: number; alive: boolean; pierce: number; knock: number;
}

// -------- Particle pool (single Points buffer, colored, per-particle physics) --------
export class Particles {
  pts: THREE.Points;
  private max: number;
  private pos: Float32Array; private col: Float32Array;
  private vel: Float32Array; private life: Float32Array; private maxLife: Float32Array; private size: Float32Array;
  private head = 0;
  private baseSize: Float32Array;
  constructor(scene: THREE.Scene, max = 1600) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -100;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float psize; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize = psize * (300.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.0,length(d)); gl_FragColor=vec4(vC,a); }`,
      vertexColors: true,
    });
    this.pts = new THREE.Points(g, mat);
    this.pts.frustumCulled = false;
    scene.add(this.pts);
  }
  spawn(x: number, y: number, z: number, color: THREE.Color, count: number, speed: number, up = 0.5, sz = 0.3, life = 0.6, grav = -4) {
    for (let k = 0; k < count; k++) {
      const i = this.head % this.max; this.head++;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, el = (Math.random() - 0.3) * Math.PI;
      const sp = speed * (0.4 + Math.random() * 0.8);
      this.vel[i * 3] = Math.cos(a) * Math.cos(el) * sp;
      this.vel[i * 3 + 1] = (Math.sin(el) * sp) + up * speed * Math.random();
      this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(el) * sp;
      this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
      this.life[i] = life * (0.6 + Math.random() * 0.6); this.maxLife[i] = this.life[i];
      this.baseSize[i] = sz * (0.6 + Math.random() * 0.8); this.size[i] = this.baseSize[i];
      (this as any)._grav = grav;
    }
    (this.pts.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }
  private grav = -4;
  update(dt: number) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.maxLife[i]);
      this.vel[i * 3 + 1] += this.grav * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.02) { this.pos[i * 3 + 1] = 0.02; this.vel[i * 3 + 1] *= -0.3; this.vel[i * 3] *= 0.6; this.vel[i * 3 + 2] *= 0.6; }
      this.size[i] = this.baseSize[i] * f;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
    }
    (this.pts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.pts.geometry.getAttribute('psize') as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class SpellSystem {
  scene: THREE.Scene;
  particles: Particles;
  projectiles: Projectile[] = [];
  private pool: Projectile[] = [];
  private tmp = new THREE.Vector3();
  constructor(scene: THREE.Scene, particles: Particles) { this.scene = scene; this.particles = particles; }

  cast(note: number, origin: THREE.Vector3, dir: THREE.Vector3, dmgMul = 1, allowLight = true) {
    const def = NOTES[note];
    const geo = note === 2
      ? new THREE.TorusGeometry(def.radius, 0.12, 6, 16)
      : note === 1
        ? new THREE.IcosahedronGeometry(def.radius, 0)
        : new THREE.SphereGeometry(def.radius, 10, 10);
    const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 1.6, roughness: 0.3 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    if (note === 2) mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);
    let light: THREE.PointLight | undefined;
    if (allowLight) { light = new THREE.PointLight(def.color, 1.5, 6, 2); mesh.add(light); }
    const p: Projectile = {
      mesh, light, vel: dir.clone().multiplyScalar(def.speed), note,
      life: note === 1 ? 1.4 : note === 2 ? 0.6 : 1.1, dmg: def.dmg * dmgMul, radius: def.radius + 0.3,
      alive: true, pierce: note === 2 ? 99 : note === 1 ? 2 : 0, knock: note === 2 ? 8 : note === 1 ? 2 : 1.5,
    };
    this.projectiles.push(p);
    // muzzle sparkle
    this.particles.spawn(origin.x, origin.y, origin.z, new THREE.Color(def.color), 6, 4, 0.4, 0.22, 0.35);
    return p;
  }

  impactBurst(pos: THREE.Vector3, color: number, big = false) {
    const c = new THREE.Color(color);
    this.particles.spawn(pos.x, pos.y, pos.z, c, big ? 40 : 16, big ? 10 : 6, 0.6, big ? 0.5 : 0.3, big ? 0.9 : 0.5);
  }

  update(dt: number, enemies: { pos: THREE.Vector3; hp: number; radius: number; alive: boolean; onHit: (dmg: number, note: number, knockDir: THREE.Vector3, knock: number) => void }[]) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6; p.mesh.rotation.y += dt * 5;
      if (p.note === 2) p.mesh.scale.addScalar(dt * 3); // gust ring expands
      // trail
      if (Math.random() < 0.8) this.particles.spawn(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, new THREE.Color(NOTES[p.note].color), 2, 2, 0.2, 0.18, 0.3);
      // collide
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = p.mesh.position.distanceTo(e.pos);
        if (d < p.radius + e.radius) {
          const kd = this.tmp.copy(e.pos).sub(p.mesh.position).setY(0).normalize();
          e.onHit(p.dmg, p.note, kd, p.knock);
          this.impactBurst(p.mesh.position.clone().setY(0.9), NOTES[p.note].color, p.note === 1);
          if (p.pierce <= 0) { p.alive = false; break; }
          p.pierce--;
        }
      }
      if (p.life <= 0) p.alive = false;
      if (!p.alive) { this.scene.remove(p.mesh); (p.mesh.geometry as THREE.BufferGeometry).dispose(); }
    }
    this.projectiles = this.projectiles.filter(p => p.alive);
  }
}
