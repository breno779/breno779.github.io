// Ashlock — procedural humanoid & creature rigs. Built from primitives, animated in code.
// Guarantees: original design, tiny footprint, never a T-pose, legible top-down silhouette.
import * as THREE from 'three';

export interface Rig {
  root: THREE.Group;
  update: (dt: number, speed: number, t: number) => void;
  parts: Record<string, THREE.Object3D>;
}

function mat(color: number, rough = 0.8, metal = 0.0, emissive = 0x000000, emI = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
}

// ---------- WREN ASHLOCK ----------
// copper curls, teal patched greatcoat, fingerless gloves, mustard scarf, silver tuning fork.
export function buildWren(): Rig {
  const root = new THREE.Group();
  const parts: Record<string, THREE.Object3D> = {};

  const coat = mat(0x2e7a86, 0.8, 0.0, 0x123b42, 0.35); // teal-petrol, slight self-glow for night legibility
  const coatDark = mat(0x215861, 0.85, 0.0, 0x0d2c31, 0.3);
  const skin = mat(0xf0c197, 0.65);
  const copper = mat(0xd87a34, 0.5, 0.1, 0xc85f1e, 0.25); // copper curls, warm glow
  const mustard = mat(0xd8a62e, 0.8);
  const glove = mat(0x3a2e26, 0.9);
  const silver = mat(0xd8dde6, 0.3, 0.95, 0xbfe9ff, 0.25);
  const boot = mat(0x241b16, 0.9);

  // hips / pivot
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);

  // torso (coat) — tapered, reads as a long coat from above
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.55, 4, 10), coat);
  torso.position.y = 0.42; torso.castShadow = true; hips.add(torso);
  // coat skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.5, 12), coatDark);
  skirt.position.y = -0.05; skirt.castShadow = true; hips.add(skirt);
  // patch
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.02), mustard);
  patch.position.set(0.18, 0.4, 0.28); torso.add(patch);

  // scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 8, 16), mustard);
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.72; hips.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.05), mustard);
  scarfTail.position.set(0.12, 0.5, -0.18); hips.add(scarfTail); parts.scarfTail = scarfTail;

  // head + copper curls
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), skin);
  head.position.y = 0.95; head.castShadow = true; hips.add(head); parts.head = head;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), copper);
  hair.scale.set(1, 0.9, 1); hair.position.y = 0.06; head.add(hair);
  for (let i = 0; i < 7; i++) {
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), copper);
    const a = (i / 7) * Math.PI * 2;
    curl.position.set(Math.cos(a) * 0.22, 0.12 + Math.sin(i) * 0.03, Math.sin(a) * 0.22);
    head.add(curl);
  }

  // arms
  function makeArm(side: number) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 0.6, 0); hips.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 8), coat);
    upper.position.y = -0.2; shoulder.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glove);
    hand.position.y = -0.45; shoulder.add(hand);
    return { shoulder, hand };
  }
  const armL = makeArm(-1), armR = makeArm(1);
  parts.armL = armL.shoulder; parts.armR = armR.shoulder;

  // tuning fork in right hand
  const fork = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), silver);
  handle.position.y = -0.09; fork.add(handle);
  const tL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), silver);
  tL.position.set(-0.05, 0.13, 0); fork.add(tL);
  const tR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), silver);
  tR.position.set(0.05, 0.13, 0); fork.add(tR);
  fork.position.set(0, -0.1, 0.05); armR.hand.add(fork); parts.fork = fork;
  // glowing resonance orb between tines
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), mat(0x60e0ff, 0.2, 0, 0x60e0ff, 1.2));
  orb.position.set(0, 0.2, 0); fork.add(orb); parts.orb = orb;

  // legs
  function makeLeg(side: number) {
    const hip = new THREE.Group(); hip.position.set(side * 0.14, 0, 0); hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.4, 4, 8), coatDark);
    thigh.position.y = -0.3; hip.add(thigh);
    const footM = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.26), boot);
    footM.position.set(0, -0.6, 0.04); hip.add(footM);
    return hip;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);
  parts.legL = legL; parts.legR = legR;

  root.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = false; } });

  const update = (dt: number, speed: number, t: number) => {
    const walk = Math.min(1, speed / 3.2);
    const swing = Math.sin(t * 10) * 0.6 * walk;
    legL.rotation.x = swing; legR.rotation.x = -swing;
    armL.shoulder.rotation.x = -swing * 0.7; armR.shoulder.rotation.x = swing * 0.4;
    hips.position.y = 0.95 + Math.abs(Math.sin(t * 10)) * 0.04 * walk;
    head.rotation.z = Math.sin(t * 2) * 0.03;
    (parts.orb as THREE.Mesh).scale.setScalar(1 + Math.sin(t * 6) * 0.12);
    scarfTail.rotation.x = -0.3 - swing * 0.5 - walk * 0.3;
  };
  return { root, update, parts };
}

