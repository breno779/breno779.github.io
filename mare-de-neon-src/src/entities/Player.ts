import * as THREE from "three";
import { CollisionWorld } from "../world/Collision";

/** Vera Solano — the protagonist. A stylised, fully original low-poly figure
 *  (teal mechanic jacket, charcoal cargo pants, amber scarf) assembled from
 *  primitives, with procedural walk/run leg + arm swing. */
export class Player {
  group = new THREE.Group();
  pos = new THREE.Vector3(0, 0, 40);
  vel = new THREE.Vector3();
  facing = 0;
  radius = 0.5;
  height = 1.8;
  grounded = true;
  speed = 0;
  health = 100;
  stamina = 100;
  visible = true;

  private legs: THREE.Object3D[] = [];
  private arms: THREE.Object3D[] = [];
  private animT = 0;

  constructor(private col: CollisionWorld) {
    this.buildModel();
    this.group.position.copy(this.pos);
  }

  private buildModel() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xcf9d78, roughness: 0.7 });
    const jacket = new THREE.MeshStandardMaterial({ color: 0x1f8f8a, roughness: 0.55, metalness: 0.1 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2c313c, roughness: 0.85 });
    const scarf = new THREE.MeshStandardMaterial({ color: 0xffb648, roughness: 0.6, emissive: 0x3a2500, emissiveIntensity: 0.2 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.8 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.6 });

    // torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8), jacket);
    torso.position.y = 1.15; torso.castShadow = true;
    this.group.add(torso);
    // scarf
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 16), scarf);
    sc.position.y = 1.42; sc.rotation.x = Math.PI / 2;
    this.group.add(sc);
    // head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), skin);
    head.position.y = 1.62; head.castShadow = true;
    this.group.add(head);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12, 0, Math.PI * 2, 0, Math.PI / 1.7), hair);
    h.position.y = 1.66; h.scale.y = 0.9;
    this.group.add(h);

    // arms (pivot at shoulder)
    for (const side of [-1, 1]) {
      const pivot = new THREE.Object3D();
      pivot.position.set(side * 0.34, 1.38, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 6), jacket);
      arm.position.y = -0.28; arm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), skin);
      hand.position.y = -0.56;
      pivot.add(arm); pivot.add(hand);
      this.group.add(pivot);
      this.arms.push(pivot);
    }
    // legs
    for (const side of [-1, 1]) {
      const pivot = new THREE.Object3D();
      pivot.position.set(side * 0.15, 0.9, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.6, 4, 6), pants);
      leg.position.y = -0.35; leg.castShadow = true;
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), boot);
      bt.position.set(0, -0.72, 0.04);
      pivot.add(leg); pivot.add(bt);
      this.group.add(pivot);
      this.legs.push(pivot);
    }
  }

  setVisible(v: boolean) { this.visible = v; this.group.visible = v; }

  teleport(x: number, z: number, facing = 0) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    this.facing = facing; this.group.position.copy(this.pos);
  }

  /** move with camera-relative input. camFwd is normalized XZ. */
  update(dt: number, moveX: number, moveY: number, camFwd: THREE.Vector3, running: boolean, jump: boolean) {
    const right = new THREE.Vector3(camFwd.z, 0, -camFwd.x);
    const wish = new THREE.Vector3();
    wish.addScaledVector(camFwd, moveY);
    wish.addScaledVector(right, moveX);
    const mag = Math.min(1, wish.length());
    if (mag > 0.01) wish.normalize();

    const canRun = running && this.stamina > 1 && mag > 0.1;
    const maxSpeed = canRun ? 8.2 : 4.2;
    const target = wish.multiplyScalar(maxSpeed * mag);

    // horizontal accel
    const accel = this.grounded ? 14 : 5;
    this.vel.x += (target.x - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (target.z - this.vel.z) * Math.min(1, dt * accel);

    // jump + gravity
    if (jump && this.grounded) { this.vel.y = 6.2; this.grounded = false; }
    this.vel.y -= 18 * dt;

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;

    if (this.pos.y <= 0) { this.pos.y = 0; this.vel.y = 0; this.grounded = true; }

    // collisions
    this.col.resolveCircle(this.pos, this.radius);

    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (mag > 0.1) {
      const desired = Math.atan2(this.vel.x, this.vel.z);
      let diff = desired - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * 12);
    }

    // stamina
    if (canRun) this.stamina = Math.max(0, this.stamina - dt * 16);
    else this.stamina = Math.min(100, this.stamina + dt * 12);

    // animation
    const sp = this.speed / maxSpeed;
    this.animT += dt * (6 + sp * 10);
    const swing = Math.sin(this.animT) * (0.2 + sp * 0.9);
    const swing2 = Math.sin(this.animT + Math.PI) * (0.2 + sp * 0.9);
    this.legs[0].rotation.x = swing * (this.grounded ? 1 : 0.2);
    this.legs[1].rotation.x = swing2 * (this.grounded ? 1 : 0.2);
    this.arms[0].rotation.x = swing2 * 0.7;
    this.arms[1].rotation.x = swing * 0.7;

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.facing;
  }
}
