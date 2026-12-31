import * as THREE from "three";
import { City } from "../world/City";
import { CollisionWorld } from "../world/Collision";

type PedState = "wander" | "flee";

interface Ped {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  dir: number;
  speed: number;
  state: PedState;
  t: number;
  legs: THREE.Object3D[];
  animT: number;
}

interface Car {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  heading: number;
  speed: number;
  node: number;
  targetNode: number;
}

const PED_COLORS = [0xff6a6a, 0x6ab0ff, 0xffd27a, 0x9affc0, 0xd79aff, 0xffffff, 0x2c313c];

export class Traffic {
  peds: Ped[] = [];
  cars: Car[] = [];
  group = new THREE.Group();

  constructor(private scene: THREE.Scene, private city: City, private col: CollisionWorld) {}

  spawn(pedCount: number, carCount: number) {
    for (let i = 0; i < pedCount; i++) this.peds.push(this.makePed());
    for (let i = 0; i < carCount; i++) {
      const c = this.makeCar();
      if (c) this.cars.push(c);
    }
    this.scene.add(this.group);
  }

  private makePed(): Ped {
    const g = new THREE.Group();
    const col = PED_COLORS[(Math.random() * PED_COLORS.length) | 0];
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
    body.position.y = 1.0; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xcf9d78, roughness: 0.7 }));
    head.position.y = 1.45; g.add(head);
    const legs: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const p = new THREE.Object3D(); p.position.set(side * 0.1, 0.75, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 4, 5),
        new THREE.MeshStandardMaterial({ color: 0x2c313c, roughness: 0.9 }));
      leg.position.y = -0.3; p.add(leg); g.add(p); legs.push(p);
    }
    // find a valid position near roads / beach
    let x = 0, z = 0, tries = 0;
    do {
      x = -200 + Math.random() * 420;
      z = -200 + Math.random() * 300;
      tries++;
    } while (this.col.pointBlocked(x, z, 1) && tries < 20);
    g.position.set(x, 0, z);
    this.group.add(g);
    return { mesh: g, pos: new THREE.Vector3(x, 0, z), dir: Math.random() * Math.PI * 2, speed: 1 + Math.random(), state: "wander", t: Math.random() * 3, legs, animT: 0 };
  }

  private makeCar(): Car | null {
    const nodes = this.city.roadNodes;
    if (nodes.length < 2) return null;
    const ni = (Math.random() * nodes.length) | 0;
    const g = new THREE.Group();
    const col = new THREE.Color().setHSL(Math.random(), 0.4, 0.5).getHex();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 4),
      new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.5, roughness: 0.35, clearcoat: 0.6 }));
    body.position.y = 0.75; body.castShadow = true; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2),
      new THREE.MeshStandardMaterial({ color: 0x0c1824, metalness: 0.2, roughness: 0.1 }));
    cab.position.set(0, 1.35, 0); g.add(cab);
    for (const [sx, sz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10),
        new THREE.MeshStandardMaterial({ color: 0x15171c }));
      w.rotation.z = Math.PI / 2; w.position.set(sx, 0.4, sz); g.add(w);
    }
    const n = nodes[ni];
    g.position.set(n.x, 0, n.y);
    this.group.add(g);
    const neighbors = this.neighborsOf(ni);
    const tn = neighbors.length ? neighbors[(Math.random() * neighbors.length) | 0] : ni;
    return { mesh: g, pos: new THREE.Vector3(n.x, 0, n.y), heading: 0, speed: 6 + Math.random() * 4, node: ni, targetNode: tn };
  }

  private neighborsOf(i: number): number[] {
    const out: number[] = [];
    for (const [a, b] of this.city.roadEdges) {
      if (a === i) out.push(b);
      if (b === i) out.push(a);
    }
    return out;
  }

  update(dt: number, playerPos: THREE.Vector3, threat: number) {
    // pedestrians
    for (const p of this.peds) {
      const toPlayer = p.pos.distanceTo(playerPos);
      if ((threat > 0 && toPlayer < 24) || toPlayer < 4) {
        p.state = "flee";
      } else if (p.state === "flee" && toPlayer > 36) {
        p.state = "wander";
      }
      p.t -= dt;
      if (p.state === "wander") {
        if (p.t <= 0) { p.dir += (Math.random() - 0.5) * 1.6; p.t = 1 + Math.random() * 3; }
        p.speed += (1.1 - p.speed) * dt;
      } else {
        const away = Math.atan2(p.pos.x - playerPos.x, p.pos.z - playerPos.z);
        p.dir += (((away - p.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * dt * 4;
        p.speed += (4.2 - p.speed) * dt * 2;
      }
      const nx = p.pos.x + Math.sin(p.dir) * p.speed * dt;
      const nz = p.pos.z + Math.cos(p.dir) * p.speed * dt;
      if (!this.col.pointBlocked(nx, nz, 0.6) && !this.city.isWater(nx, nz)) {
        p.pos.x = nx; p.pos.z = nz;
      } else {
        p.dir += 2.2;
      }
      // keep within city bounds
      if (Math.abs(p.pos.x) > 320) p.dir += Math.PI;
      if (p.pos.z < -220 || p.pos.z > 120) p.dir += Math.PI;

      p.mesh.position.set(p.pos.x, 0, p.pos.z);
      p.mesh.rotation.y = p.dir;
      p.animT += dt * (4 + p.speed * 3);
      const sw = Math.sin(p.animT) * 0.5 * Math.min(1, p.speed);
      p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw;
    }

    // traffic cars follow road graph
    for (const c of this.cars) {
      const nodes = this.city.roadNodes;
      const tgt = nodes[c.targetNode];
      const dx = tgt.x - c.pos.x, dz = tgt.y - c.pos.z;
      const dist = Math.hypot(dx, dz);
      const desired = Math.atan2(dx, dz);
      let diff = ((desired - c.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      c.heading += diff * Math.min(1, dt * 3);
      // slow near player car to avoid stacking
      const near = c.pos.distanceTo(playerPos);
      const targetSpeed = near < 8 ? 0 : 6 + (c.targetNode % 3);
      c.speed += (targetSpeed - c.speed) * dt * 2;
      c.pos.x += Math.sin(c.heading) * c.speed * dt;
      c.pos.z += Math.cos(c.heading) * c.speed * dt;
      if (dist < 6) {
        c.node = c.targetNode;
        const ns = this.neighborsOf(c.node).filter((n) => n !== c.node);
        c.targetNode = ns.length ? ns[(Math.random() * ns.length) | 0] : c.targetNode;
      }
      c.mesh.position.set(c.pos.x, 0, c.pos.z);
      c.mesh.rotation.y = c.heading;
    }
  }
}
