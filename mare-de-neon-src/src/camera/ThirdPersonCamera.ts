import * as THREE from "three";
import { CollisionWorld } from "../world/Collision";

/** Orbit-follow camera that sits behind a target, driven by look input, with
 *  light wall-avoidance against the collision world. */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.32;
  distance = 7;
  private targetDist = 7;
  private curPos = new THREE.Vector3();
  private curLook = new THREE.Vector3();
  sensitivity = 0.0024;
  private shake = 0;

  constructor(public camera: THREE.PerspectiveCamera, private col: CollisionWorld) {}

  addLook(dx: number, dy: number) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.25, 1.15);
  }

  setDistance(d: number) { this.targetDist = d; }
  kick(amount: number) { this.shake = Math.min(1, this.shake + amount); }

  /** returns the forward direction (on XZ) the camera faces, for movement. */
  forwardXZ(out: THREE.Vector3) {
    out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
    return out;
  }

  update(dt: number, targetPos: THREE.Vector3, height: number, instant = false) {
    this.distance += (this.targetDist - this.distance) * Math.min(1, dt * 6);
    const focus = new THREE.Vector3(targetPos.x, targetPos.y + height, targetPos.z);
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    );
    let dist = this.distance;
    // wall avoidance: step back from target, shorten if blocked
    const probe = focus.clone();
    for (let d = 1; d <= dist; d += 0.6) {
      probe.set(focus.x - dir.x * d, 0, focus.z - dir.z * d);
      if (this.col.pointBlocked(probe.x, probe.z, 0.8)) { dist = Math.max(2.4, d - 1); break; }
    }
    const desired = new THREE.Vector3(
      focus.x - dir.x * dist,
      focus.y - dir.y * dist + 0.4,
      focus.z - dir.z * dist
    );
    if (desired.y < 1.2) desired.y = 1.2;

    const k = instant ? 1 : Math.min(1, dt * 9);
    this.curPos.lerp(desired, k);
    this.curLook.lerp(focus, instant ? 1 : Math.min(1, dt * 12));

    if (this.shake > 0.001) {
      const s = this.shake * 0.4;
      this.curPos.x += (Math.random() - 0.5) * s;
      this.curPos.y += (Math.random() - 0.5) * s;
      this.shake *= Math.pow(0.001, dt);
    }

    this.camera.position.copy(this.curPos);
    this.camera.lookAt(this.curLook);
  }
}
