import * as THREE from "three";
import { CollisionWorld } from "../world/Collision";

export type VehShape = "compact" | "sedan" | "sports" | "pickup" | "moto" | "boat";

export interface VehicleConfig {
  name: string;
  shape: VehShape;
  color: number;
  maxSpeed: number; // m/s
  accel: number;
  brake: number;
  grip: number; // lateral
  turn: number; // steering rate
  mass: number; // affects feel
  isBoat?: boolean;
}

export const FLEET: Record<string, VehicleConfig> = {
  zip: { name: "Beija-Flor Zip", shape: "compact", color: 0x39e7d8, maxSpeed: 24, accel: 11, brake: 16, grip: 7, turn: 2.2, mass: 0.8 },
  corrente: { name: "Aurora Corrente", shape: "sedan", color: 0xb9c3cc, maxSpeed: 30, accel: 10, brake: 14, grip: 6, turn: 1.8, mass: 1.0 },
  taipa: { name: "Taipa GT", shape: "sports", color: 0xff3ea5, maxSpeed: 46, accel: 18, brake: 18, grip: 9, turn: 2.0, mass: 0.9 },
  bronco: { name: "Serra Bronco", shape: "pickup", color: 0xffb648, maxSpeed: 28, accel: 9, brake: 12, grip: 5, turn: 1.6, mass: 1.4 },
  vento: { name: "Vento 350", shape: "moto", color: 0x8a6bff, maxSpeed: 40, accel: 16, brake: 14, grip: 8, turn: 3.0, mass: 0.5 },
  corsario: { name: "Corsário 21", shape: "boat", color: 0xffffff, maxSpeed: 34, accel: 8, brake: 8, grip: 4, turn: 1.3, mass: 1.2, isBoat: true },
  patrol: { name: "Patrulha Aurora", shape: "sedan", color: 0x12305e, maxSpeed: 33, accel: 12, brake: 15, grip: 6.5, turn: 1.9, mass: 1.0 },
};

export class Vehicle {
  group = new THREE.Group();
  pos = new THREE.Vector3();
  heading = 0;
  speed = 0;
  cfg: VehicleConfig;
  key: string;
  radius = 2.6;
  private wheels: THREE.Object3D[] = [];
  headlights: THREE.SpotLight[] = [];
  private headEmis: THREE.Mesh[] = [];
  private tailEmis: THREE.Mesh[] = [];
  private bodyMat!: THREE.MeshPhysicalMaterial;
  damage = 0;
  isPolice = false;
  skidding = false;

  constructor(cfgKey: string, private col: CollisionWorld, private envMap: THREE.Texture | null) {
    this.cfg = { ...FLEET[cfgKey] }; // clone so upgrades don't mutate the shared config
    this.key = cfgKey;
    this.isPolice = cfgKey === "patrol";
    this.radius = this.cfg.shape === "moto" ? 1.4 : this.cfg.isBoat ? 3.2 : 2.6;
    this.build();
  }