// ---------- TOWNSFOLK / STUDENTS / STAFF ----------
// Original procedural humanoids that populate Hollowmere. Legible from above, never a T-pose.
export interface NPCOpts {
  coat: number; trim?: number; skin?: number; hair?: number;
  hat?: 'none' | 'cap' | 'wide' | 'hood'; scarf?: number; height?: number; staff?: boolean;
}
export function buildNPC(o: NPCOpts): Rig {
  const root = new THREE.Group();
  const parts: Record<string, THREE.Object3D> = {};
  const coat = mat(o.coat, 0.85, 0, o.coat, 0.18);
  const coatDark = mat(o.trim ?? 0x2a2a2a, 0.9);
  const skin = mat(o.skin ?? 0xe6b48a, 0.7);
  const hairM = mat(o.hair ?? 0x2a1c14, 0.85);
  const h = o.height ?? 1;

  const hips = new THREE.Group(); hips.position.y = 0.92 * h; root.add(hips);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3 * h, 0.52 * h, 4, 10), coat);
  torso.position.y = 0.4 * h; torso.castShadow = true; hips.add(torso);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * h, 0.44 * h, 0.55 * h, 12), coatDark);
  skirt.position.y = -0.08 * h; skirt.castShadow = true; hips.add(skirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * h, 14, 12), skin);
  head.position.y = 0.95 * h; head.castShadow = true; hips.add(head); parts.head = head;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.22 * h, 12, 10), hairM);
  hair.scale.set(1, 0.82, 1); hair.position.y = 0.06 * h; head.add(hair);

  if (o.scarf !== undefined) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19 * h, 0.07 * h, 8, 14), mat(o.scarf, 0.85));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.72 * h; hips.add(scarf);
  }
  const hat = o.hat ?? 'none';
  if (hat === 'wide') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * h, 0.34 * h, 0.04 * h, 14), coatDark); brim.position.y = 1.12 * h; hips.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22 * h, 0.4 * h, 12), coatDark); cone.position.y = 1.32 * h; hips.add(cone);
  } else if (hat === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22 * h, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(o.trim ?? 0x3a3a3a, 0.85)); cap.position.y = 1.08 * h; hips.add(cap);
  } else if (hat === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.27 * h, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), coat); hood.position.y = 1.02 * h; hips.add(hood);
  }

  // arms
  function makeArm(side: number) {
    const sh = new THREE.Group(); sh.position.set(side * 0.33 * h, 0.58 * h, 0); hips.add(sh);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1 * h, 0.32 * h, 4, 8), coat); upper.position.y = -0.2 * h; sh.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09 * h, 8, 8), skin); hand.position.y = -0.46 * h; sh.add(hand);
    return { sh, hand };
  }
  const armL = makeArm(-1), armR = makeArm(1);
  parts.armL = armL.sh; parts.armR = armR.sh;
  if (o.staff) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * h, 0.03 * h, 1.7 * h, 6), mat(0x6a4a2a, 0.9));
    st.position.set(0, -0.3 * h, 0.05); armR.hand.add(st);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1 * h, 10, 10), mat(0x9fe0ff, 0.2, 0.2, 0x4fa0ff, 0.8));
    knob.position.set(0, 0.55 * h, 0.05); armR.hand.add(knob);
  }
  // legs
  function makeLeg(side: number) {
    const hip = new THREE.Group(); hip.position.set(side * 0.13 * h, 0, 0); hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11 * h, 0.4 * h, 4, 8), coatDark); thigh.position.y = -0.32 * h; hip.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15 * h, 0.12 * h, 0.26 * h), mat(0x241b16, 0.9)); foot.position.set(0, -0.62 * h, 0.04); hip.add(foot);
    return hip;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  root.traverse(m => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).castShadow = true; });

  const update = (dt: number, speed: number, t: number) => {
    const walk = Math.min(1, speed / 2.2);
    const swing = Math.sin(t * 8) * 0.5 * walk;
    legL.rotation.x = swing; legR.rotation.x = -swing;
    armL.sh.rotation.x = -swing * 0.6; armR.sh.rotation.x = swing * 0.6;
    // idle breathing + subtle sway
    hips.position.y = 0.92 * h + Math.abs(Math.sin(t * 8)) * 0.035 * walk + Math.sin(t * 1.5) * 0.012;
    head.rotation.y = Math.sin(t * 0.7) * 0.25 * (1 - walk);
    torso.rotation.z = Math.sin(t * 1.3) * 0.02;
  };
  return { root, update, parts };
}

// ---------- ENEMIES ----------
export type EnemyKind = 'rimewisp' | 'husk' | 'wraith' | 'choirmaster';

