import * as THREE from "three";
import { CollisionWorld } from "./Collision";
import * as Tex from "./Textures";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Poi { name: string; pos: THREE.Vector3; kind: string; color: number; }

/** Window texture: dark facade with a grid of windows; the colour map doubles
 *  as the emissive map so windows glow at night. */
function buildingTexture(facade: string, windowCols: string[], lit: number): { map: THREE.Texture; emissive: THREE.Texture } {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const e = document.createElement("canvas"); e.width = e.height = S;
  const ectx = e.getContext("2d")!;
  ctx.fillStyle = facade; ctx.fillRect(0, 0, S, S);
  ectx.fillStyle = "#000"; ectx.fillRect(0, 0, S, S);
  const cols = 6, rows = 8;
  const pad = 6, w = (S - pad * (cols + 1)) / cols, h = (S - pad * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++)
    for (let col = 0; col < cols; col++) {
      const x = pad + col * (w + pad), y = pad + r * (h + pad);
      ctx.fillStyle = "rgba(10,14,22,0.9)";
      ctx.fillRect(x, y, w, h);
      const on = Math.random() < lit;
      const wc = windowCols[(Math.random() * windowCols.length) | 0];
      if (on) {
        ctx.fillStyle = wc; ctx.globalAlpha = 0.85; ctx.fillRect(x + 2, y + 2, w - 4, h - 4); ctx.globalAlpha = 1;
        ectx.fillStyle = wc; ectx.fillRect(x + 2, y + 2, w - 4, h - 4);
      } else {
        ctx.fillStyle = "#121722"; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emi = new THREE.CanvasTexture(e); emi.wrapS = emi.wrapT = THREE.RepeatWrapping;
  return { map, emissive: emi };
}

export class City {
  group = new THREE.Group();
  pois: Poi[] = [];
  bounds = { x: 360, z: 360 };
  seaZ = 150; // sea occupies z > seaZ
  beachZ0 = 108;
  private waterMat!: THREE.ShaderMaterial;
  private neonMats: THREE.MeshBasicMaterial[] = [];
  private emissiveMats: THREE.MeshStandardMaterial[] = [];
  private lamps: THREE.Mesh[] = [];
  private lampMat!: THREE.MeshStandardMaterial;
  roadNodes: THREE.Vector2[] = []; // for AI navigation along roads
  roadEdges: [number, number][] = [];
  marinaDocks: THREE.Vector3[] = [];
  boatSpawn = new THREE.Vector3(10, 0, 170);

  constructor(private scene: THREE.Scene, private col: CollisionWorld, private envMap: THREE.Texture | null) {}

  isWater(x: number, z: number) { return z > this.seaZ && Math.abs(x) < 340; }

  build() {
    const rnd = mulberry32(20240501);
    this.buildGround();
    this.buildSea();
    this.buildRoads(rnd);
    this.buildDistricts(rnd);
    this.buildMarina();
    this.buildBeachProps(rnd);
    this.buildStreetFurniture(rnd);
    this.scene.add(this.group);
  }

  // ---------------- ground ----------------
  private buildGround() {
    // base land
    const land = new THREE.Mesh(
      new THREE.PlaneGeometry(1500, 1500),
      new THREE.MeshStandardMaterial({ color: 0x3f5240, roughness: 1, metalness: 0 })
    );
    land.rotation.x = -Math.PI / 2; land.position.y = -0.05; land.receiveShadow = true;
    this.group.add(land);

    // beach sand strip
    const s = Tex.sand();
    s.map.repeat.set(30, 6); s.normalMap.repeat.set(30, 6);
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 70),
      new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.95 })
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(0, 0.01, (this.beachZ0 + this.seaZ) / 2);
    beach.receiveShadow = true;
    this.group.add(beach);
  }

  private buildSea() {
    const geo = new THREE.PlaneGeometry(900, 500, 80, 48);
    geo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        time: { value: 0 },
        deep: { value: new THREE.Color(0x0a3a5c) },
        shallow: { value: new THREE.Color(0x1f8fb5) },
        sky: { value: new THREE.Color(0xbcd4e8) },
        sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
        sunCol: { value: new THREE.Color(0xffffff) },
        opacity: { value: 0.92 },
      },
      vertexShader: `
        uniform float time; varying vec3 vP; varying float vW;
        void main(){
          vec3 p = position;
          float w = sin(p.x*0.08 + time*1.3)*0.35 + cos(p.z*0.1 + time*1.1)*0.3
                  + sin((p.x+p.z)*0.05 + time*0.7)*0.2;
          p.y += w; vW = w; vP = p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
        }`,
      fragmentShader: `
        uniform vec3 deep, shallow, sky, sunDir, sunCol; uniform float opacity;
        varying vec3 vP; varying float vW;
        void main(){
          float f = clamp(vW*0.5+0.5,0.0,1.0);
          vec3 col = mix(deep, shallow, f);
          // fresnel-ish sky reflection (approx of planar reflection)
          vec3 n = normalize(vec3(sin(vP.x*0.1), 4.0, cos(vP.z*0.1)));
          vec3 v = normalize(cameraPosition - vP);
          float fres = pow(1.0 - max(dot(n,v),0.0), 3.0);
          col = mix(col, sky, fres*0.6);
          float spec = pow(max(dot(reflect(-normalize(sunDir), n), v),0.0), 60.0);
          col += sunCol * spec * 0.8;
          gl_FragColor = vec4(col, opacity);
        }`,
    });
    const sea = new THREE.Mesh(geo, this.waterMat);
    sea.position.set(0, -0.15, this.seaZ + 200);
    sea.renderOrder = 1;
    this.group.add(sea);

    // a few small islands offshore
    for (let i = 0; i < 4; i++) {
      const r = 10 + i * 4;
      const isl = new THREE.Mesh(
        new THREE.ConeGeometry(r, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x4a5a3c, roughness: 1 })
      );
      isl.position.set(-150 + i * 95, 1.5, this.seaZ + 120 + (i % 2) * 70);
      isl.scale.y = 0.4; isl.castShadow = true; isl.receiveShadow = true;
      this.group.add(isl);
    }
  }

  // ---------------- roads ----------------
  private roadMat(): THREE.MeshStandardMaterial {
    const a = Tex.asphalt();
    a.map.repeat.set(2, 40); a.normalMap.repeat.set(2, 40);
    return new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughness: 0.85, metalness: 0.05 });
  }

  private addRoadStrip(x1: number, z1: number, x2: number, z2: number, width: number) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const a = Tex.asphalt();
    const mat = new THREE.MeshStandardMaterial({
      map: a.map.clone(), normalMap: a.normalMap.clone(), roughness: 0.8, metalness: 0.08, color: 0xbbbbbb,
    });
    mat.map!.repeat.set(width / 8, len / 8); mat.map!.needsUpdate = true;
    mat.normalMap!.repeat.copy(mat.map!.repeat);
    const geo = new THREE.PlaneGeometry(width, len);
    geo.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(geo, mat);
    road.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
    road.rotation.y = -Math.atan2(dz, dx) + Math.PI / 2;
    road.receiveShadow = true;
    this.group.add(road);
  }

  private buildRoads(_rnd: () => number) {
    const vs = [-180, -100, -20, 60, 140, 220].filter((v) => Math.abs(v) <= 240);
    const hs = [-200, -120, -40, 40, 100];
    // vertical roads
    for (const x of vs) this.addRoadStrip(x, -220, x, 110, 14);
    // horizontal roads
    for (const z of hs) this.addRoadStrip(-220, z, 240, z, 14);
    // seafront boulevard
    this.addRoadStrip(-220, 100, 240, 100, 18);

    // build road graph nodes at intersections for AI
    const idx = new Map<string, number>();
    const add = (x: number, z: number) => {
      const k = `${x},${z}`;
      if (!idx.has(k)) { idx.set(k, this.roadNodes.length); this.roadNodes.push(new THREE.Vector2(x, z)); }
      return idx.get(k)!;
    };
    for (const x of vs) for (const z of hs) add(x, z);
    // edges between adjacent intersections
    for (let i = 0; i < vs.length; i++)
      for (let j = 0; j < hs.length; j++) {
        const a = add(vs[i], hs[j]);
        if (i + 1 < vs.length) this.roadEdges.push([a, add(vs[i + 1], hs[j])]);
        if (j + 1 < hs.length) this.roadEdges.push([a, add(vs[i], hs[j + 1])]);
      }
  }

  // ---------------- districts ----------------
  private addBuildingMesh(count: number, mat: THREE.MeshStandardMaterial, place: (i: number) => { m: THREE.Matrix4; c: THREE.Color }) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.castShadow = true; inst.receiveShadow = true;
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const { m, c } = place(i);
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c);
      col.copy(c);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    this.emissiveMats.push(mat);
    return inst;
  }

  private registerBuildingCollider(cx: number, cz: number, hx: number, hz: number) {
    this.col.addBox(cx, cz, hx, hz);
  }

  private buildDistricts(rnd: () => number) {
    const down = buildingTexture("#1b2436", ["#39e7d8", "#ff3ea5", "#ffd27a", "#8a6bff"], 0.4);
    const res = buildingTexture("#caa98a", ["#ffe6a8", "#ffd27a", "#bfe8ff"], 0.35);
    const ind = buildingTexture("#6b7078", ["#ffb648", "#39e7d8"], 0.25);
    const mkMat = (t: { map: THREE.Texture; emissive: THREE.Texture }, metal: number, rough: number) =>
      new THREE.MeshStandardMaterial({
        map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0,
        metalness: metal, roughness: rough, envMap: this.envMap, envMapIntensity: 0.6,
      });

    type B = { x: number; z: number; w: number; d: number; h: number; c: THREE.Color };
    const downList: B[] = [], resList: B[] = [], indList: B[] = [];

    const vs = [-180, -100, -20, 60, 140, 220];
    const hs = [-200, -120, -40, 40, 100];
    for (let i = 0; i < vs.length - 1; i++) {
      for (let j = 0; j < hs.length - 1; j++) {
        const cx = (vs[i] + vs[i + 1]) / 2;
        const cz = (hs[j] + hs[j + 1]) / 2;
        const blkW = (vs[i + 1] - vs[i]) - 16;
        const blkD = (hs[j + 1] - hs[j]) - 16;
        // decide district
        let kind: "down" | "res" | "ind";
        if (Math.abs(cx) < 80 && cz > -60 && cz < 60) kind = "down";
        else if (cx > 90) kind = "ind";
        else kind = "res";

        // sub-divide block into a few buildings
        const nx = kind === "ind" ? 1 : 2, nz = kind === "ind" ? 1 : 2;
        for (let a = 0; a < nx; a++)
          for (let b = 0; b < nz; b++) {
            const sw = blkW / nx - 6, sd = blkD / nz - 6;
            const bx = vs[i] + 8 + (a + 0.5) * (blkW / nx);
            const bz = hs[j] + 8 + (b + 0.5) * (blkD / nz);
            let h: number, c: THREE.Color;
            if (kind === "down") { h = 40 + rnd() * 90; c = new THREE.Color().setHSL(0.55 + rnd() * 0.1, 0.25, 0.45); }
            else if (kind === "res") { h = 10 + rnd() * 16; c = new THREE.Color().setHSL(rnd(), 0.4, 0.62); }
            else { h = 14 + rnd() * 16; c = new THREE.Color().setHSL(0.08, 0.1, 0.4 + rnd() * 0.15); }
            const w = sw * (0.7 + rnd() * 0.3), d = sd * (0.7 + rnd() * 0.3);
            const obj = { x: bx, z: bz, w, d, h, c };
            (kind === "down" ? downList : kind === "res" ? resList : indList).push(obj);
            this.registerBuildingCollider(bx, bz, w / 2, d / 2);
          }
      }
    }

    const place = (list: B[]) => (i: number) => {
      const b = list[i];
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(b.x, b.h / 2, b.z),
        new THREE.Quaternion(),
        new THREE.Vector3(b.w, b.h, b.d)
      );
      return { m, c: b.c };
    };
    this.addBuildingMesh(downList.length, mkMat(down, 0.3, 0.5), place(downList));
    this.addBuildingMesh(resList.length, mkMat(res, 0.0, 0.9), place(resList));
    this.addBuildingMesh(indList.length, mkMat(ind, 0.5, 0.6), place(indList));

    // POIs anchored in districts
    this.pois.push({ name: "Centro de Porto Aurora", pos: new THREE.Vector3(0, 0, 10), kind: "district", color: 0x39e7d8 });
    this.pois.push({ name: "Bairro das Marés (residencial)", pos: new THREE.Vector3(-150, 0, -40), kind: "district", color: 0xffd27a });
    this.pois.push({ name: "Zona Industrial Barra Seca", pos: new THREE.Vector3(180, 0, -40), kind: "district", color: 0xffb648 });
    this.pois.push({ name: "Orla / Praia Dourada", pos: new THREE.Vector3(0, 0, 110), kind: "beach", color: 0x1f8fb5 });

    // industrial props: tanks + crane
    for (let i = 0; i < 6; i++) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(7, 7, 14, 16),
        new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.6, roughness: 0.4, envMap: this.envMap })
      );
      tank.position.set(150 + (i % 3) * 22, 7, -150 + Math.floor(i / 3) * 24);
      tank.castShadow = true; tank.receiveShadow = true;
      this.group.add(tank);
      this.col.addBox(tank.position.x, tank.position.z, 7.5, 7.5);
    }
  }

  // ---------------- marina ----------------
  private buildMarina() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.8 });
    // main pier going into water
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 70), woodMat);
    pier.position.set(10, 0.5, 145); pier.castShadow = true; pier.receiveShadow = true;
    this.group.add(pier);
    this.col.addBox(10, 145, 5, 35);
    // finger docks
    for (let i = 0; i < 4; i++) {
      const z = 120 + i * 16;
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(26, 1, 4), woodMat);
      d1.position.set(-8, 0.5, z); d1.castShadow = true;
      this.group.add(d1);
      this.marinaDocks.push(new THREE.Vector3(-20, 0.6, z));
    }
    // moored boats (decor)
    for (let i = 0; i < 4; i++) {
      const b = this.makeDecorBoat();
      b.position.set(-24, 0.3, 122 + i * 16);
      b.rotation.y = Math.PI / 2;
      this.group.add(b);
    }
    this.pois.push({ name: "Marina Aurora", pos: new THREE.Vector3(10, 0, 120), kind: "marina", color: 0x39e7d8 });
  }

  private makeDecorBoat(): THREE.Group {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.6, 6, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4, metalness: 0.1 })
    );
    hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.6); hull.castShadow = true;
    g.add(hull);
    return g;
  }

  // ---------------- beach + street furniture ----------------
  private buildBeachProps(rnd: () => number) {
    const palmTrunk = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 1 });
    const palmLeaf = new THREE.MeshStandardMaterial({ color: 0x2f8f4a, roughness: 0.8, side: THREE.DoubleSide });
    for (let i = 0; i < 24; i++) {
      const x = -340 + rnd() * 680;
      const z = this.beachZ0 - 2 - rnd() * 24;
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 7, 6), palmTrunk);
      trunk.position.y = 3.5; trunk.castShadow = true; g.add(trunk);
      for (let l = 0; l < 6; l++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.6, 5, 4), palmLeaf);
        leaf.position.y = 7; leaf.rotation.z = Math.PI / 2.4;
        leaf.rotation.y = (l / 6) * Math.PI * 2;
        leaf.translateX(2.3); leaf.castShadow = true; g.add(leaf);
      }
      g.position.set(x, 0, z);
      g.scale.setScalar(0.8 + rnd() * 0.5);
      this.group.add(g);
      this.col.addBox(x, z, 0.6, 0.6);
    }
  }

  private buildStreetFurniture(rnd: () => number) {
    // neon signs (clubs/restaurants) scattered downtown
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x222831, emissive: 0xffd27a, emissiveIntensity: 0, metalness: 0.6, roughness: 0.5 });
    const neonColors = [0x39e7d8, 0xff3ea5, 0xffb648, 0x8a6bff];
    const names = ["Clube Maré Alta", "Cantina do Farol", "Bar Vão Azul", "Oficina Corrente", "Restaurante Sal & Brasa", "Casa Néon"];
    for (let i = 0; i < 14; i++) {
      const color = neonColors[i % neonColors.length];
      const mat = new THREE.MeshBasicMaterial({ color });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.3), mat);
      const x = -90 + rnd() * 180;
      const z = -70 + rnd() * 150;
      sign.position.set(x, 6 + rnd() * 10, z);
      sign.rotation.y = rnd() * Math.PI;
      this.group.add(sign);
      this.neonMats.push(mat);
      // glow sprite
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      spr.scale.set(14, 14, 1); spr.position.copy(sign.position);
      this.group.add(spr);
      (sign as any)._glow = spr;
      if (i < names.length) this.pois.push({ name: names[i], pos: sign.position.clone().setY(0), kind: "spot", color });
    }

    // street lamps along seafront boulevard
    for (let i = 0; i < 26; i++) {
      const x = -210 + i * 17;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 7, 6), new THREE.MeshStandardMaterial({ color: 0x33373f, metalness: 0.5, roughness: 0.6 }));
      pole.position.set(x, 3.5, 96); pole.castShadow = true;
      this.group.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), this.lampMat.clone());
      head.position.set(x, 7, 96);
      this.group.add(head);
      this.lamps.push(head);
      this.col.addBox(x, 96, 0.3, 0.3);
    }
  }

  // ---------------- runtime ----------------
  setNight(night: boolean) {
    const ei = night ? 0.75 : 0.0;
    for (const m of this.emissiveMats) m.emissiveIntensity = ei;
    for (const l of this.lamps) (l.material as THREE.MeshStandardMaterial).emissiveIntensity = night ? 2.2 : 0;
    this.group.traverse((o) => {
      if ((o as any)._glow) ((o as any)._glow as THREE.Sprite).material.opacity = night ? 0.8 : 0.0;
    });
  }

  updateWaterSun(sunDir: THREE.Vector3, sunCol: THREE.Color, sky: THREE.Color) {
    if (!this.waterMat) return;
    this.waterMat.uniforms.sunDir.value.copy(sunDir);
    this.waterMat.uniforms.sunCol.value.copy(sunCol);
    this.waterMat.uniforms.sky.value.copy(sky);
  }

  private flick = 0;
  update(dt: number, t: number, night: boolean) {
    if (this.waterMat) this.waterMat.uniforms.time.value = t;
    // subtle neon flicker at night
    if (night) {
      this.flick += dt;
      if (this.flick > 0.1) {
        this.flick = 0;
        for (const m of this.neonMats) {
          const base = m.color;
          m.color.copy(base);
        }
      }
    }
  }
}
