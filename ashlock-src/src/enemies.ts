// Ashlock — enemy entities & AI. Rimewisp (swarm), Husk (tank), Carol-Wraith (ranged), Choirmaster (boss).
import * as THREE from 'three';
import { buildEnemy, EnemyKind, Rig } from './characters';

export interface HitFx { chord: () => void; impact: (n: number) => void; die: () => void; }

export class Enemy {
  kind: EnemyKind;
  rig: Rig;
  pos: THREE.Vector3;
  vel = new THREE.Vector3();
  hp: number; maxHp: number;
  radius: number;
  speed: number;
  touchDmg: number;
  alive = true;
  flash = 0;
  knockTimer = 0;
  noteTags: number[] = []; // for chord combo
  noteTagTimer = 0;
  rangedTimer = 0;
  t = Math.random() * 10;
  dead = false;
  deathTimer = 0;
  burn = 0;
  burnTick = 0;
  isBoss = false;
  attackTimer = 0;

  constructor(kind: EnemyKind, pos: THREE.Vector3) {
    this.kind = kind;
    this.rig = buildEnemy(kind);
    this.pos = pos.clone();
    this.rig.root.position.copy(pos);
    if (kind === 'rimewisp') { this.hp = 24; this.radius = 0.5; this.speed = 3.6; this.touchDmg = 7; }
    else if (kind === 'husk') { this.hp = 90; this.radius = 0.9; this.speed = 1.4; this.touchDmg = 16; }
    else if (kind === 'wraith') { this.hp = 42; this.radius = 0.6; this.speed = 2.0; this.touchDmg = 8; }
    else { this.hp = 760; this.radius = 1.3; this.speed = 1.8; this.touchDmg = 22; this.isBoss = true; }
    this.maxHp = this.hp;
  }

  onHit(dmg: number, note: number, knockDir: THREE.Vector3, knock: number, fx: HitFx, onChord: (pos: THREE.Vector3, pair: number[]) => void) {
    if (!this.alive) return;
    this.hp -= dmg;
    this.flash = 0.18;
    fx.impact(note);
    // knockback (bosses resist)
    const k = this.isBoss ? knock * 0.1 : this.kind === 'husk' ? knock * 0.3 : knock;
    this.vel.addScaledVector(knockDir, k);
    this.knockTimer = 0.2;
    if (note === 1) this.burn = 2.2; // Kindle ignites
    // note tagging → chord
    this.noteTagTimer = 1.2;
    if (!this.noteTags.includes(note)) this.noteTags.push(note);
    if (this.noteTags.length >= 2) {
      // CHORD! bonus burst — the specific pair determines the effect (handled by caller)
      const pair = [this.noteTags[0], this.noteTags[1]];
      this.noteTags = [];
      this.hp -= 30;
      this.flash = 0.3;
      fx.chord();
      onChord(this.pos.clone().setY(1.0), pair);
      this.vel.addScaledVector(knockDir, 4);
    }
    if (this.hp <= 0 && this.alive) { this.alive = false; this.dead = true; this.deathTimer = 0.5; fx.die(); }
  }

  update(dt: number, target: THREE.Vector3, resolve: (x: number, z: number, r: number) => [number, number],
         spawnBurn: (p: THREE.Vector3) => void) {
    this.t += dt;
    if (this.dead) {
      this.deathTimer -= dt;
      this.rig.root.scale.multiplyScalar(1 - dt * 3);
      this.rig.root.position.y -= dt * 1.5;
      this.rig.root.rotation.y += dt * 4;
      return;
    }
    if (this.noteTagTimer > 0) { this.noteTagTimer -= dt; if (this.noteTagTimer <= 0) this.noteTags = []; }
    if (this.flash > 0) this.flash -= dt;
    // burn damage over time
    if (this.burn > 0) {
      this.burn -= dt; this.burnTick -= dt;
      if (this.burnTick <= 0) { this.burnTick = 0.25; this.hp -= 2; spawnBurn(this.pos); if (this.hp <= 0 && this.alive) { this.alive = false; this.dead = true; this.deathTimer = 0.5; } }
    }

    const toT = new THREE.Vector3().subVectors(target, this.pos); toT.y = 0;
    const dist = toT.length(); toT.normalize();

    if (this.knockTimer > 0) {
      this.knockTimer -= dt;
      this.vel.multiplyScalar(0.86);
    } else {
      // movement AI by kind
      if (this.kind === 'wraith') {
        // keep distance, strafe, fire handled in game loop via rangedReady
        const desired = 10;
        if (dist > desired + 1.5) this.vel.copy(toT).multiplyScalar(this.speed);
        else if (dist < desired - 1.5) this.vel.copy(toT).multiplyScalar(-this.speed);
        else { this.vel.set(-toT.z, 0, toT.x).multiplyScalar(this.speed * 0.8); }
      } else if (this.isBoss) {
        if (dist > 6) this.vel.copy(toT).multiplyScalar(this.speed);
        else this.vel.set(-toT.z, 0, toT.x).multiplyScalar(this.speed * 0.6);
      } else {
        this.vel.copy(toT).multiplyScalar(this.speed);
        // slight separation wobble so swarms don't stack perfectly
        this.vel.x += Math.sin(this.t * 3 + this.pos.z) * 0.3;
        this.vel.z += Math.cos(this.t * 3 + this.pos.x) * 0.3;
      }
    }

    let nx = this.pos.x + this.vel.x * dt;
    let nz = this.pos.z + this.vel.z * dt;
    [nx, nz] = resolve(nx, nz, this.radius);
    this.pos.x = nx; this.pos.z = nz;
    this.rig.root.position.set(this.pos.x, 0, this.pos.z);
    // face movement/target
    const faceAng = Math.atan2(toT.x, toT.z);
    this.rig.root.rotation.y = faceAng;
    this.rig.update(dt, this.vel.length(), this.t);

    // flash tint
    const fl = Math.max(0, this.flash / 0.18);
    this.rig.root.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m && m.emissive) {
        if (!(m as any)._baseEm) (m as any)._baseEm = m.emissiveIntensity;
        m.emissiveIntensity = (m as any)._baseEm + fl * 3;
      }
    });
    return dist;
  }

  dispose(scene: THREE.Scene) { scene.remove(this.rig.root); }
}
