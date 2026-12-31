// Ashlock — Hollowmere College environment, day/night cycle, snow, torches, braziers.
// Instanced & merged geometry for performance. Original architecture & layout.
import * as THREE from 'three';

// --- procedural canvas textures (no external assets, tiny, adds realistic surface detail) ---
function makeSnowTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eef4fc'; g.fillRect(0, 0, 256, 256);
  // soft blue dimples
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 16;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(188,210,235,0.5)'); grd.addColorStop(1, 'rgba(188,210,235,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // sparkle flecks
  for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(210,230,255,0.7)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(16, 16); tex.anisotropy = 4;
  return tex;
}
function makeStoneTexture(base = '#6a6e78'): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const v = 90 + Math.random() * 90; g.fillStyle = `rgba(${v},${v + 4},${v + 12},${Math.random() * 0.25})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  // mortar lines (block pattern)
  g.strokeStyle = 'rgba(30,34,40,0.45)'; g.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let y = 0, row = 0; y < 256; y += 32, row++) { const off = row % 2 ? 32 : 0; for (let x = off; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  // snow dusting on top edges
  for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(235,242,252,0.5)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 1); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3); tex.anisotropy = 4;
  return tex;
}

export interface Brazier { group: THREE.Group; pos: THREE.Vector3; lit: boolean; light: THREE.PointLight; flame: THREE.Mesh; }
export interface Torch { light: THREE.PointLight; flame: THREE.Mesh; base: THREE.Vector3; }

export class World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  moon: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  sunMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  snow!: THREE.Points;
  snowVel: Float32Array;
  braziers: Brazier[] = [];
  torches: Torch[] = [];
  colliders: { x: number; z: number; r: number }[] = [];
  gate!: THREE.Group;
  bellTower!: THREE.Group;
  timeOfDay = 0.40; // 0..1 (0 = midnight) — open on a bright snowy morning
  dayLen = 150; // seconds per full cycle
  quality: 'low' | 'medium' | 'high' = 'high';
  private skyMat: THREE.ShaderMaterial;
  private footMarks: THREE.InstancedMesh;
  private footIdx = 0;
  private footMax = 60;
  private dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene, quality: 'low' | 'medium' | 'high') {
    this.scene = scene;
    this.quality = quality;

    scene.fog = new THREE.FogExp2(0x9fb0c8, 0.014);

    // ---- sky dome (gradient shader) ----
    const skyGeo = new THREE.SphereGeometry(400, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x2a5a9a) },
        bottom: { value: new THREE.Color(0xdbe6f0) },
        offset: { value: 0.0 },
      },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 bottom; uniform float offset;
        void main(){ float h = normalize(vP).y*0.5+0.5; h = clamp(h+offset,0.0,1.0); gl_FragColor = vec4(mix(bottom,top,pow(h,0.8)),1.0); }`,
    });
    scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    // ---- lights ----
    this.hemi = new THREE.HemisphereLight(0xbcd3f0, 0x4a3b2e, 0.55); scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0x30405a, 0.3); scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 1.4);
    this.sun.castShadow = quality !== 'low';
    const smap = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(smap, smap);
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 120;
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40;
    this.sun.shadow.bias = -0.0008;
    scene.add(this.sun); scene.add(this.sun.target);
    this.moon = new THREE.DirectionalLight(0x9fb4e8, 0.0); scene.add(this.moon); scene.add(this.moon.target);

    this.sunMesh = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false }));
    scene.add(this.sunMesh);
    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 16), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
    scene.add(this.moonMesh);

    this.buildGround();
    this.buildCastle();
    this.buildSnow();

    // footprint decals (instanced)
    const fgeo = new THREE.CircleGeometry(0.16, 8); fgeo.rotateX(-Math.PI / 2);
    const fmat = new THREE.MeshBasicMaterial({ color: 0xc8d4e4, transparent: true, opacity: 0.0, depthWrite: false });
    this.footMarks = new THREE.InstancedMesh(fgeo, fmat, this.footMax);
    this.footMarks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    (this.footMarks as any).opacities = new Float32Array(this.footMax);
    for (let i = 0; i < this.footMax; i++) { this.dummy.position.set(0, -10, 0); this.dummy.updateMatrix(); this.footMarks.setMatrixAt(i, this.dummy.matrix); }
    this.footMarks.renderOrder = 1; scene.add(this.footMarks);
  }

  private snowGround!: THREE.Mesh;
  private buildGround() {
    // snowy terrain with gentle displacement
    const g = new THREE.PlaneGeometry(180, 180, 80, 80);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const d = Math.sqrt(x * x + z * z);
      let h = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + Math.sin(x * 0.3 + z * 0.2) * 0.12;
      if (d < 26) h *= Math.max(0, (d - 10) / 16); // flatten the courtyard
      pos.setY(i, h);
    }
    g.computeVertexNormals();
    const snowTex = makeSnowTexture();
    const mat = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.95, metalness: 0.0, map: snowTex });
    this.snowGround = new THREE.Mesh(g, mat);
    this.snowGround.receiveShadow = true;
    this.scene.add(this.snowGround);

    // courtyard stone floor
    const floorTex = makeStoneTexture('#73788400'.slice(0, 7)); floorTex.repeat.set(6, 6);
    const stone = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: 0x8b909c, roughness: 0.9, map: floorTex }));
    stone.rotateX(-Math.PI / 2); stone.position.y = 0.02; stone.receiveShadow = true; this.scene.add(stone);
    const ring = new THREE.Mesh(new THREE.RingGeometry(21, 22.5, 48), new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.9, side: THREE.DoubleSide }));
    ring.rotateX(-Math.PI / 2); ring.position.y = 0.03; this.scene.add(ring);
  }

  private stoneTex = makeStoneTexture('#6a6e78');
  private stoneMat = new THREE.MeshStandardMaterial({ color: 0x9098a4, roughness: 0.92, map: this.stoneTex });
  private stoneDark = new THREE.MeshStandardMaterial({ color: 0x6b7178, roughness: 0.95, map: makeStoneTexture('#4e525c') });
  private woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: 0.9 });
  private glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.2, metalness: 0.3, emissive: 0x2a3a2a, emissiveIntensity: 0 });

  private buildCastle() {
    // Outer walls around courtyard forming a broken ring with openings to areas
    const wallH = 7;
    const addWall = (x: number, z: number, w: number, d: number, rot = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), this.stoneMat);
      m.position.set(x, wallH / 2, z); m.rotation.y = rot;
      m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
      // crenellations (instanced)
      this.addCrenellations(m, w, wallH, d, rot, x, z);
      // collider (approx as circle segments handled separately below)
      return m;
    };
    // Four wall segments with gaps (openings) between areas
    addWall(0, -26, 30, 2);   // north (library wing behind)
    addWall(-26, 0, 2, 30);   // west (cloister)
    addWall(26, 0, 2, 20);    // east (bell tower side)
    addWall(10, 26, 20, 2);   // south-east
    // wall colliders
    this.colliders.push({ x: 0, z: -26, r: 0 }); // handled by box tests below instead
    this.wallBoxes.push({ minx: -15, maxx: 15, minz: -27, maxz: -25 });
    this.wallBoxes.push({ minx: -27, maxx: -25, minz: -15, maxz: 15 });
    this.wallBoxes.push({ minx: 25, maxx: 27, minz: -10, maxz: 10 });
    this.wallBoxes.push({ minx: 0, maxx: 20, minz: 25, maxz: 27 });

    // ---- Fountain at centre (frozen) ----
    const fountain = new THREE.Group();
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 20), this.stoneMat);
    basin.position.y = 0.35; basin.castShadow = true; basin.receiveShadow = true; fountain.add(basin);
    const ice = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.2, 20), new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.85 }));
    ice.position.y = 0.62; fountain.add(ice);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2.2, 10), this.stoneDark);
    pillar.position.y = 1.6; pillar.castShadow = true; fountain.add(pillar);
    const topOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0x9fe0ff, roughness: 0.1, metalness: 0.3, emissive: 0x4fa0ff, emissiveIntensity: 0.4 }));
    topOrb.position.y = 3.0; fountain.add(topOrb);
    this.scene.add(fountain);
    this.colliders.push({ x: 0, z: 0, r: 2.9 });
    this.landmarkOrb = topOrb;

    // ---- Cloister: arcade of pillars on the west ----
    for (let i = 0; i < 7; i++) {
      const z = -18 + i * 6;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 5.5, 10), this.stoneMat);
      pil.position.set(-20, 2.75, z); pil.castShadow = true; pil.receiveShadow = true; this.scene.add(pil);
      this.colliders.push({ x: -20, z, r: 0.7 });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.4, 6, 12, Math.PI), this.stoneDark);
      arch.position.set(-20, 5.5, z + 3); arch.rotation.y = Math.PI / 2; this.scene.add(arch);
    }
    // cloister roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 44), this.stoneDark);
    roof.position.set(-22.5, 6.2, 0); roof.castShadow = true; this.scene.add(roof);

    // ---- Braziers (4) along cloister — quest 2 ----
    const brPos = [new THREE.Vector3(-14, 0, -12), new THREE.Vector3(-14, 0, 0), new THREE.Vector3(-14, 0, 12), new THREE.Vector3(-18, 0, 18)];
    brPos.forEach(p => this.addBrazier(p));

    // ---- Gate (west, opens after braziers) ----
    this.gate = new THREE.Group();
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), this.stoneDark); gl.position.set(-28, 3, -3); this.gate.add(gl);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), this.stoneDark); gr.position.set(-28, 3, 3); this.gate.add(gr);
    const gbar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 6), this.woodMat); gbar.position.set(-28, 2.8, 0); this.gate.add(gbar);
    this.gate.children.forEach(c => (c as THREE.Mesh).castShadow = true);
    this.scene.add(this.gate);
    this.gateBar = gbar;
    this.wallBoxes.push({ minx: -29, maxx: -27, minz: -3.3, maxz: 3.3 });

    // ---- The Great Hall of Hollowmere (north) — grand cathedral-keep that looms over the courtyard ----
    const lib = new THREE.Group();
    // main hall body — tall and wide so it reads as a castle from the opening view
    const hall = new THREE.Mesh(new THREE.BoxGeometry(32, 22, 14), this.stoneMat);
    hall.position.set(0, 11, -36); hall.castShadow = true; hall.receiveShadow = true; lib.add(hall);
    // gabled roof
    const libRoof = new THREE.Mesh(new THREE.ConeGeometry(23, 10, 4), this.stoneDark);
    libRoof.position.set(0, 26, -36); libRoof.rotation.y = Math.PI / 4; libRoof.castShadow = true; lib.add(libRoof);
    // front facade (closer, so detail faces the player) with a grand arched portal
    const facade = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 3), this.stoneMat);
    facade.position.set(0, 8, -28.5); facade.castShadow = true; facade.receiveShadow = true; lib.add(facade);
    // dark arched entrance
    const portal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7, 0.6), new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 1 }));
    portal.position.set(0, 3.6, -26.9); lib.add(portal);
    const portalArch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.5, 8, 16, Math.PI), this.stoneDark);
    portalArch.position.set(0, 7, -26.8); portalArch.castShadow = true; lib.add(portalArch);
    // steps up to the portal
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(7 - s * 1.2, 0.3, 1.2 - s * 0.2), this.stoneDark);
      step.position.set(0, 0.15 + s * 0.3, -25.2 - s * 0.9); step.receiveShadow = true; lib.add(step);
    }
    // great rose window (glows at night)
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), this.glassMat.clone());
    rose.position.set(0, 11.5, -26.9); lib.add(rose); this.windows.push(rose);
    const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 8, 24), this.stoneDark);
    roseFrame.position.set(0, 11.5, -26.85); lib.add(roseFrame);
    // tall lancet windows flanking
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1; const k = i % 3;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5, 0.3), this.glassMat.clone());
      win.position.set(side * (5 + k * 3), 6.5, -26.9); lib.add(win); this.windows.push(win);
    }
    // two soaring spires flanking the hall — the castle's silhouette
    for (const sx of [-17, 17]) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 26, 12), this.stoneMat);
      body.position.set(sx, 13, -36); body.castShadow = true; lib.add(body);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 9, 12), this.stoneDark);
      cap.position.set(sx, 30, -36); cap.castShadow = true; lib.add(cap);
      // spire finial glow
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), new THREE.MeshStandardMaterial({ color: 0x9fe0ff, emissive: 0x4fa0ff, emissiveIntensity: 0.6 }));
      finial.position.set(sx, 35, -36); lib.add(finial);
      this.colliders.push({ x: sx, z: -36, r: 2.8 });
    }
    this.scene.add(lib);
    this.wallBoxes.push({ minx: -16, maxx: 16, minz: -43, maxz: -27.5 });

    // ---- Grand gatehouse (north) — an imposing castle gate the player walks THROUGH to the crypt ----
    const gh = new THREE.Group();
    const GZ = -16;
    // two soaring round towers flanking the gate
    for (const tx of [-13, 13]) {
      const tbody = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 16, 14), this.stoneMat);
      tbody.position.set(tx, 8, GZ); tbody.castShadow = true; tbody.receiveShadow = true; gh.add(tbody);
      const tcap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 5.5, 14), this.stoneDark);
      tcap.position.set(tx, 18.7, GZ); tcap.castShadow = true; gh.add(tcap);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 10), new THREE.MeshStandardMaterial({ color: 0x9fe0ff, emissive: 0x4fa0ff, emissiveIntensity: 0.6 }));
      finial.position.set(tx, 22, GZ); gh.add(finial);
      const twin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.3), this.glassMat.clone());
      twin.position.set(tx + (tx < 0 ? 2.2 : -2.2), 10, GZ); twin.rotation.y = Math.PI / 2; gh.add(twin); this.windows.push(twin);
      this.colliders.push({ x: tx, z: GZ, r: 2.5 });
    }
    // squared gate piers either side of the opening
    for (const px of [-8, 8]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, 3), this.stoneMat);
      pier.position.set(px, 6, GZ); pier.castShadow = true; pier.receiveShadow = true; gh.add(pier);
      this.colliders.push({ x: px, z: GZ, r: 1.6 });
    }
    // massive lintel/arch beam over the opening (well above head height — walkable below)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.4, 3), this.stoneDark);
    lintel.position.set(0, 11, GZ); lintel.castShadow = true; gh.add(lintel);
    const archU = new THREE.Mesh(new THREE.TorusGeometry(5, 0.6, 8, 20, Math.PI), this.stoneMat);
    archU.position.set(0, 9.7, GZ); gh.add(archU);
    // crenellations on the lintel
    for (let i = 0; i < 7; i++) {
      const cr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 1.4), this.stoneDark);
      cr.position.set(-6 + i * 2, 13, GZ); cr.castShadow = true; gh.add(cr);
    }
    // a hanging banner in the archway (purely decorative, high up)
    const ghBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4), new THREE.MeshStandardMaterial({ color: 0x1f565f, roughness: 0.9, side: THREE.DoubleSide }));
    ghBanner.position.set(0, 9, GZ + 0.3); gh.add(ghBanner);
    const ghDot = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), new THREE.MeshStandardMaterial({ color: 0x9fe0ff, emissive: 0x4fa0ff, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
    ghDot.position.set(0, 9.6, GZ + 0.33); gh.add(ghDot);
    this.scene.add(gh);
    // low side-walls joining the gatehouse towers to the courtyard edge (fill the gaps, keep the centre open)
    for (const [wx, ww] of [[-20.5, 11], [20.5, 11]] as [number, number][]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(ww, 5, 1.6), this.stoneMat);
      sw.position.set(wx, 2.5, GZ); sw.castShadow = true; sw.receiveShadow = true; this.scene.add(sw);
      this.addCrenellations(sw, ww, 5, 1.6, 0, wx, GZ);
      this.wallBoxes.push({ minx: wx - ww / 2, maxx: wx + ww / 2, minz: GZ - 0.8, maxz: GZ + 0.8 });
    }

    // ---- Bell tower (east) — tall landmark + boss arena ----
    this.bellTower = new THREE.Group();
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.6, 20, 12), this.stoneMat);
    towerBody.position.set(34, 10, -2); towerBody.castShadow = true; this.bellTower.add(towerBody);
    const towerTop = new THREE.Mesh(new THREE.ConeGeometry(5, 7, 12), this.stoneDark);
    towerTop.position.set(34, 23.5, -2); towerTop.castShadow = true; this.bellTower.add(towerTop);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 2.4, 14), new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 0.4, metalness: 0.7 }));
    bell.position.set(34, 17, -2); this.bellTower.add(bell); this.bellMesh = bell;
    this.scene.add(this.bellTower);
    this.colliders.push({ x: 34, z: -2, r: 4.6 });

    // Scattered rocks / snow drifts for density (instanced)
    this.scatterRocks();
    // Torches on walls / pillars
    const torchPos = [new THREE.Vector3(-26, 3.5, -10), new THREE.Vector3(-26, 3.5, 10), new THREE.Vector3(14, 3.5, -25), new THREE.Vector3(26, 3.5, 6), new THREE.Vector3(8, 3.5, 25)];
    torchPos.forEach(p => this.addTorch(p));
    // Bare winter trees around perimeter (instanced trunks + canopies)
    this.scatterTrees();
    // Ambient props: lantern ring (lights at night), hanging banners, crates
    this.addLanternRing();
    this.addBanners();
    this.addCrates();
    this.addLandmarks();
  }

  statue!: THREE.Group;
  private addLandmarks() {
    // --- Statue of the First Tuner (landmark + lore flavour) ---
    const s = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.0, 8), this.stoneDark);
    plinth.position.y = 0.5; plinth.castShadow = true; plinth.receiveShadow = true; s.add(plinth);
    const figMat = new THREE.MeshStandardMaterial({ color: 0x7e848f, roughness: 0.9 });
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.0, 10), figMat); robe.position.y = 2.0; robe.castShadow = true; s.add(robe);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 4, 8), figMat); torso.position.y = 2.7; s.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), figMat); head.position.y = 3.35; s.add(head);
    // raised arm holding a glowing fork
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 6), figMat); arm.position.set(0.3, 3.0, 0); arm.rotation.z = -0.9; s.add(arm);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.2, metalness: 0.8, emissive: 0x6fb0ff, emissiveIntensity: 0.6 }));
    fork.position.set(0.62, 3.5, 0); s.add(fork);
    const glow = new THREE.PointLight(0x7fd0ff, 0.6, 7, 2); glow.position.set(0.62, 3.8, 0); s.add(glow);
    s.position.set(16, 0, -18); this.scene.add(s); this.statue = s;
    this.colliders.push({ x: 16, z: -18, r: 1.3 });

    // --- Frozen pond in the eastern snow field ---
    const pond = new THREE.Mesh(new THREE.CircleGeometry(7, 32),
      new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.9 }));
    pond.rotateX(-Math.PI / 2); pond.position.set(46, 0.05, 20); this.scene.add(pond);
    const pondEdge = new THREE.Mesh(new THREE.RingGeometry(6.8, 8, 32), new THREE.MeshStandardMaterial({ color: 0xdfeaf6, roughness: 0.9, side: THREE.DoubleSide }));
    pondEdge.rotateX(-Math.PI / 2); pondEdge.position.set(46, 0.04, 20); this.scene.add(pondEdge);

    // --- Archway framing the route to the bell tower ---
    const arch = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 6, 8), this.stoneMat); p1.position.set(26, 3, 12); arch.add(p1);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 6, 8), this.stoneMat); p2.position.set(26, 3, 17); arch.add(p2);
    const top = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.45, 6, 12, Math.PI), this.stoneDark); top.position.set(26, 6, 14.5); top.rotation.y = Math.PI / 2; arch.add(top);
    arch.children.forEach(c => (c as THREE.Mesh).castShadow = true); this.scene.add(arch);
    this.colliders.push({ x: 26, z: 12, r: 0.6 }); this.colliders.push({ x: 26, z: 17, r: 0.6 });
  }

  private addLanternRing() {
    // Visible posts for all tiers; dynamic lantern lights only on medium/high (perf).
    const posts = 8, lights = this.quality === 'low' ? 0 : this.quality === 'medium' ? 4 : 8;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * Math.PI * 2 + 0.4;
      const x = Math.cos(a) * 19, z = Math.sin(a) * 19;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), this.woodMat);
      post.position.set(x, 1.2, z); post.castShadow = true; this.scene.add(post);
      const cageGlow = (i % Math.max(1, Math.round(posts / Math.max(1, lights)))) === 0 && lights > 0;
      const cage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.6, metalness: 0.3, emissive: 0xffa040, emissiveIntensity: 0 }));
      cage.position.set(x, 2.5, z); this.scene.add(cage);
      if (cageGlow) { this.addTorch(new THREE.Vector3(x, 2.5, z)); this.lanternCages.push(cage); }
      this.colliders.push({ x, z, r: 0.22 });
    }
  }
  private lanternCages: THREE.Mesh[] = [];
  private addBanners() {
    const positions = [
      { x: -8, z: -29.6, rot: 0 }, { x: 8, z: -29.6, rot: 0 }, { x: 0, z: -29.6, rot: 0 },
      { x: -25.4, z: -6, rot: Math.PI / 2 }, { x: -25.4, z: 6, rot: Math.PI / 2 },
    ];
    for (const p of positions) {
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.4),
        new THREE.MeshStandardMaterial({ color: 0x1f565f, roughness: 0.9, side: THREE.DoubleSide }));
      cloth.position.set(p.x, 4.6, p.z); cloth.rotation.y = p.rot; this.scene.add(cloth);
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.0), new THREE.MeshStandardMaterial({ color: 0xd8a62e, roughness: 0.8, side: THREE.DoubleSide }));
      stripe.position.set(p.x + (p.rot ? 0 : 0), 4.6, p.z + (p.rot ? 0.02 : 0.02)); stripe.rotation.y = p.rot; this.scene.add(stripe);
      // emblem dot
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), new THREE.MeshStandardMaterial({ color: 0x9fe0ff, emissive: 0x4fa0ff, emissiveIntensity: 0.4, side: THREE.DoubleSide }));
      dot.position.set(p.x, 5.2, p.z + (p.rot ? 0.03 : 0.03)); dot.rotation.y = p.rot; this.scene.add(dot);
    }
  }
  private addCrates() {
    const geo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    const positions = [[-6, -22], [-5.2, -22.5], [-6.2, -21.2], [14, 8], [14.6, 8.4], [-16, 16]];
    for (const [x, z] of positions) {
      const c = new THREE.Mesh(geo, this.woodMat);
      c.position.set(x, 0.4, z); c.rotation.y = Math.random(); c.castShadow = true; c.receiveShadow = true; this.scene.add(c);
      this.colliders.push({ x, z, r: 0.55 });
      // snow cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.85), new THREE.MeshStandardMaterial({ color: 0xeaf1fb, roughness: 0.95 }));
      cap.position.set(x, 0.82, z); cap.rotation.y = c.rotation.y; this.scene.add(cap);
    }
  }

  landmarkOrb!: THREE.Mesh;
  gateBar!: THREE.Mesh;
  bellMesh!: THREE.Mesh;
  windows: THREE.Mesh[] = [];
  wallBoxes: { minx: number; maxx: number; minz: number; maxz: number }[] = [];

  private addCrenellations(wall: THREE.Mesh, w: number, h: number, d: number, rot: number, cx: number, cz: number) {
    const horiz = Math.abs(rot) < 0.1;
    const span = horiz ? w : d;
    const n = Math.floor(span / 1.6);
    const geo = new THREE.BoxGeometry(0.8, 1.2, 0.8);
    const inst = new THREE.InstancedMesh(geo, this.stoneDark, n);
    for (let i = 0; i < n; i++) {
      const off = -span / 2 + 0.8 + i * (span / n);
      this.dummy.position.set(horiz ? cx + off : cx, h + 0.6, horiz ? cz : cz + off);
      this.dummy.rotation.set(0, 0, 0); this.dummy.updateMatrix();
      inst.setMatrixAt(i, this.dummy.matrix);
    }
    inst.castShadow = true; this.scene.add(inst);
  }

  private scatterRocks() {
    const geo = new THREE.DodecahedronGeometry(0.6, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a909c, roughness: 1 });
    const n = this.quality === 'low' ? 24 : 50;
    const inst = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 50;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      this.dummy.position.set(x, 0.2 + Math.random() * 0.3, z);
      this.dummy.rotation.set(Math.random(), Math.random() * 6, Math.random());
      const s = 0.5 + Math.random() * 1.4; this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix(); inst.setMatrixAt(i, this.dummy.matrix);
    }
    inst.castShadow = true; inst.receiveShadow = true; this.scene.add(inst);
  }

  private scatterTrees() {
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.35, 4, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 1 });
    const n = this.quality === 'low' ? 16 : 34;
    const inst = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
    const snowCapGeo = new THREE.IcosahedronGeometry(1.1, 0);
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeaf1fb, roughness: 0.95 });
    const caps = new THREE.InstancedMesh(snowCapGeo, snowCapMat, n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, r = 40 + Math.random() * 40;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      this.dummy.position.set(x, 2, z); this.dummy.rotation.set(0, Math.random() * 6, 0); this.dummy.scale.setScalar(0.8 + Math.random() * 0.8);
      this.dummy.updateMatrix(); inst.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(x, 4 + Math.random(), z); this.dummy.scale.setScalar(0.8 + Math.random() * 0.6);
      this.dummy.updateMatrix(); caps.setMatrixAt(i, this.dummy.matrix);
    }
    inst.castShadow = true; caps.castShadow = true; this.scene.add(inst); this.scene.add(caps);
  }

  private addBrazier(pos: THREE.Vector3) {
    const group = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.6, 8), this.stoneDark);
    stand.position.y = 0.8; stand.castShadow = true; group.add(stand);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.35, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x6a6052, roughness: 0.5, metalness: 0.4 }));
    bowl.position.y = 1.7; bowl.castShadow = true; group.add(bowl);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0 }));
    flame.position.y = 2.2; group.add(flame);
    const light = new THREE.PointLight(0xafe0ff, 0, 14, 2); light.position.copy(pos).add(new THREE.Vector3(0, 2.2, 0));
    group.position.copy(pos); this.scene.add(group); this.scene.add(light);
    this.colliders.push({ x: pos.x, z: pos.z, r: 0.5 });
    this.braziers.push({ group, pos: pos.clone(), lit: false, light, flame });
  }
  lightBrazier(b: Brazier) {
    b.lit = true;
    (b.flame.material as THREE.MeshBasicMaterial).opacity = 0.9;
    (b.flame.material as THREE.MeshBasicMaterial).color.setHex(0xffcf7a);
    b.light.color.setHex(0xffb24a); b.light.intensity = 2.2;
  }

  private addTorch(pos: THREE.Vector3) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.6, 0.15), this.woodMat);
    bracket.position.copy(pos); this.scene.add(bracket);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffb24a, transparent: true, opacity: 0 }));
    flame.position.copy(pos).add(new THREE.Vector3(0, 0.5, 0)); this.scene.add(flame);
    const light = new THREE.PointLight(0xffa040, 0, 10, 2); light.position.copy(flame.position);
    this.scene.add(light);
    this.torches.push({ light, flame, base: pos.clone() });
  }

  private buildSnow() {
    const count = this.quality === 'low' ? 1200 : this.quality === 'medium' ? 2500 : 4200;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    this.snowVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 40;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
      this.snowVel[i] = 1.5 + Math.random() * 2.5;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true });
    this.snow = new THREE.Points(geo, mat);
    this.scene.add(this.snow);
  }

  addFootprint(x: number, z: number, angle: number) {
    const i = this.footIdx % this.footMax;
    this.dummy.position.set(x, 0.05, z);
    this.dummy.rotation.set(0, angle, 0);
    this.dummy.scale.set(1, 1, 1.4);
    this.dummy.updateMatrix();
    this.footMarks.setMatrixAt(i, this.dummy.matrix);
    (this.footMarks as any).opacities[i] = 0.5;
    this.footMarks.instanceMatrix.needsUpdate = true;
    this.footIdx++;
  }

  isNight() { return this.timeOfDay < 0.25 || this.timeOfDay > 0.75; }

  update(dt: number, camTarget: THREE.Vector3) {
    this.timeOfDay = (this.timeOfDay + dt / this.dayLen) % 1;
    const tod = this.timeOfDay;
    // sun angle: tod 0.25 = sunrise(east), 0.5 = noon, 0.75 = sunset
    const sunAngle = (tod - 0.25) * Math.PI * 2; // 0 at sunrise
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const dist = 90;
    this.sun.position.set(camTarget.x + sunX * dist, Math.max(-20, sunY * dist), camTarget.z - 40);
    this.sun.target.position.copy(camTarget);
    this.sunMesh.position.copy(this.sun.position);
    // moon opposite
    this.moon.position.set(camTarget.x - sunX * dist, Math.max(-20, -sunY * dist), camTarget.z - 40);
    this.moon.target.position.copy(camTarget);
    this.moonMesh.position.copy(this.moon.position);

    const day = Math.max(0, sunY); // 0..1 daylight factor
    const night = Math.max(0, -sunY);
    // sun intensity & color
    this.sun.intensity = day * 1.6;
    const warm = new THREE.Color(0xffd9a0), cold = new THREE.Color(0xfff3e0);
    this.sun.color.copy(warm).lerp(cold, Math.min(1, day * 1.5));
    this.sunMesh.visible = sunY > -0.1;
    this.moonMesh.visible = sunY < 0.1;
    this.moon.intensity = night * 0.5;
    this.hemi.intensity = 0.2 + day * 0.5;
    this.ambient.intensity = 0.2 + night * 0.25;

    // sky colors
    const dayTop = new THREE.Color(0x2f6ec0), dayBot = new THREE.Color(0xcfe2f5);
    const duskTop = new THREE.Color(0x3a2a55), duskBot = new THREE.Color(0xd98a5a);
    const nightTop = new THREE.Color(0x060b1c), nightBot = new THREE.Color(0x1a2540);
    const dusk = Math.pow(Math.max(0, 1 - Math.abs(sunY) * 3), 1.5); // peaks near horizon
    let top = dayTop.clone().lerp(nightTop, night);
    let bot = dayBot.clone().lerp(nightBot, night);
    top.lerp(duskTop, dusk * 0.6); bot.lerp(duskBot, dusk * 0.7);
    this.skyMat.uniforms.top.value.copy(top);
    this.skyMat.uniforms.bottom.value.copy(bot);
    // fog follows sky bottom
    (this.scene.fog as THREE.FogExp2).color.copy(bot).lerp(new THREE.Color(0x8fa0b8), 0.3);
    (this.scene.fog as THREE.FogExp2).density = 0.012 + night * 0.006;

    // torches & windows wake at night
    const torchOn = Math.min(1, night * 2 + dusk);
    this.torches.forEach(tt => {
      tt.light.intensity = torchOn * (1.8 + Math.sin(performance.now() * 0.01 + tt.base.x) * 0.3);
      (tt.flame.material as THREE.MeshBasicMaterial).opacity = torchOn * 0.9;
      tt.flame.scale.y = 1 + Math.sin(performance.now() * 0.02 + tt.base.z) * 0.15;
    });
    this.windows.forEach((w, i) => {
      (w.material as THREE.MeshStandardMaterial).emissiveIntensity = torchOn * (0.8 + Math.sin(performance.now() * 0.003 + i) * 0.1);
      (w.material as THREE.MeshStandardMaterial).emissive.setHex(0xffcf7a);
    });
    this.lanternCages.forEach((c, i) => { (c.material as THREE.MeshStandardMaterial).emissiveIntensity = torchOn * (1.2 + Math.sin(performance.now() * 0.01 + i) * 0.2); });
    // brazier flicker
    this.braziers.forEach(b => { if (b.lit) { b.light.intensity = 2.0 + Math.sin(performance.now() * 0.015 + b.pos.x) * 0.4; b.flame.scale.y = 1 + Math.sin(performance.now() * 0.03) * 0.2; } });
    (this.landmarkOrb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + night * 0.5;

    // snow fall
    const p = this.snow.geometry.attributes.position as THREE.BufferAttribute;
    const arr = p.array as Float32Array;
    for (let i = 0; i < this.snowVel.length; i++) {
      arr[i * 3 + 1] -= this.snowVel[i] * dt;
      arr[i * 3] += Math.sin(performance.now() * 0.0005 + i) * 0.01;
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = 40;
        arr[i * 3] = camTarget.x + (Math.random() - 0.5) * 100;
        arr[i * 3 + 2] = camTarget.z + (Math.random() - 0.5) * 100;
      }
    }
    p.needsUpdate = true;
    this.snow.position.set(0, 0, 0);

    // fade footprints
    const ops = (this.footMarks as any).opacities as Float32Array;
    let anyFade = false;
    for (let i = 0; i < this.footMax; i++) { if (ops[i] > 0) { ops[i] = Math.max(0, ops[i] - dt * 0.08); anyFade = true; } }
    if (anyFade) (this.footMarks.material as THREE.MeshBasicMaterial).opacity = 0.5; // base; per-instance fade approximated
  }

  // circle-collision against static colliders & wall boxes. Returns corrected position.
  resolve(x: number, z: number, radius: number): [number, number] {
    for (const c of this.colliders) {
      if (c.r <= 0) continue;
      const dx = x - c.x, dz = z - c.z; const d = Math.hypot(dx, dz); const min = c.r + radius;
      if (d < min && d > 0.0001) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
    }
    for (const b of this.wallBoxes) {
      if (x > b.minx - radius && x < b.maxx + radius && z > b.minz - radius && z < b.maxz + radius) {
        // push out along smallest penetration
        const left = x - (b.minx - radius), right = (b.maxx + radius) - x;
        const up = z - (b.minz - radius), down = (b.maxz + radius) - z;
        const m = Math.min(left, right, up, down);
        if (m === left) x = b.minx - radius; else if (m === right) x = b.maxx + radius;
        else if (m === up) z = b.minz - radius; else z = b.maxz + radius;
      }
    }
    // outer bounds
    const R = 70; const d = Math.hypot(x, z); if (d > R) { x = x / d * R; z = z / d * R; }
    return [x, z];
  }

  openGate() {
    // slide the gate bar up & fade
    this.gateBar.position.y += 0.05;
    if (this.gateBar.position.y > 8) { this.gateBar.visible = false; }
    // remove its wall collider once open
    this.wallBoxes = this.wallBoxes.filter(b => !(b.minx === -29 && b.maxx === -27));
  }
}