  private paint(color: number) {
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color, metalness: 0.5, roughness: 0.32,
      clearcoat: 0.9, clearcoatRoughness: 0.18,
      envMap: this.envMap, envMapIntensity: 1.0,
    });
    return this.bodyMat;
  }

  private addWheel(x: number, z: number, r = 0.42, w = 0.3) {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, w, 14),
      new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.9 })
    );
    tire.rotation.z = Math.PI / 2;
    const pivot = new THREE.Object3D();
    pivot.position.set(x, r, z);
    pivot.add(tire);
    tire.castShadow = true;
    this.group.add(pivot);
    this.wheels.push(pivot);
  }

  private headlight(x: number, z: number) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xfff3d0, emissiveIntensity: 0 }));
    m.position.set(x, 0.55, z); this.group.add(m); this.headEmis.push(m);
    const sp = new THREE.SpotLight(0xfff0d0, 0, 55, Math.PI / 6, 0.4, 1.2);
    sp.position.set(x, 0.6, z);
    sp.target.position.set(x * 0.3, -0.2, z + 12);
    this.group.add(sp); this.group.add(sp.target);
    this.headlights.push(sp);
  }
  private taillight(x: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x3a0008, emissive: 0xff2030, emissiveIntensity: 0.4 }));
    m.position.set(x, 0.6, z); this.group.add(m); this.tailEmis.push(m);
  }

  private build() {
    const s = this.cfg.shape;
    const body = this.paint(this.cfg.color);
    if (s === "boat") {
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 7, 6, 10), body);
      hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.55); hull.position.y = 0.6; hull.castShadow = true;
      this.group.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 4.5), new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.5 }));
      deck.position.set(0, 0.9, -0.5); this.group.add(deck);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 1.8), new THREE.MeshPhysicalMaterial({ color: 0x224455, metalness: 0.3, roughness: 0.2, clearcoat: 0.6, envMap: this.envMap }));
      cabin.position.set(0, 1.6, -1.6); cabin.castShadow = true; this.group.add(cabin);
      return;
    }
    if (s === "moto") {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2.2), body);
      frame.position.y = 0.7; frame.castShadow = true; this.group.add(frame);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 1), new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.7 }));
      seat.position.set(0, 1, -0.3); this.group.add(seat);
      this.addWheel(0, 1.0, 0.5, 0.22);
      this.addWheel(0, -1.0, 0.5, 0.22);
      this.headlight(0, 1.2);
      this.taillight(0, -1.2);
      return;
    }
    // car-like
    const dims: Record<string, [number, number, number, number]> = {
      compact: [1.8, 0.9, 3.6, 0.5],
      sedan: [1.9, 0.95, 4.4, 0.55],
      sports: [1.95, 0.7, 4.3, 0.45],
      pickup: [2.0, 1.1, 4.8, 0.7],
    };
    const [w, h, l, ride] = dims[s];
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), body);
    base.position.y = ride + h / 2; base.castShadow = true; base.receiveShadow = true;
    this.group.add(base);
    // cabin / greenhouse
    const cabH = s === "sports" ? 0.5 : 0.7;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, cabH, l * (s === "pickup" ? 0.35 : 0.5)),
      new THREE.MeshPhysicalMaterial({ color: 0x0c1824, metalness: 0.2, roughness: 0.1, clearcoat: 0.8, transmission: 0, envMap: this.envMap }));
    cab.position.set(0, ride + h + cabH / 2 - 0.05, s === "pickup" ? 0.6 : 0.1);
    cab.castShadow = true; this.group.add(cab);
    if (s === "pickup") {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.3, l * 0.4), body);
      bed.position.set(0, ride + h, -1.1); this.group.add(bed);
    }
    // roof light bar for police
    if (this.isPolice) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.3), new THREE.MeshStandardMaterial({ color: 0x111 }));
      bar.position.set(0, ride + h + cabH, 0.1); this.group.add(bar);
      const red = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff0022, emissiveIntensity: 2 }));
      red.position.set(-0.24, ride + h + cabH, 0.1); this.group.add(red);
      const blue = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: 0x000033, emissive: 0x2244ff, emissiveIntensity: 2 }));
      blue.position.set(0.24, ride + h + cabH, 0.1); this.group.add(blue);
      (this.group as any)._bar = { red, blue };
    }
    const wz = l * 0.32, wx = w * 0.52;
    this.addWheel(-wx, wz, ride, 0.3);
    this.addWheel(wx, wz, ride, 0.3);
    this.addWheel(-wx, -wz, ride, 0.3);
    this.addWheel(wx, -wz, ride, 0.3);
    this.headlight(-w * 0.35, l / 2 - 0.1);
    this.headlight(w * 0.35, l / 2 - 0.1);
    this.taillight(-w * 0.35, -l / 2 + 0.1);
    this.taillight(w * 0.35, -l / 2 + 0.1);
  }

  place(x: number, z: number, heading = 0) {
    this.pos.set(x, 0, z); this.heading = heading; this.speed = 0;
    this.group.position.copy(this.pos);
    this.group.rotation.y = heading;
  }

  setHeadlights(on: boolean) {
    for (const sp of this.headlights) sp.intensity = on ? 2.4 : 0;
    for (const m of this.headEmis) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.5 : 0;
  }

  /** seat world position for the player when exiting. */
  exitPoint(): THREE.Vector3 {
    const side = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
    return this.pos.clone().addScaledVector(side, 2.6).setY(0);
  }

  forward(out: THREE.Vector3) { return out.set(Math.sin(this.heading), 0, Math.cos(this.heading)); }

  private sirenT = 0;
  update(dt: number, throttle: number, steer: number, brake: boolean, onWater: boolean, sirenOn = false) {
    const c = this.cfg;
    const boatOnLand = c.isBoat && !onWater;
    const carOnWater = !c.isBoat && onWater;
    const speedScale = boatOnLand ? 0.15 : carOnWater ? 0.4 : 1;

    // longitudinal
    if (throttle > 0) this.speed += c.accel * throttle * dt * speedScale;
    else if (throttle < 0) this.speed += c.accel * throttle * dt * 0.7; // reverse
    if (brake) this.speed -= Math.sign(this.speed) * c.brake * dt;
    // drag + rolling
    this.speed *= 1 - Math.min(0.9, dt * (0.6 + (brake ? 0 : 0.0)));
    this.speed -= Math.sign(this.speed) * dt * 1.2;
    const max = c.maxSpeed * speedScale;
    this.speed = THREE.MathUtils.clamp(this.speed, -max * 0.4, max);
    if (Math.abs(this.speed) < 0.05) this.speed = 0;

    // steering scales with speed; handbrake (brake while moving) lets it slide
    const sp01 = Math.min(1, Math.abs(this.speed) / 6);
    const steerAmt = steer * c.turn * sp01 * dt * (this.speed < 0 ? -1 : 1);
    this.heading += steerAmt;
    this.skidding = brake && Math.abs(this.speed) > 8;

    const fwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.pos.addScaledVector(fwd, this.speed * dt);

    if (c.isBoat) {
      this.pos.y = 0.0 + Math.sin(performance.now() * 0.002) * 0.08;
    } else {
      this.pos.y = 0;
    }

    // collisions: shove out, lose speed, kickback
    const n = new THREE.Vector3();
    if (this.col.resolveCircle(this.pos, this.radius, n)) {
      const impact = Math.abs(this.speed);
      this.speed *= 0.3;
      this.damage = Math.min(100, this.damage + impact * 0.4);
    }

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    // lean for moto / body roll
    const roll = -steer * sp01 * (c.shape === "moto" ? 0.5 : 0.08);
    this.group.rotation.z = roll;

    // wheel spin + steer visual
    const spin = this.speed * dt / 0.42;
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].children[0].rotation.x += spin;
      if (i < 2 && !c.isBoat) this.wheels[i].rotation.y = steer * 0.4; // front wheels
    }

    // police siren lights flash
    if (this.isPolice && (this.group as any)._bar) {
      this.sirenT += dt;
      const bar = (this.group as any)._bar;
      const on = sirenOn;
      const f = Math.sin(this.sirenT * 12) > 0;
      (bar.red.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? (f ? 3 : 0.1) : 0.1;
      (bar.blue.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? (f ? 0.1 : 3) : 0.1;
    }
  }

  get kmh() { return Math.abs(this.speed) * 3.6; }
}