export function buildEnemy(kind: EnemyKind): Rig {
  const root = new THREE.Group();
  const parts: Record<string, THREE.Object3D> = {};
  let update: (dt: number, speed: number, t: number) => void = () => {};

  if (kind === 'rimewisp') {
    // small floating frost mote with icy shards — swarmer
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), mat(0xafe4ff, 0.2, 0.3, 0x5fb8ff, 0.9));
    body.position.y = 0.6; root.add(body); parts.body = body;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mat(0xffffff, 0.1, 0, 0xffffff, 1.5));
    core.position.y = 0.6; root.add(core);
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 5), mat(0xd8f4ff, 0.2, 0.4, 0x7fd0ff, 0.6));
      const a = (i / 4) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3);
      shard.rotation.z = a; root.add(shard);
    }
    update = (dt, speed, t) => {
      body.rotation.y += dt * 2; body.rotation.x += dt * 1.3;
      root.children.forEach((c, i) => { if (i > 1) c.position.y = 0.6 + Math.sin(t * 4 + i) * 0.1; });
    };
  } else if (kind === 'husk') {
    // slow armoured snowbound husk — heavy melee
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.7, 4, 10), mat(0x6b6f78, 0.9, 0.1));
    body.position.y = 0.9; root.add(body); parts.body = body;
    const ice = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mat(0xbfe0ff, 0.3, 0.2, 0x4f9fdf, 0.3));
    ice.position.y = 0.95; ice.scale.set(1, 1.2, 1); root.add(ice);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), mat(0x4a4e55, 0.9));
    head.position.y = 1.55; root.add(head); parts.head = head;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0xff5a3c, 0.2, 0, 0xff5a3c, 2));
    eye.position.set(0, 1.55, 0.22); root.add(eye);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.5, 4, 8), mat(0x5a5e66, 0.9));
    armL.position.set(-0.55, 1.0, 0); root.add(armL); parts.armL = armL;
    const armR = armL.clone(); armR.position.x = 0.55; root.add(armR); parts.armR = armR;
    update = (dt, speed, t) => {
      const w = Math.min(1, speed / 1.5);
      armL.rotation.x = Math.sin(t * 4) * 0.4 * w; armR.rotation.x = -Math.sin(t * 4) * 0.4 * w;
      body.position.y = 0.9 + Math.abs(Math.sin(t * 4)) * 0.03 * w;
    };
  } else if (kind === 'wraith') {
    // carol-wraith — floating ranged caster, tattered robe, hollow hood
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 10, 1, true), mat(0x3a2b4a, 0.9));
    robe.position.y = 0.8; robe.material.side = THREE.DoubleSide; root.add(robe); parts.body = robe;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(0x241a30, 0.95));
    hood.position.y = 1.5; root.add(hood);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x000000, 1, 0, 0x9b6bff, 0.6));
    face.position.y = 1.42; root.add(face); parts.face = face;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mat(0xc9a4ff, 0.2, 0, 0xc9a4ff, 2.5));
    eyeL.position.set(-0.06, 1.44, 0.14); root.add(eyeL);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.06; root.add(eyeR);
    update = (dt, speed, t) => {
      root.position.y = Math.sin(t * 2) * 0.12;
      robe.rotation.y += dt * 0.5;
      (face as THREE.Mesh).scale.setScalar(1 + Math.sin(t * 3) * 0.08);
    };
  } else { // choirmaster boss
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 12, 1, true), mat(0x1a1430, 0.9, 0.1, 0x2a1a5a, 0.1));
    robe.position.y = 1.3; robe.material.side = THREE.DoubleSide; root.add(robe); parts.body = robe;
    const shoulders = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 8, 20), mat(0xb89a4a, 0.5, 0.6));
    shoulders.rotation.x = Math.PI / 2; shoulders.position.y = 2.1; root.add(shoulders);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(0x0e0a1c, 0.95));
    hood.position.y = 2.5; root.add(hood);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(0x000000, 1, 0, 0xff3a6a, 0.8));
    face.position.y = 2.38; root.add(face); parts.face = face;
    // conductor's baton
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.01, 0.9, 6), mat(0xe8e8f0, 0.2, 0.9, 0xffffff, 0.4));
    baton.position.set(0.8, 1.8, 0.2); baton.rotation.z = -0.6; root.add(baton); parts.baton = baton;
    // orbiting discord notes
    const notes: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const n = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mat(0xff3a6a, 0.3, 0.2, 0xff3a6a, 1.2));
      root.add(n); notes.push(n);
    }
    update = (dt, speed, t) => {
      notes.forEach((n, i) => {
        const a = t * 1.5 + (i / 5) * Math.PI * 2;
        n.position.set(Math.cos(a) * 1.2, 2.0 + Math.sin(t * 2 + i) * 0.3, Math.sin(a) * 1.2);
        n.rotation.y += dt * 3;
      });
      (face as THREE.Mesh).scale.setScalar(1 + Math.sin(t * 4) * 0.1);
      robe.rotation.y += dt * 0.3;
    };
  }

  root.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });

  // threat ring under enemy — keeps foes legible in the dark (original telegraph motif)
  const ringColor = kind === 'rimewisp' ? 0x7fd0ff : kind === 'wraith' ? 0xc070ff : kind === 'husk' ? 0xff8a4a : 0xff3a6a;
  const ringR = kind === 'choirmaster' ? 1.6 : kind === 'husk' ? 0.95 : 0.6;
  const ring = new THREE.Mesh(new THREE.RingGeometry(ringR * 0.8, ringR, 24),
    new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.renderOrder = 2;
  root.add(ring); parts.ring = ring;

  return { root, update, parts };
}
