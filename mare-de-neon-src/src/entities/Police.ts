import * as THREE from "three";
import { Vehicle } from "./Vehicle";
import { CollisionWorld } from "../world/Collision";
import { City } from "../world/City";

type UnitState = "chase" | "search" | "block";

interface Unit {
  v: Vehicle;
  state: UnitState;
  lastSeen: THREE.Vector3;
  searchT: number;
}

export class Police {
  private units: Unit[] = [];
  private heli?: THREE.Group;
  heliActive = false;
  group = new THREE.Group();
  heat = 0; // 0..6
  private seen = false;
  private hiddenT = 0;
  busted = false;
  onBusted?: () => void;

  constructor(private scene: THREE.Scene, private col: CollisionWorld, private city: City, private envMap: THREE.Texture | null) {
    scene.add(this.group);
  }

  get stars() { return Math.min(6, Math.ceil(this.heat - 0.001)); }

  reportCrime(amount: number) {
    this.heat = Math.max(0, Math.min(6, this.heat + amount));
    this.hiddenT = 0; this.seen = true;
  }

  clearWanted() {
    this.heat = 0;
    this.despawnAll();
  }

  private despawnAll() {
    for (const u of this.units) this.group.remove(u.v.group);
    this.units = [];
    if (this.heli) { this.group.remove(this.heli); this.heli = undefined; this.heliActive = false; }
  }

  private spawnUnit(target: THREE.Vector3) {
    // spawn on a road node far enough from the player (off-screen-ish)
    const nodes = this.city.roadNodes;
    let best = nodes[0], bestD = -1;
    for (let k = 0; k < 8; k++) {
      const n = nodes[(Math.random() * nodes.length) | 0];
      const d = Math.hypot(n.x - target.x, n.y - target.z);
      if (d > 55 && d < 140 && d > bestD) { best = n; bestD = d; }
    }
    const v = new Vehicle("patrol", this.col, this.envMap);
    v.place(best.x, best.y, Math.atan2(target.x - best.x, target.z - best.y));
    this.group.add(v.group);
    this.units.push({ v, state: "chase", lastSeen: target.clone(), searchT: 0 });
  }

  private spawnBlock(target: THREE.Vector3, ahead: THREE.Vector3) {
    const v = new Vehicle("patrol", this.col, this.envMap);
    const pos = target.clone().addScaledVector(ahead, 60);
    v.place(pos.x, pos.z, Math.atan2(-ahead.x, -ahead.z));
    v.speed = 0;
    this.group.add(v.group);
    this.units.push({ v, state: "block", lastSeen: target.clone(), searchT: 0 });
  }

  private makeHeli(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1, 3, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x12305e, metalness: 0.5, roughness: 0.4 }));
    body.rotation.z = Math.PI / 2; g.add(body);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 3), body.material);
    tail.position.z = -2.5; g.add(tail);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.1, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x222 }));
    rotor.position.y = 1.2; g.add(rotor);
    (g as any)._rotor = rotor;
    const spot = new THREE.SpotLight(0xffffff, 3, 120, Math.PI / 9, 0.5);
    spot.position.set(0, 0, 0);
    g.add(spot); g.add(spot.target);
    (g as any)._spot = spot;
    return g;
  }

  private desiredUnitCount(): number {
    const s = this.stars;
    return [0, 1, 2, 3, 4, 6, 8][s] ?? 0;
  }

  update(dt: number, target: THREE.Vector3, playerInVehicle: boolean, playerVisible: boolean) {
    if (this.heat <= 0) { if (this.units.length) this.despawnAll(); return; }

    // line of sight: any unit close + path not blocked
    let anySee = false;
    let nearest = Infinity;
    for (const u of this.units) {
      const d = u.v.pos.distanceTo(target);
      nearest = Math.min(nearest, d);
      if (d < 70 && !this.segmentBlocked(u.v.pos, target)) anySee = true;
    }
    if (this.heliActive && this.heli) {
      if (this.heli.position.distanceTo(target) < 90) anySee = true;
    }
    this.seen = anySee;

    // cooldown when hidden
    if (!this.seen || nearest > 90) {
      this.hiddenT += dt;
      // the longer hidden, the faster it drains; high stars drain slower
      const rate = (0.12 + Math.max(0, this.hiddenT - 2) * 0.05) / (0.6 + this.stars * 0.25);
      this.heat = Math.max(0, this.heat - rate * dt * 2);
    } else {
      this.hiddenT = 0;
    }

    // manage unit population
    const want = this.desiredUnitCount();
    if (this.units.length < want && Math.random() < dt * 1.5) this.spawnUnit(target);
    // roadblocks at 3+
    if (this.stars >= 3 && this.units.filter((u) => u.state === "block").length < (this.stars >= 5 ? 2 : 1) && Math.random() < dt * 0.4) {
      const ahead = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
      this.spawnBlock(target, ahead);
    }
    // helicopter at 4+
    if (this.stars >= 4 && !this.heliActive) {
      this.heli = this.makeHeli();
      this.heli.position.set(target.x, 38, target.z);
      this.group.add(this.heli); this.heliActive = true;
    } else if (this.stars < 4 && this.heliActive && this.heli) {
      this.group.remove(this.heli); this.heli = undefined; this.heliActive = false;
    }

    // drive units
    for (const u of this.units) {
      const v = u.v;
      const d = v.pos.distanceTo(target);
      if (this.seen && d < 80) { u.state = u.state === "block" ? "block" : "chase"; u.lastSeen.copy(target); u.searchT = 0; }
      else if (u.state === "chase") { u.state = "search"; u.searchT = 6; }

      let goal = u.state === "search" ? u.lastSeen : target;
      if (u.state === "block") { v.update(dt, 0, 0, true, false, true); continue; }

      const dx = goal.x - v.pos.x, dz = goal.z - v.pos.z;
      const desired = Math.atan2(dx, dz);
      let diff = ((desired - v.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const steer = THREE.MathUtils.clamp(diff * 1.6, -1, 1);
      const dist = Math.hypot(dx, dz);
      const throttle = dist > 6 ? 1 : 0.2;
      v.update(dt, throttle, steer, false, false, true);

      if (u.state === "search") {
        u.searchT -= dt;
        if (u.searchT <= 0 && dist < 8) {
          // give up this unit's search
          u.searchT = 0;
        }
      }

      // bust check (on foot, cornered)
      if (!playerInVehicle && d < 4.2) {
        this.triggerBust();
        return;
      }
    }

    // helicopter follows above, spotlight down
    if (this.heli) {
      const h = this.heli;
      h.position.x += (target.x - h.position.x) * dt * 1.2;
      h.position.z += (target.z + 6 - h.position.z) * dt * 1.2;
      h.position.y += (40 - h.position.y) * dt;
      (h as any)._rotor.rotation.y += dt * 40;
      const spot = (h as any)._spot as THREE.SpotLight;
      spot.target.position.set(target.x, 0, target.z);
    }
  }

  private triggerBust() {
    if (this.busted) return;
    this.busted = true;
    this.onBusted?.();
  }
  resetBust() { this.busted = false; }

  private segmentBlocked(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (this.col.pointBlocked(x, z, 0.5)) return true;
    }
    return false;
  }

  /** nearest unit distance for siren audio. */
  nearestDistance(target: THREE.Vector3): number {
    let m = Infinity;
    for (const u of this.units) m = Math.min(m, u.v.pos.distanceTo(target));
    return m;
  }

  vehiclePositions(): THREE.Vector3[] { return this.units.map((u) => u.v.pos); }
}
