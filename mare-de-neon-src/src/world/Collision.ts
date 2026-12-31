import * as THREE from "three";

interface AABB {
  minx: number; minz: number; maxx: number; maxz: number;
}

/** Lightweight 2D (XZ) collision world: axis-aligned solid boxes bucketed in
 *  a uniform grid, resolved against moving circles. Chosen over a full physics
 *  engine for stability and performance on phones (allowed by the brief). */
export class CollisionWorld {
  private boxes: AABB[] = [];
  private grid = new Map<string, number[]>();
  private cell = 24;

  /** Add a solid box by center + half extents (xz) with optional rotation ignored
   *  (axis-aligned). */
  addBox(cx: number, cz: number, hx: number, hz: number) {
    const b: AABB = { minx: cx - hx, minz: cz - hz, maxx: cx + hx, maxz: cz + hz };
    const idx = this.boxes.length;
    this.boxes.push(b);
    const x0 = Math.floor(b.minx / this.cell), x1 = Math.floor(b.maxx / this.cell);
    const z0 = Math.floor(b.minz / this.cell), z1 = Math.floor(b.maxz / this.cell);
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const k = x + "," + z;
        let arr = this.grid.get(k);
        if (!arr) { arr = []; this.grid.set(k, arr); }
        arr.push(idx);
      }
  }

  clear() { this.boxes = []; this.grid.clear(); }

  private nearby(x: number, z: number, r: number): number[] {
    const out = new Set<number>();
    const x0 = Math.floor((x - r) / this.cell), x1 = Math.floor((x + r) / this.cell);
    const z0 = Math.floor((z - r) / this.cell), z1 = Math.floor((z + r) / this.cell);
    for (let cx = x0; cx <= x1; cx++)
      for (let cz = z0; cz <= z1; cz++) {
        const arr = this.grid.get(cx + "," + cz);
        if (arr) for (const i of arr) out.add(i);
      }
    return [...out];
  }

  /** Push a circle (x,z,r) out of all overlapping boxes. Returns true if it hit
   *  something, and writes the corrected position + collision normal. */
  resolveCircle(pos: THREE.Vector3, r: number, outNormal?: THREE.Vector3): boolean {
    let hit = false;
    const near = this.nearby(pos.x, pos.z, r + 2);
    for (let iter = 0; iter < 2; iter++) {
      for (const i of near) {
        const b = this.boxes[i];
        const cx = Math.max(b.minx, Math.min(pos.x, b.maxx));
        const cz = Math.max(b.minz, Math.min(pos.z, b.maxz));
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          hit = true;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const push = r - d;
            dx /= d; dz /= d;
            pos.x += dx * push; pos.z += dz * push;
            if (outNormal) outNormal.set(dx, 0, dz);
          } else {
            // center inside box: push along smallest penetration axis
            const left = pos.x - b.minx, right = b.maxx - pos.x;
            const front = pos.z - b.minz, back = b.maxz - pos.z;
            const m = Math.min(left, right, front, back);
            if (m === left) { pos.x = b.minx - r; if (outNormal) outNormal.set(-1, 0, 0); }
            else if (m === right) { pos.x = b.maxx + r; if (outNormal) outNormal.set(1, 0, 0); }
            else if (m === front) { pos.z = b.minz - r; if (outNormal) outNormal.set(0, 0, -1); }
            else { pos.z = b.maxz + r; if (outNormal) outNormal.set(0, 0, 1); }
          }
        }
      }
    }
    return hit;
  }

  /** True if a point is inside any solid box (used for spawn validity). */
  pointBlocked(x: number, z: number, margin = 0): boolean {
    for (const i of this.nearby(x, z, margin + 0.5)) {
      const b = this.boxes[i];
      if (x > b.minx - margin && x < b.maxx + margin && z > b.minz - margin && z < b.maxz + margin)
        return true;
    }
    return false;
  }
}
