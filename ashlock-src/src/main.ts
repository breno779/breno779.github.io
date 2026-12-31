// Ashlock: The Winter Term — main orchestrator.
import * as THREE from 'three';
import './style.css';
import { HUD, Settings } from './hud';
import { World } from './world';
import { buildWren, buildNPC, NPCOpts } from './characters';
import { SpellSystem, Particles, NOTES } from './magic';
import { Enemy } from './enemies';
import { audio } from './audio';
import { t, setLang } from './i18n';

const settings: Settings = { lang: 'pt', quality: 'high', music: 0.55, sfx: 0.8, subs: true };
try {
  const saved = JSON.parse(localStorage.getItem('ashlock-settings') || 'null');
  if (saved) Object.assign(settings, saved);
} catch {}
setLang(settings.lang);

const hud = new HUD(settings);

// ---------------- Renderer / Scene / Camera ----------------
const renderer = new THREE.WebGLRenderer({ antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = settings.quality !== 'low';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function applyPixelRatio() {
  const cap = settings.quality === 'low' ? 1 : settings.quality === 'medium' ? 1.4 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio, cap));
}
applyPixelRatio();
document.getElementById('app')!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 500);
// Diablo-style top-down: above and behind, looking down at ~55°
const CAM_OFF = new THREE.Vector3(0, 19.5, 14);
const camTarget = new THREE.Vector3();

// Optional bloom (high quality only)
let composer: any = null;
async function setupBloom() {
  if (settings.quality !== 'high') { composer = null; return; }
  try {
    const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
    const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
    const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');
    const { OutputPass } = await import('three/addons/postprocessing/OutputPass.js');
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.7, 0.85);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
  } catch (e) { console.warn('bloom unavailable', e); composer = null; }
}

// Lightweight image-based lighting: a sky-gradient env map gives ice/metal subtle reflections.
function setupEnvironment() {
  if (settings.quality === 'low') return;
  try {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, '#9fc2e8'); grd.addColorStop(0.5, '#cfe0f0'); grd.addColorStop(1, '#5a6472');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 64);
    // a faint warm sun blob
    const sg = g.createRadialGradient(40, 20, 0, 40, 20, 24); sg.addColorStop(0, 'rgba(255,240,210,0.9)'); sg.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = sg; g.fillRect(0, 0, 128, 64);
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader();
    const env = pmrem.fromEquirectangular(tex).texture;
    scene.environment = env;
    tex.dispose(); pmrem.dispose();
  } catch (e) { console.warn('env map unavailable', e); }
}

// ---------------- Game State ----------------
let world: World;
let wren: ReturnType<typeof buildWren>;
let particles: Particles;
let spells: SpellSystem;
const enemies: Enemy[] = [];
interface EProj { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; dmg: number; }
const enemyProjectiles: EProj[] = [];
interface Mote { mesh: THREE.Mesh; kind: 'res' | 'hp'; bob: number; }
const motes: Mote[] = [];
function dropMote(pos: THREE.Vector3, kind: 'res' | 'hp') {
  const color = kind === 'hp' ? 0xff6a8a : 0x7fe0ff;
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.2 }));
  mesh.position.copy(pos).setY(0.6);
  const l = new THREE.PointLight(color, 0.8, 4, 2); mesh.add(l);
  scene.add(mesh);
  motes.push({ mesh, kind, bob: Math.random() * 6 });
}

const player = {
  pos: new THREE.Vector3(0, 0, 6),
  vel: new THREE.Vector3(),
  hp: 100, maxHp: 100,
  res: 100, maxRes: 100,
  note: 0,
  radius: 0.5,
  speed: 6.2,
  cd: [0, 0, 0, 0],
  dashCd: 0,
  dashTime: 0,
  invuln: 0,
  shield: 0,
  facing: new THREE.Vector3(0, 0, 1),
  footTimer: 0,
  alive: true,
};

let mode: 'menu' | 'intro' | 'playing' | 'paused' | 'dead' | 'win' = 'menu';
let introActive = false;
const introTarget = new THREE.Vector3(0, 0, -13);
let gameTime = 0;
let questStage = 0;
let aimPoint = new THREE.Vector3(0, 0.9, 10);
let bossRef: Enemy | null = null;
let prevNight = false;
let shake = 0;
let aimReticle: THREE.Group;
function addShake(a: number) { shake = Math.min(1.2, shake + a); }
let bossAddTimer = 0;
let bossPhase = 0;
// boss telegraphed slam
let slamMesh: THREE.Mesh | null = null;
let slamTimer = 0;      // >0 while telegraphing
let slamCd = 4;
let slamPos = new THREE.Vector3();
const SLAM_R = 3.6;
function ensureSlam() {
  if (slamMesh) return;
  slamMesh = new THREE.Mesh(new THREE.RingGeometry(SLAM_R * 0.9, SLAM_R, 36),
    new THREE.MeshBasicMaterial({ color: 0xff3a6a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  slamMesh.rotation.x = -Math.PI / 2; slamMesh.position.y = 0.08; scene.add(slamMesh);
}
function updateBossSlam(dt: number) {
  if (!bossRef || !bossRef.alive) { if (slamMesh) (slamMesh.material as THREE.MeshBasicMaterial).opacity = 0; return; }
  ensureSlam();
  if (slamTimer > 0) {
    slamTimer -= dt;
    const fill = 1 - slamTimer / (bossPhase ? 0.8 : 1.1);
    (slamMesh!.material as THREE.MeshBasicMaterial).opacity = 0.25 + fill * 0.5;
    slamMesh!.scale.setScalar(0.4 + fill * 0.6);
    // inner filling disc effect via particles
    if (Math.random() < 0.5) particles.spawn(slamPos.x + (Math.random() - 0.5) * 6, 0.2, slamPos.z + (Math.random() - 0.5) * 6, new THREE.Color(0xff5a6a), 1, 1, 0.3, 0.2, 0.3);
    if (slamTimer <= 0) {
      // detonate
      (slamMesh!.material as THREE.MeshBasicMaterial).opacity = 0;
      spells.impactBurst(slamPos.clone().setY(0.6), 0xff3a6a, true);
      particles.spawn(slamPos.x, 0.3, slamPos.z, new THREE.Color(0xff3a6a), 50, 11, 0.5, 0.45, 0.8);
      addShake(0.8);
      if (player.pos.distanceTo(slamPos) < SLAM_R + player.radius) damagePlayer(bossPhase ? 26 : 20);
      slamCd = bossPhase ? 3.5 : 5;
    }
  } else {
    slamCd -= dt;
    const d = bossRef.pos.distanceTo(player.pos);
    if (slamCd <= 0 && d < 12) {
      slamTimer = bossPhase ? 0.8 : 1.1;
      slamPos.copy(player.pos);
      slamMesh!.position.set(slamPos.x, 0.08, slamPos.z);
      audio.cast(1);
    }
  }
}

// ---------------- Input ----------------
const keys: Record<string, boolean> = {};
const mouse = new THREE.Vector2();
let mouseDown = false;
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (mode !== 'playing' && mode !== 'paused') return;
  if (e.code === 'Escape') togglePause();
  if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    const n = parseInt(e.code.slice(5)) - 1; selectNote(n);
  }
  if (e.code === 'Space') tryDash();
  if (e.code === 'KeyE') tryInteract();
});
addEventListener('keyup', e => { keys[e.code] = false; });
renderer.domElement.addEventListener('mousemove', e => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
});
renderer.domElement.addEventListener('mousedown', e => { if (e.button === 0) mouseDown = true; audio.resume(); });
addEventListener('mouseup', () => { mouseDown = false; });
// touch: move toward touch, cast on tap
let touchAim: THREE.Vector2 | null = null;
renderer.domElement.addEventListener('touchstart', e => { audio.resume(); mouseDown = true; updateTouch(e); }, { passive: false });
renderer.domElement.addEventListener('touchmove', e => { updateTouch(e); e.preventDefault(); }, { passive: false });
renderer.domElement.addEventListener('touchend', () => { mouseDown = false; touchAim = null; });
function updateTouch(e: TouchEvent) {
  const tc = e.touches[0]; if (!tc) return;
  mouse.x = (tc.clientX / innerWidth) * 2 - 1; mouse.y = -(tc.clientY / innerHeight) * 2 + 1;
  touchAim = new THREE.Vector2(mouse.x, mouse.y);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
});

function selectNote(n: number) {
  if (n < 0 || n > 3) return;
  player.note = n; hud.setNote(n); audio.ui();
  if (wren?.parts?.orb) {
    const m = (wren.parts.orb as THREE.Mesh).material as THREE.MeshStandardMaterial;
    m.color.setHex(NOTES[n].color); m.emissive.setHex(NOTES[n].color);
  }
  if (n === 1 && !flags.taughtCombo) { hud.subtitle(t('tutorial_combo')); }
}

// ---------------- HUD wiring ----------------
hud.onStart = () => { resetGame(); clearSave(); startGame(false); };
hud.onContinue = () => { resumeRun(); };
hud.onPickNote = (i) => { if (mode === 'playing') selectNote(i); };
hud.onResume = () => { if (mode === 'paused') togglePause(); };
hud.onRestart = () => { resumeRun(); };
hud.onSettingsChange = s => {
  localStorage.setItem('ashlock-settings', JSON.stringify(s));
  audio.setMusicVol(s.music); audio.setSfxVol(s.sfx);
  applyPixelRatio();
  renderer.shadowMap.enabled = s.quality !== 'low';
  if (world) world.quality = s.quality;
};

// ---------------- Boot / Loading ----------------
const flags = { taughtCast: false, taughtCombo: false, firstKill: false };

async function buildGameWorld(progress: (p: number) => void) {
  progress(0.1);
  world = new World(scene, settings.quality);
  progress(0.5);
  wren = buildWren();
  wren.root.position.copy(player.pos);
  scene.add(wren.root);
  // soft point light following player so Wren is legible in the dark
  const halo = new THREE.PointLight(0xcfeaff, 1.3, 13, 2);
  halo.position.set(0, 3.0, 0); wren.root.add(halo);
  // Aim reticle on the ground (follows the cursor) — clarifies where casts go
  const retMat = new THREE.MeshBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  aimReticle = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 20), retMat); r1.rotation.x = -Math.PI / 2;
  const r2 = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.14, 12), retMat); r2.rotation.x = -Math.PI / 2;
  aimReticle.add(r1); aimReticle.add(r2); aimReticle.position.y = 0.07; scene.add(aimReticle);
  // Diablo-style glowing selection ring under the player (marks Wren, aids legibility)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.5, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 28), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.renderOrder = 2;
  wren.root.add(ring);
  (wren.parts as any).ring = ring;
  progress(0.7);
  particles = new Particles(scene, settings.quality === 'low' ? 800 : 1600);
  spells = new SpellSystem(scene, particles);
  setupEnvironment();
  makeBeacon();
  makeRelic();
  makeNPCs();
  makeShards();
  progress(1);
  // bloom compiled off the critical path — game is playable instantly; bloom fades in after
  setupBloom();
}

async function bootWorld() {
  hud.showLoading();
  audio.init(); audio.setMusicVol(settings.music); audio.setSfxVol(settings.sfx);
  if (!world) {
    await new Promise(r => setTimeout(r, 60));
    await buildGameWorld(p => hud.setProgress(p));
    await new Promise(r => setTimeout(r, 150));
  }
  hud.hideLoading();
}
const TIP = () => [t('ctrl_move'), t('ctrl_cast'), t('ctrl_switch'), t('ctrl_dash'), t('ctrl_interact')].join('<br>');

async function startGame(skipIntro = false) {
  await bootWorld();
  audio.startMusic();
  if (skipIntro) {
    hud.showHUD(); mode = 'playing';
    hud.setTip(TIP());
    if (questStage === 0) beginQuest1();
    return;
  }
  mode = 'intro';
  playIntro(() => {
    hud.showHUD(); mode = 'playing';
    hud.setTip(TIP());
    beginQuest1();
    saveGame();
  });
}

// --- Opening cinematic: establish the castle & premise, then hand control to the player ---
function playIntro(onDone: () => void) {
  const L = settings.lang === 'pt';
  introActive = true;
  introTarget.set(0, 0, -13); camTarget.set(0, 0, -13);
  const cards: [string, string, number][] = [
    [L ? 'Hollowmere' : 'Hollowmere', L ? 'O Trimestre de Inverno' : 'The Winter Term', 3.4],
    ['', L ? 'Todo inverno, Hollowmere afina o frio para dormir. Neste, algo recusou a canção de ninar.'
         : 'Each winter, Hollowmere tunes the cold to sleep. This one, something refused the lullaby.', 4.8],
    ['', L ? 'Parou de nevar só lá dentro. E o sino bate sozinho às três da manhã.'
         : 'It stopped snowing only within its walls. And the bell tolls itself at three in the morning.', 4.8],
    ['', L ? 'Você é Wren Ashlock. Um diapasão de prata na mão. Cada nota, uma magia. Comece a afinar.'
         : 'You are Wren Ashlock. A silver fork in hand. Each note, a spell. Begin to tune.', 4.8],
  ];
  let acc = 0;
  for (const c of cards) {
    const delay = acc;
    setTimeout(() => { if (introActive) hud.storyCard(c[1], c[0], c[2] - 0.2); }, delay * 1000);
    acc += c[2];
  }
  // glide the camera down from the castle to the hero near the end
  setTimeout(() => { if (introActive) introTarget.copy(player.pos); }, (acc - 1.8) * 1000);
  setTimeout(() => { introActive = false; hud.hideStoryCard(); onDone(); }, acc * 1000);
}

// Provost narration — the mentor's voice frames each chapter
function mentorSay(pt: string, en: string, dur = 5) {
  hud.subtitle((settings.lang === 'pt' ? 'Reitor Thistlewood — ' : 'Provost Thistlewood — ') + (settings.lang === 'pt' ? pt : en), dur);
}

function resetGame() {
  if (!world) return; // nothing to reset before the first boot
  enemies.forEach(e => e.dispose(scene)); enemies.length = 0;
  enemyProjectiles.forEach(p => scene.remove(p.mesh)); enemyProjectiles.length = 0;
  motes.forEach(m => scene.remove(m.mesh)); motes.length = 0;
  spells.projectiles.forEach(p => scene.remove(p.mesh)); spells.projectiles.length = 0;
  player.maxHp = 100; player.maxRes = 100;
  player.hp = player.maxHp; player.res = player.maxRes; player.pos.set(0, 0, 6);
  player.note = 0; player.dashCd = 0; player.invuln = 0; player.shield = 0; player.alive = true;
  questStage = 0; bossRef = null;
  world.braziers.forEach(b => { b.lit = false; (b.flame.material as THREE.MeshBasicMaterial).opacity = 0; b.light.intensity = 0; });
  world.gateBar.visible = true; world.gateBar.position.y = 2.8;
  flags.firstKill = false;
  if (relicTaken) { relicTaken = false; makeRelic(); }
  nightSpawnCd = 8; nightWarned = false; brazierTick = 0; tipFaded = false; gameTime = 0;
  // restore any collected shards
  if (shards.some(s => s.taken)) { shards.forEach(s => scene.remove(s.mesh)); shards.length = 0; secretsFound = 0; makeShards(); }
  hud.boss(null); hud.setNote(0);
  wren.root.position.copy(player.pos);
}

function togglePause() {
  if (mode === 'playing') { mode = 'paused'; hud.showPause(); audio.stopMusic(); }
  else if (mode === 'paused') { mode = 'playing'; hud.hidePause(); audio.startMusic(); }
}

// ---------------- Save / Load (localStorage checkpoint) ----------------
const SAVE_KEY = 'ashlock-save';
let saveChapter = 0; // 1..4 — the re-armable chapter the player has reached
function hasSave(): boolean { return !!localStorage.getItem(SAVE_KEY); }
function saveGame() {
  if (saveChapter < 1 || !world) return;
  const data = {
    v: 1, chapter: saveChapter,
    maxHp: player.maxHp, maxRes: player.maxRes,
    relicTaken, secrets: secretsFound,
    shards: shards.map(s => s.taken),
    time: world.timeOfDay,
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); hud.showContinue(true); } catch { /* storage full/blocked */ }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } saveChapter = 0; hud.showContinue(false); }
function loadGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  resetGame();
  let d: any = null; try { d = raw ? JSON.parse(raw) : null; } catch { d = null; }
  if (!d) { saveChapter = 1; beginQuest1(); return; }
  player.maxHp = d.maxHp || 100; player.maxRes = d.maxRes || 100;
  player.hp = player.maxHp; player.res = player.maxRes;
  if (d.relicTaken) { relicTaken = true; const g = relic && (relic as any)._group; if (g) scene.remove(g); }
  if (Array.isArray(d.shards)) {
    secretsFound = d.secrets || 0;
    d.shards.forEach((taken: boolean, i: number) => { if (taken && shards[i]) { shards[i].taken = true; scene.remove(shards[i].mesh); } });
  }
  if (typeof d.time === 'number') world.timeOfDay = d.time;
  const ch = Math.min(4, Math.max(1, d.chapter || 1));
  saveChapter = ch;
  if (ch >= 3) world.braziers.forEach(b => { if (!b.lit) world.lightBrazier(b); });
  if (ch === 1) beginQuest1();
  else if (ch === 2) beginQuest2();
  else if (ch === 3) beginQuest3();
  else beginQuest4();
  hud.toast(settings.lang === 'pt' ? 'Progresso restaurado' : 'Progress restored', false, 2.4);
}

// Shared entry used by Continue and by retry-after-death: resume from the saved checkpoint
async function resumeRun() {
  await bootWorld();
  if (hasSave()) loadGame();
  else { resetGame(); saveChapter = 1; beginQuest1(); saveGame(); }
  audio.startMusic();
  hud.showHUD(); mode = 'playing';
  hud.setTip(TIP());
}

// ---------------- Quests ----------------
function beginQuest1() {
  questStage = 1; saveChapter = 1;
  hud.setQuest(t('q1_name'), t('q1_obj', { n: 6 }));
  hud.subtitle(t('tutorial_cast'), 4);
  mentorSay('Fiapos-de-geada no pátio. Comece por eles — e tente não cair de cara na fonte.',
            'Frost-lint in the courtyard. Start with those — and try not to fall in the fountain.', 6);
  spawnWave('rimewisp', 6, new THREE.Vector3(0, 0, -4), 8);
  saveGame();
}
function beginQuest2() {
  questStage = 2; saveChapter = 2;
  hud.setQuest(t('q2_name'), t('q2_obj', { n: world.braziers.length }));
  hud.subtitle(t('hint_brazier'), 4);
  hud.toast(t('beat_brazier'));
  mentorSay('As braseiras do claustro guardam o calor da escola. Reacenda-as, ou nada lá embaixo vai dormir.',
            'The cloister braziers hold the school\u2019s warmth. Relight them, or nothing below will sleep.', 6);
  saveGame();
}
function beginQuest3() {
  questStage = 3; saveChapter = 3;
  hud.setQuest(t('q3_name'), t('q3_obj'));
  hud.toast(t('beat_allbrazier'), false, 3);
  hud.storyCard(settings.lang === 'pt'
    ? 'O portão cede. Abaixo do castelo, uma voz afinada de forma errada chama pelo seu nome.'
    : 'The gate yields. Beneath the castle, a wrongly-tuned voice calls your name.',
    settings.lang === 'pt' ? 'Capítulo II — A Cripta' : 'Chapter II — The Crypt', 4.6);
  world.openGate();
  ensureCryptSeal();
  cryptSealActive = true;
  saveGame();
}
function beginQuest3Fight() {
  hud.subtitle(t('beat_crypt'), 4);
  cryptSealActive = false;
  // spawn around the seal in the open north courtyard (no wall boxes here -> no AI stalls)
  const c = new THREE.Vector3(0, 0, -20);
  spawnWave('rimewisp', 5, c, 4.5);
  spawnEnemy('husk', c.clone().add(new THREE.Vector3(2, 0, 1)));
  spawnEnemy('wraith', c.clone().add(new THREE.Vector3(-3, 0, 2)));
  spawnEnemy('wraith', c.clone().add(new THREE.Vector3(3, 0, -2)));
  questStage = 3.5 as any;
}
function beginQuest4() {
  questStage = 4; saveChapter = 4;
  hud.setQuest(t('q4_name'), t('q4_obj'));
  hud.toast(t('beat_miniboss'), false, 3);
  // heal reward
  player.hp = Math.min(player.maxHp, player.hp + 40);
  hud.storyCard(settings.lang === 'pt'
    ? 'Ele foi reitor, há muitos invernos. Agora rege um coro que ninguém pediu. Silencie-o.'
    : 'He was Provost, many winters ago. Now he conducts a choir no one asked for. Silence him.',
    settings.lang === 'pt' ? 'Capítulo III — O Mestre do Coro' : 'Chapter III — The Choirmaster', 4.6);
  // Choirmaster descends from the tower into the open courtyard (reachable, no AI stalls)
  bossPhase = 0; bossAddTimer = 5; slamCd = 4; slamTimer = 0;
  bossRef = spawnEnemy('choirmaster', new THREE.Vector3(12, 0, -12));
  hud.subtitle(t('beat_boss'), 5);
  audio.bell();
  saveGame();
}

let cryptSealActive = false;
let cryptSeal: THREE.Mesh | null = null;

// --- Objective beacon (a soft vertical light pillar at the current goal) ---
let beacon: THREE.Mesh;
function makeBeacon() {
  const geo = new THREE.CylinderGeometry(0.25, 0.6, 14, 10, 1, true);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  beacon = new THREE.Mesh(geo, mat); beacon.position.y = 7; beacon.visible = false; scene.add(beacon);
}
function objectivePos(): THREE.Vector3 | null {
  if (questStage === 2) {
    let best: THREE.Vector3 | null = null, bd = 1e9;
    for (const b of world.braziers) if (!b.lit) { const d = b.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = b.pos; } }
    return best;
  }
  if (questStage === 3 && cryptSeal) return new THREE.Vector3(cryptSeal.position.x, 0, cryptSeal.position.z);
  if (questStage === 4 && bossRef && bossRef.alive) return bossRef.pos;
  return null;
}
function updateBeacon(dt: number) {
  if (!beacon) return;
  const p = objectivePos();
  if (p) {
    beacon.visible = true;
    beacon.position.set(p.x, 7, p.z);
    (beacon.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(gameTime * 2.5) * 0.08;
    const col = questStage === 4 ? 0xff5a6a : questStage === 3 ? 0xc9a4ff : 0xffd88a;
    (beacon.material as THREE.MeshBasicMaterial).color.setHex(col);
  } else beacon.visible = false;
}

// --- Lore shards: hidden story fragments rewarding exploration ---
interface Shard { mesh: THREE.Mesh; pos: THREE.Vector3; taken: boolean; pt: [string, string]; }
const shards: Shard[] = [];
let secretsFound = 0;
const SHARD_DATA: { pos: [number, number]; pt: string; en: string }[] = [
  { pos: [30, 10], pt: 'Diário, pág. 3: "O sino parou às 3h07. Ninguém o tocou. Ele parou sozinho."', en: 'Diary, p.3: "The bell stopped at 3:07. No one rang it. It stopped on its own."' },
  { pos: [-22, 17], pt: 'Bilhete no claustro: "Se a prata esfriar, não cante. Ela ouve."', en: 'Cloister note: "If the silver goes cold, do not sing. It listens."' },
  { pos: [10, -42], pt: 'Margem de um livro: "Hollowmere afina os seus. O que desafina, ela guarda."', en: 'Book margin: "Hollowmere tunes its own. What falls out of tune, it keeps."' },
];
function makeShards() {
  for (const d of SHARD_DATA) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0xbfa0ff, emissive: 0x8a5fff, emissiveIntensity: 1.3, roughness: 0.2 }));
    m.position.set(d.pos[0], 0.9, d.pos[1]);
    const l = new THREE.PointLight(0xa080ff, 0.6, 5, 2); l.position.y = 0; m.add(l);
    scene.add(m);
    shards.push({ mesh: m, pos: new THREE.Vector3(d.pos[0], 0, d.pos[1]), taken: false, pt: [d.pt, d.en] });
  }
}
function updateShards(dt: number) {
  for (const s of shards) {
    if (s.taken) continue;
    s.mesh.rotation.y += dt * 2; s.mesh.rotation.x += dt * 1.3;
    s.mesh.position.y = 0.9 + Math.sin(gameTime * 2 + s.pos.x) * 0.12;
    if (player.pos.distanceTo(s.pos) < 1.8) {
      s.taken = true; secretsFound++;
      audio.pickup(); spells.impactBurst(s.pos.clone().setY(1), 0xbfa0ff, true);
      hud.subtitle(s.pt[settings.lang === 'pt' ? 0 : 1], 6);
      hud.toast((settings.lang === 'pt' ? '✦ Fragmento de memória ' : '✦ Memory shard ') + secretsFound + '/' + shards.length, true, 2.5);
      scene.remove(s.mesh);
      saveGame();
    }
  }
}

// --- Townsfolk of Hollowmere: a populated courtyard of students & staff ---
interface NPCDef { name: [string, string]; opts: NPCOpts; home: [number, number]; wander: number; mentor?: boolean; mark: number; lines: [string, string][]; }
interface LiveNPC { def: NPCDef; rig: ReturnType<typeof buildNPC>; pos: THREE.Vector3; home: THREE.Vector3; target: THREE.Vector3; wait: number; talkCd: number; line: number; markMesh: THREE.Mesh; }
const npcs: LiveNPC[] = [];
let provost: LiveNPC | null = null;

const NPC_DEFS: NPCDef[] = [
  { name: ['Reitor Thistlewood', 'Provost Thistlewood'], mentor: true, mark: 0xffd36a, wander: 0, home: [5, 9],
    opts: { coat: 0x243f6b, trim: 0x16284a, hair: 0xbfc6d0, hat: 'wide', staff: true, scarf: 0xd8a62e, height: 1.08 },
    lines: [
      ['— Wren Ashlock. Chegou no inverno em que o castelo decidiu desafinar. Que sorte a sua.',
       '— Wren Ashlock. You arrive the winter the castle decided to fall out of tune. Lucky you.'],
      ['— Ouça: o que canta lá embaixo não é aluno, nem professor. Afine-o, ou ele afina você.',
       '— Listen: what sings below is neither student nor staff. Tune it, or it tunes you.'],
      ['— O diapasão era do meu antecessor. Ele também "só ia dar uma olhada".',
       '— The fork belonged to my predecessor. He too was "only going to take a look".'],
    ] },
  { name: ['Pip Marrowby', 'Pip Marrowby'], mark: 0x9fe08a, wander: 1.6, home: [8, 5],
    opts: { coat: 0x4a6b3a, trim: 0x3a5530, hair: 0x241812, hat: 'cap' },
    lines: [
      ['— Pip Marrowby. Primeiro ano também. Esse diapasão é de família?',
       '— Pip Marrowby. First year too. Is that fork a family thing?'],
      ['— Dizem que as braseiras do claustro não acendem há anos. Estranho, né?',
       '— They say the cloister braziers have not lit in years. Odd, right?'],
      ['— Se achar algo brilhante atrás da torre… não conta pra ninguém. Sério.',
       '— If you find something shiny behind the tower… tell no one. Really.'],
    ] },
  { name: ['Odette Vane', 'Odette Vane'], mark: 0xc79bff, wander: 1.2, home: [-8, 9],
    opts: { coat: 0x6a3a6b, trim: 0x47264a, hair: 0x120a1a, scarf: 0xcf9aff, height: 1.03 },
    lines: [
      ['— Terceiro ano. Já vi três "trimestres amaldiçoados". Este é o mais pontual.',
       '— Third year. I have seen three "cursed terms". This one is the most punctual.'],
      ['— Um conselho: a nota certa é a que o inimigo não aguenta. Varie.',
       '— Some advice: the right note is the one the enemy cannot stand. Vary them.'],
    ] },
  { name: ['Bram Kettle', 'Bram Kettle'], mark: 0xffb07a, wander: 0.8, home: [-5, 13],
    opts: { coat: 0x7a5a2a, trim: 0x55401c, hair: 0x3a2a18, hat: 'cap', scarf: 0xd0c0a0 },
    lines: [
      ['— Você vai MESMO descer na cripta? Eu… vou segurar o pátio. Alguém tem que segurar o pátio.',
       '— You are REALLY going down to the crypt? I… will hold the courtyard. Someone must hold the courtyard.'],
      ['— Ouvi o sino às três da manhã. Ninguém tocou. Eu contei pra todo mundo. Ninguém acreditou.',
       '— I heard the bell at three in the morning. No one rang it. I told everyone. No one believed me.'],
    ] },
  { name: ['Irmã Quill', 'Sister Quill'], mark: 0x9fd0ff, wander: 0, home: [-18, 4],
    opts: { coat: 0x3a4650, trim: 0x262f36, hair: 0x9aa4ac, hat: 'hood', height: 1.05 },
    lines: [
      ['— A biblioteca registra tudo que Hollowmere afina. E tudo que ela… guarda.',
       '— The library records all Hollowmere tunes. And all it… keeps.'],
      ['— Se a prata do seu diapasão esfriar de repente, pare de cantar. Ela ouve.',
       '— If your fork\u2019s silver goes suddenly cold, stop singing. It listens.'],
    ] },
  { name: ['Tobias Ren', 'Tobias Ren'], mark: 0xaecbff, wander: 1.0, home: [13, 11],
    opts: { coat: 0x27476e, trim: 0x18304c, hair: 0x201a14, hat: 'cap', height: 1.04 },
    lines: [
      ['— Prefeito do segundo ano. Oficialmente, nada de anormal aconteceu. Extraoficialmente: corra.',
       '— Second-year prefect. Officially, nothing abnormal has occurred. Unofficially: run.'],
      ['— Pontos perdidos por "despertar uma cripta antiga": a tabela não cobre isso. Que pena.',
       '— Points docked for "waking an ancient crypt": the rulebook does not cover it. Shame.'],
    ] },
  { name: ['Mabel Frost', 'Mabel Frost'], mark: 0xffe08a, wander: 1.4, home: [17, 6],
    opts: { coat: 0xc08a2e, trim: 0x8a5f1c, hair: 0x5a3a1a, scarf: 0xffe0a0 },
    lines: [
      ['— Primeiro inverno aqui também! Dizem que é só uma "fase". Com monstros. Fase com monstros.',
       '— My first winter here too! They say it is just a "phase". With monsters. A phase with monsters.'],
      ['— Se você salvar o trimestre, guarda um lugar pra mim no banquete, tá?',
       '— If you save the term, save me a seat at the feast, would you?'],
    ] },
];

function makeNPCs() {
  for (const def of NPC_DEFS) {
    const rig = buildNPC(def.opts);
    const [hx, hz] = def.home;
    rig.root.position.set(hx, 0, hz);
    // friendly ground ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 20), new THREE.MeshBasicMaterial({ color: def.mark, transparent: true, opacity: 0.4, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; rig.root.add(ring);
    // floating marker (mentor gets a taller glyph)
    const markMesh = new THREE.Mesh(new THREE.OctahedronGeometry(def.mentor ? 0.14 : 0.09, 0), new THREE.MeshBasicMaterial({ color: def.mark }));
    markMesh.position.y = 2.35; rig.root.add(markMesh);
    const ml = new THREE.PointLight(def.mark, 0.35, 4, 2); ml.position.y = 2.1; rig.root.add(ml);
    scene.add(rig.root);
    const live: LiveNPC = { def, rig, pos: new THREE.Vector3(hx, 0, hz), home: new THREE.Vector3(hx, 0, hz), target: new THREE.Vector3(hx, 0, hz), wait: Math.random() * 3, talkCd: 0, line: 0, markMesh };
    npcs.push(live);
    if (def.mentor) provost = live;
  }
}

let nearNPC: LiveNPC | null = null;
function updateNPCs(dt: number) {
  nearNPC = null; let nearD = 3.4;
  for (const n of npcs) {
    // gentle wander
    if (n.def.wander > 0) {
      n.wait -= dt;
      if (n.pos.distanceTo(n.target) < 0.4 && n.wait <= 0) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * n.def.wander;
        n.target.set(n.home.x + Math.cos(a) * r, 0, n.home.z + Math.sin(a) * r);
        n.wait = 2 + Math.random() * 4;
      }
      const to = n.target.clone().sub(n.pos); to.y = 0;
      const moving = to.lengthSq() > 0.05 && n.wait <= 0;
      if (moving) {
        to.normalize();
        let nx = n.pos.x + to.x * 1.1 * dt, nz = n.pos.z + to.z * 1.1 * dt;
        [nx, nz] = world.resolve(nx, nz, 0.4);
        n.pos.set(nx, 0, nz);
        n.rig.root.rotation.y = Math.atan2(to.x, to.z);
      }
      n.rig.update(dt, moving ? 1.1 : 0, gameTime + n.home.x);
    } else {
      n.rig.update(dt, 0, gameTime + n.home.x);
    }
    n.rig.root.position.set(n.pos.x, 0, n.pos.z);
    n.markMesh.position.y = 2.35 + Math.sin(gameTime * 3 + n.home.x) * 0.08;
    n.markMesh.rotation.y += dt * 2;
    if (n.talkCd > 0) n.talkCd -= dt;
    const d = Math.hypot(player.pos.x - n.pos.x, player.pos.z - n.pos.z);
    // face the player when close (and not mid-wander-step)
    if (d < 4.5) n.rig.root.rotation.y = Math.atan2(player.pos.x - n.pos.x, player.pos.z - n.pos.z);
    if (d < nearD) { nearD = d; nearNPC = n; }
  }
  // nameplate for the nearest NPC in range
  if (nearNPC) {
    const sp = worldToScreen(nearNPC.pos.clone().setY(2.9));
    hud.nameplate(nearNPC.def.name[settings.lang === 'pt' ? 0 : 1], sp.x, sp.y);
  } else hud.nameplate(null);
}
function talkToNPC(n: LiveNPC) {
  const line = n.def.lines[n.line % n.def.lines.length];
  hud.subtitle(n.def.name[settings.lang === 'pt' ? 0 : 1] + ' ' + line[settings.lang === 'pt' ? 0 : 1], 5);
  n.line++; n.talkCd = 1.5; audio.ui();
}

// --- Secret relic (hidden behind the library — rewards exploration) ---
let relic: THREE.Mesh | null = null;
let relicTaken = false;
function makeRelic() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc24a, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.4 }));
  gem.position.y = 1.1; g.add(gem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0x4e525c, roughness: 0.9 }));
  base.position.y = 0.2; g.add(base);
  const l = new THREE.PointLight(0xffd88a, 1.2, 8, 2); l.position.y = 1.1; g.add(l);
  g.position.set(-10, 0, -44); // tucked behind the library hall
  scene.add(g);
  relic = gem; (relic as any)._group = g; (relic as any)._wx = -10; (relic as any)._wz = -44;
}
function updateRelic(dt: number) {
  if (!relic || relicTaken) return;
  relic.rotation.y += dt * 1.5; relic.position.y = 1.1 + Math.sin(gameTime * 2) * 0.12;
  const wx = (relic as any)._wx, wz = (relic as any)._wz;
  if (Math.hypot(player.pos.x - wx, player.pos.z - wz) < 2) {
    relicTaken = true;
    player.maxRes += 40; player.res = player.maxRes;
    player.maxHp += 25; player.hp = Math.min(player.maxHp, player.hp + 25);
    audio.pickup(); audio.chord(); addShake(0.3);
    spells.impactBurst(new THREE.Vector3(wx, 1.1, wz), 0xffe08a, true);
    hud.toast(settings.lang === 'pt' ? '✦ Relíquia de Ressonância — vida e ressonância máximas aumentadas!' : '✦ Resonance Relic — max health & resonance increased!', true, 3.5);
    scene.remove((relic as any)._group);
    saveGame();
  }
}

function spawnEnemy(kind: any, pos: THREE.Vector3): Enemy {
  const e = new Enemy(kind, pos);
  scene.add(e.rig.root);
  enemies.push(e);
  return e;
}
function spawnWave(kind: any, n: number, center: THREE.Vector3, spread: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    spawnEnemy(kind, new THREE.Vector3(center.x + Math.cos(a) * spread, 0, center.z + Math.sin(a) * spread));
  }
}

// ---------------- Player actions ----------------
function tryDash() {
  if (player.dashCd > 0 || player.res < 8) return;
  player.dashCd = 0.8; player.dashTime = 0.18; player.invuln = 0.25; player.res -= 8;
  audio.dash();
}
function tryInteract() {
  // braziers (q2)
  if (questStage === 2) {
    for (const b of world.braziers) {
      if (!b.lit && player.pos.distanceTo(b.pos) < 2.6) {
        world.lightBrazier(b); audio.brazier(); addShake(0.3);
        spells.impactBurst(b.pos.clone().setY(2.2), 0xffb24a, true);
        const lit0 = world.braziers.filter(x => x.lit).length;
        // lighting disturbs the cold things — defend the flame (harder each brazier)
        spawnWave('rimewisp', 2 + lit0, b.pos, 3);
        if (lit0 >= 2) spawnEnemy('wraith', b.pos.clone().add(new THREE.Vector3(2, 0, 2)));
        if (lit0 >= 3) spawnEnemy('husk', b.pos.clone().add(new THREE.Vector3(-2, 0, -2)));
        const lit = lit0;
        hud.setQuest(t('q2_name'), lit >= world.braziers.length ? t('qdone') : t('q2_obj', { n: world.braziers.length }).replace(/\d+$/, '') + `(${lit}/${world.braziers.length})`);
        if (lit >= world.braziers.length) beginQuest3();
        return;
      }
    }
  }
  // crypt seal (q3)
  if (questStage === 3 && cryptSealActive && cryptSeal && player.pos.distanceTo(new THREE.Vector3(cryptSeal.position.x, 0, cryptSeal.position.z)) < 3) {
    beginQuest3Fight(); return;
  }
  // talk to a nearby townsperson
  if (nearNPC) talkToNPC(nearNPC);
}

function castCurrent() {
  const def = NOTES[player.note];
  if (player.cd[player.note] > 0) return;
  if (player.res < def.cost) return;
  player.res -= def.cost;
  player.cd[player.note] = def.cooldown;
  audio.cast(player.note);
  if (player.note === 3) {
    // Ward: heal + shield
    player.hp = Math.min(player.maxHp, player.hp + 18);
    player.shield = 2.5;
    spells.impactBurst(player.pos.clone().setY(1), 0x6ab0ff, true);
    particles.spawn(player.pos.x, 1, player.pos.z, new THREE.Color(0x6ab0ff), 30, 5, 0.8, 0.35, 0.8);
    return;
  }
  const origin = player.pos.clone().setY(1.0).addScaledVector(player.facing, 0.6);
  spells.cast(player.note, origin, player.facing.clone(), 1, settings.quality !== 'low');
  if (!flags.taughtCast) { flags.taughtCast = true; }
}

// ---------------- Enemy ranged ----------------
function enemyFire(from: THREE.Vector3, color: number, dmg: number, speed: number) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 }));
  mesh.position.copy(from).setY(1.2);
  const dir = player.pos.clone().setY(1.2).sub(mesh.position).normalize();
  scene.add(mesh);
  enemyProjectiles.push({ mesh, vel: dir.multiplyScalar(speed), life: 4, dmg });
}

// ---------------- Main loop ----------------
const clock = new THREE.Clock();
let fpsAcc = 0, fpsCount = 0, fpsTimer = 0;

function aimFromPointer() {
  ray.setFromCamera(mouse, camera);
  const hit = new THREE.Vector3();
  if (ray.ray.intersectPlane(groundPlane, hit)) aimPoint.copy(hit);
}

const minimap = document.createElement('canvas');
minimap.width = 120; minimap.height = 120;
const miniWrap = document.createElement('div'); miniWrap.className = 'mini'; miniWrap.appendChild(minimap);
document.getElementById('hud')!.appendChild(miniWrap);
const mctx = minimap.getContext('2d')!;
function drawMinimap() {
  mctx.clearRect(0, 0, 120, 120);
  const S = 120 / 150; const cx = 60 - player.pos.x * S, cy = 60 - player.pos.z * S;
  // objectives
  world.braziers.forEach(b => { mctx.fillStyle = b.lit ? '#ffb24a' : '#6a7a88'; dot(b.pos.x, b.pos.z, 2.5); });
  if (bossRef && bossRef.alive) { mctx.fillStyle = '#ff5a6a'; dot(bossRef.pos.x, bossRef.pos.z, 3.5); }
  if (cryptSealActive && cryptSeal) { mctx.fillStyle = '#c9a4ff'; dot(cryptSeal.position.x, cryptSeal.position.z, 3); }
  enemies.forEach(e => { if (e.alive && !e.isBoss) { mctx.fillStyle = '#ff8a6a'; dot(e.pos.x, e.pos.z, 1.8); } });
  mctx.fillStyle = '#9fe0ff'; dot(player.pos.x, player.pos.z, 3);
  function dot(x: number, z: number, r: number) { mctx.beginPath(); mctx.arc(cx + x * S, cy + z * S, r, 0, 7); mctx.fill(); }
}

function loop() {
  requestAnimationFrame(loop);
  let dt = clock.getDelta();
  dt = Math.min(dt, 0.05);
  gameTime += dt;

  hud.update(dt);
  // fps
  fpsTimer += dt; fpsCount++;
  if (fpsTimer >= 0.5) { hud.fps(Math.round(fpsCount / fpsTimer)); fpsTimer = 0; fpsCount = 0; }

  if (mode === 'playing') updateGame(dt);

  // camera follow (always)
  if (world) {
    camTarget.lerp(introActive ? introTarget : player.pos, introActive ? 0.05 : 0.12);
    const desired = camTarget.clone().add(CAM_OFF);
    camera.position.lerp(desired, 0.12);
    if (shake > 0.001) {
      shake = Math.max(0, shake - dt * 3.2);
      const s = shake * shake * 0.9;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      camera.position.z += (Math.random() - 0.5) * s;
    }
    camera.lookAt(camTarget.x, 2.4, camTarget.z - 3.5);
    world.update(mode === 'playing' || mode === 'intro' ? dt : dt * 0.15, player.pos);
    animateCryptSeal(dt);
    if (aimReticle && mode !== 'playing') aimReticle.visible = false;
    // Victory flourish: the bell swings & tolls, the sky clears to a calm morning
    if (mode === 'win' && world.bellMesh) {
      world.bellMesh.rotation.z = Math.sin(gameTime * 4) * 0.25 * Math.max(0, 1 - (gameTime - winAt) * 0.25);
      world.timeOfDay += (0.42 - world.timeOfDay) * dt * 0.6;   // sky clears to a calm morning
      if (gameTime - winAt < 2.6 && Math.random() < dt * 1.5) spells.impactBurst(new THREE.Vector3(34, 16.5, -2), 0xffe6a0, true);
    }
    // music adapt
    audio.setNight(world.isNight());
    const near = enemies.filter(e => e.alive && e.pos.distanceTo(player.pos) < 24).length;
    audio.setIntensity(bossRef && bossRef.alive ? 1 : Math.min(1, near / 5));
    audio.tickMusic(mode === 'playing' || mode === 'intro' ? dt : 0);
    drawMinimap();
    // day/night announce
    const n = world.isNight();
    if (n !== prevNight && mode === 'playing') { hud.toast(n ? t('nightfall') : t('dayrise')); prevNight = n; }
  }

  if (composer) composer.render(); else renderer.render(scene, camera);
}

function updateGame(dt: number) {
  // --- aim ---
  if (!touchAim) aimFromPointer(); else aimFromPointer();
  const toAim = aimPoint.clone().sub(player.pos); toAim.y = 0;
  if (toAim.lengthSq() > 0.01) player.facing.copy(toAim).normalize();
  // aim reticle follows cursor, tinted by current note
  if (aimReticle) {
    aimReticle.visible = true;
    aimReticle.position.set(aimPoint.x, 0.07, aimPoint.z);
    aimReticle.rotation.y += dt * 1.5;
    const c = NOTES[player.note].color;
    aimReticle.children.forEach(m => ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(c));
  }

  // --- movement ---
  const mv = new THREE.Vector3();
  if (keys['KeyW'] || keys['ArrowUp']) mv.z -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) mv.z += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) mv.x -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) mv.x += 1;
  // touch: move toward aim if far
  if (touchAim && toAim.length() > 2) mv.copy(toAim).normalize();
  if (mv.lengthSq() > 0) mv.normalize();

  let sp = player.speed;
  if (player.dashTime > 0) {
    player.dashTime -= dt; sp = 20; if (mv.lengthSq() < 0.01) mv.copy(player.facing);
    // attunement dash trail (tinted to current note)
    particles.spawn(player.pos.x, 0.9, player.pos.z, new THREE.Color(NOTES[player.note].color), 3, 1.5, 0.2, 0.28, 0.35);
  }
  player.vel.copy(mv).multiplyScalar(sp);
  let nx = player.pos.x + player.vel.x * dt;
  let nz = player.pos.z + player.vel.z * dt;
  [nx, nz] = world.resolve(nx, nz, player.radius);
  player.pos.x = nx; player.pos.z = nz;

  // footsteps + footprints
  if (mv.lengthSq() > 0.01) {
    player.footTimer -= dt;
    if (player.footTimer <= 0) { player.footTimer = 0.32; audio.footstep(); world.addFootprint(player.pos.x, player.pos.z, Math.atan2(player.facing.x, player.facing.z)); }
  }

  // animate Wren; face aim (not movement) for twin-stick feel
  wren.root.position.set(player.pos.x, 0, player.pos.z);
  wren.root.rotation.y = Math.atan2(player.facing.x, player.facing.z);
  wren.update(dt, player.vel.length(), gameTime);

  // --- casting ---
  if (mouseDown) castCurrent();
  for (let i = 0; i < 4; i++) if (player.cd[i] > 0) { player.cd[i] -= dt; hud.setCooldown(i, player.cd[i] / NOTES[i].cooldown); }
  // resonance regen
  player.res = Math.min(player.maxRes, player.res + dt * 16);
  if (player.dashCd > 0) player.dashCd -= dt;
  if (player.invuln > 0) player.invuln -= dt;
  if (player.shield > 0) player.shield -= dt;

  // --- spells vs enemies ---
  const hitFx = {
    chord: () => audio.chord(),
    impact: (n: number) => audio.impact(n),
    die: () => audio.enemyDie(),
  };
  spells.update(dt, enemies.map(e => ({
    pos: e.pos, hp: e.hp, radius: e.radius, alive: e.alive,
    onHit: (dmg: number, note: number, kd: THREE.Vector3, knock: number) => {
      const spd = worldToScreen(e.pos.clone().setY(1.4));
      const col = ['#8ff0ff', '#ffb07a', '#aef0c8', '#9fd0ff'][note] || '#fff';
      hud.damageNumber(spd.x, spd.y, dmg, col);
      e.onHit(dmg, note, kd, knock, hitFx, (p, pair) => resolveChord(p, pair, e));
    },
  })));

  // --- enemies update ---
  for (const e of enemies) {
    const dist = e.update(dt, player.pos, (x, z, r) => world.resolve(x, z, r), (p) => particles.spawn(p.x, 0.5, p.z, new THREE.Color(0xff7a2a), 3, 3, 0.5, 0.2, 0.4));
    if (!e.alive) continue;
    // touch damage
    if (dist !== undefined && dist < e.radius + player.radius + 0.3) {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) { e.attackTimer = 0.7; damagePlayer(e.touchDmg); }
    } else { e.attackTimer = Math.min(e.attackTimer, 0.2); }
    // ranged
    if (e.kind === 'wraith') {
      e.rangedTimer -= dt;
      if (e.rangedTimer <= 0 && dist! < 16 && dist! > 3) { e.rangedTimer = 2.2; enemyFire(e.pos, 0xc9a4ff, 10, 14); }
    }
    if (e.isBoss) {
      e.rangedTimer -= dt;
      if (e.rangedTimer <= 0) {
        e.rangedTimer = 1.3;
        // radial discord volley
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + gameTime;
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: 0xff3a6a, emissive: 0xff3a6a, emissiveIntensity: 1.6 }));
          m.position.copy(e.pos).setY(2);
          scene.add(m);
          enemyProjectiles.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(11), life: 4, dmg: 12 });
        }
      }
      hud.boss('The Discordant Choirmaster', e.hp / e.maxHp);
      // phase 2 at <50%: faster, enrage subtitle once
      if (e.hp < e.maxHp * 0.5 && bossPhase === 0) { bossPhase = 1; e.speed = 2.6; hud.subtitle(settings.lang === 'pt' ? '"CANTEM! Todos vocês, CANTEM!"' : '"SING! All of you, SING!"', 4); addShake(0.6); }
      // summon adds periodically
      bossAddTimer -= dt;
      const addCount = enemies.filter(x => x.alive && !x.isBoss).length;
      if (bossAddTimer <= 0 && addCount < 4) {
        bossAddTimer = bossPhase ? 6 : 9;
        const k = Math.random() < 0.5 ? 'rimewisp' : 'wraith';
        spawnEnemy(k, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)));
      }
    }
  }

  // enemy projectiles
  for (const p of enemyProjectiles) {
    p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt); p.mesh.rotation.y += dt * 6;
    if (p.mesh.position.distanceTo(player.pos.clone().setY(1.2)) < player.radius + 0.4) { damagePlayer(p.dmg); p.life = 0; }
    if (p.life <= 0) scene.remove(p.mesh);
  }
  for (let i = enemyProjectiles.length - 1; i >= 0; i--) if (enemyProjectiles[i].life <= 0) enemyProjectiles.splice(i, 1);

  // cleanup dead
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead && e.deathTimer <= 0) {
      spells.impactBurst(e.pos.clone().setY(0.8), e.kind === 'rimewisp' ? 0x9fe0ff : e.kind === 'wraith' ? 0xc9a4ff : 0xffffff, true);
      e.dispose(scene); enemies.splice(i, 1);
      onEnemyKilled(e);
    }
  }

  // --- motes (pickups): bob, spin, drift toward player when near, collect on contact ---
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    m.bob += dt; m.mesh.rotation.y += dt * 3;
    m.mesh.position.y = 0.6 + Math.sin(m.bob * 3) * 0.12;
    const d = m.mesh.position.distanceTo(player.pos);
    if (d < 2.4) { const pull = player.pos.clone().setY(0.6).sub(m.mesh.position).multiplyScalar(dt * 4); m.mesh.position.add(pull); }
    if (d < 0.9) {
      if (m.kind === 'hp') player.hp = Math.min(player.maxHp, player.hp + 22);
      else player.res = Math.min(player.maxRes, player.res + 30);
      audio.pickup();
      particles.spawn(m.mesh.position.x, 0.8, m.mesh.position.z, new THREE.Color(m.kind === 'hp' ? 0xff6a8a : 0x7fe0ff), 10, 4, 0.6, 0.25, 0.5);
      scene.remove(m.mesh); motes.splice(i, 1);
    }
  }

  updateBossSlam(dt);
  particles.update(dt);
  updateArcs(dt);
  updateBeacon(dt);
  updateRelic(dt);
  updateNPCs(dt);
  updateShards(dt);
  // Scenery participates: lit braziers scorch enemies that wander too close
  brazierTick -= dt;
  if (brazierTick <= 0) {
    brazierTick = 0.4;
    for (const bz of world.braziers) {
      if (!bz.lit) continue;
      // living flame: a lazy ember drifts up from each lit brazier
      if (Math.random() < 0.7) particles.spawn(bz.pos.x + (Math.random() - 0.5) * 0.5, 1.9, bz.pos.z + (Math.random() - 0.5) * 0.5, new THREE.Color(Math.random() < 0.5 ? 0xffb24a : 0xff7a2a), 1, 1.2, 0.9, 0.14, 1.1, -1.2);
      for (const e of enemies) {
        if (!e.alive || e.dead) continue;
        if (e.pos.distanceTo(bz.pos) < 2.6) {
          e.hp -= 5; e.burn = Math.max(e.burn, 1.2);
          particles.spawn(e.pos.x, 0.6, e.pos.z, new THREE.Color(0xff8a3a), 3, 3, 0.5, 0.2, 0.4);
          if (e.hp <= 0 && e.alive) { e.alive = false; e.dead = true; e.deathTimer = 0.4; audio.enemyDie(); }
        }
      }
    }
  }
  // Night changes the world: a roaming Night Choir prowls during exploration after dark
  if (world.isNight() && (questStage === 2 || questStage === 3)) {
    nightSpawnCd -= dt;
    const living = enemies.filter(e => e.alive && !e.dead && !e.isBoss).length;
    if (nightSpawnCd <= 0 && living < 3) {
      nightSpawnCd = 16;
      const a = Math.random() * Math.PI * 2;
      const p = new THREE.Vector3(player.pos.x + Math.cos(a) * 16, 0, player.pos.z + Math.sin(a) * 16);
      [p.x, p.z] = world.resolve(p.x, p.z, 0.6);
      spawnEnemy(Math.random() < 0.6 ? 'wraith' : 'rimewisp', p);
      if (!nightWarned) { nightWarned = true; hud.subtitle(settings.lang === 'pt' ? 'Algo acordou com o escuro. Não está sozinho.' : 'Something woke with the dark. It is not alone.', 4); }
    }
  }
  // statue of the First Tuner — whispers lore on approach
  statueCd -= dt;
  if (world.statue && statueCd <= 0 && player.pos.distanceTo(new THREE.Vector3(16, 0, -18)) < 3.2) {
    statueCd = 10;
    hud.subtitle(settings.lang === 'pt'
      ? 'A placa diz: "A Primeira Afinadora silenciou a primeira tempestade. Também desapareceu numa."'
      : 'The plaque reads: "The First Tuner silenced the first storm. And vanished into one."', 5);
  }

  // --- quest checks ---
  checkQuests();

  // --- HUD ---
  hud.setHealth(player.hp, player.maxHp);
  hud.setResonance(player.res, player.maxRes);

  // interaction prompts
  updateInteractPrompt();

  // fade the controls tip once the player has settled in
  if (!tipFaded && gameTime > 24) { tipFaded = true; hud.fadeTip(); }

  if (player.hp <= 0 && player.alive) die();
}

// Distinct Chord effects per note pair — "combining notes creates new effects"
const CHORD_NAMES: Record<string, [string, string]> = {
  '0,1': ['Acorde Incandescente', 'Searing Chord'],
  '0,2': ['Acorde de Estilhaço', 'Shatter Chord'],
  '1,2': ['Tempestade de Fogo', 'Firestorm'],
  '0,3': ['Acorde de Égide', 'Aegis Chord'],
  '1,3': ['Guarda de Brasa', 'Emberward'],
  '2,3': ['Guarda Tempestade', 'Tempest Ward'],
};
function enemiesInRadius(c: THREE.Vector3, r: number, except?: Enemy): Enemy[] {
  return enemies.filter(e => e.alive && !e.dead && e !== except && e.pos.distanceTo(c) < r);
}
function chordHit(e: Enemy, dmg: number, color: number) {
  const kd = e.pos.clone().sub(e.pos).setY(0); // zero dir
  e.onHit(dmg, 0, new THREE.Vector3(0, 0, 0), 0, { chord: () => {}, impact: () => {}, die: () => audio.enemyDie() }, () => {});
  const sp = worldToScreen(e.pos.clone().setY(1.4)); hud.damageNumber(sp.x, sp.y, dmg, '#' + color.toString(16));
}
function resolveChord(p: THREE.Vector3, pair: number[], src: Enemy) {
  const key = [...pair].sort((a, b) => a - b).join(',');
  const name = CHORD_NAMES[key] ? CHORD_NAMES[key][settings.lang === 'pt' ? 0 : 1] : t('chord');
  const sp = worldToScreen(p);
  hud.chordFlash(sp.x, sp.y); hud.toast(name, true, 1.3);
  hud.damageNumber(sp.x, sp.y - 4, 30, '#ffe6a0', true);
  addShake(0.5);
  if (key === '0,1') { // Searing: fire AoE + ignite
    spells.impactBurst(p, 0xff8a3a, true);
    particles.spawn(p.x, 0.8, p.z, new THREE.Color(0xff7a2a), 40, 9, 0.7, 0.4, 0.8);
    enemiesInRadius(p, 4.2, src).forEach(e2 => { e2.burn = 2.5; chordHit(e2, 16, 0xffb07a); });
  } else if (key === '0,2') { // Shatter: chain to 3 nearest
    spells.impactBurst(p, 0x9fe0ff, true);
    const near = enemiesInRadius(p, 10, src).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, 3);
    let prev = p.clone();
    near.forEach(e2 => { drawArc(prev, e2.pos.clone().setY(1), 0x9fe0ff); chordHit(e2, 20, 0x9fe0ff); prev = e2.pos.clone().setY(1); });
  } else if (key === '1,2') { // Firestorm: big AoE
    spells.impactBurst(p, 0xff6a2a, true); addShake(0.7);
    particles.spawn(p.x, 0.8, p.z, new THREE.Color(0xff5a1a), 70, 12, 0.8, 0.5, 1.0);
    enemiesInRadius(p, 5.5, src).forEach(e2 => { chordHit(e2, 26, 0xff8a4a); e2.vel.add(e2.pos.clone().sub(p).setY(0).normalize().multiplyScalar(5)); });
  } else if (key === '0,3' || key === '1,3') { // Ward chords: heal + ring
    player.hp = Math.min(player.maxHp, player.hp + 22); player.shield = 2.5;
    spells.impactBurst(player.pos.clone().setY(1), 0x6ab0ff, true);
    if (key === '1,3') enemiesInRadius(player.pos, 4, src).forEach(e2 => chordHit(e2, 14, 0xffb07a));
  } else if (key === '2,3') { // Tempest Ward: knockback all + heal
    player.hp = Math.min(player.maxHp, player.hp + 14);
    enemiesInRadius(player.pos, 7, src).forEach(e2 => { e2.vel.add(e2.pos.clone().sub(player.pos).setY(0).normalize().multiplyScalar(9)); chordHit(e2, 8, 0xaef0c8); });
    particles.spawn(player.pos.x, 0.8, player.pos.z, new THREE.Color(0x7fffb0), 40, 10, 0.4, 0.35, 0.7);
  } else {
    spells.impactBurst(p, 0xffe6a0, true);
  }
}
// transient lightning/arc between two points (pooled thin cylinders)
const arcPool: THREE.Mesh[] = [];
let arcHead = 0;
function drawArc(a: THREE.Vector3, b: THREE.Vector3, color: number) {
  let m = arcPool[arcHead % 12];
  if (!m) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(m); arcPool[arcHead % 12] = m; }
  arcHead++;
  const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b);
  m.position.copy(mid); m.scale.set(1, len, 1); m.lookAt(b); m.rotateX(Math.PI / 2);
  (m.material as THREE.MeshBasicMaterial).color.setHex(color); (m.material as THREE.MeshBasicMaterial).opacity = 0.9;
  m.visible = true; (m as any)._fade = 0.3;
}
function updateArcs(dt: number) {
  for (const m of arcPool) { if (m && m.visible) { (m as any)._fade -= dt; (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (m as any)._fade / 0.3) * 0.9; if ((m as any)._fade <= 0) m.visible = false; } }
}

function worldToScreen(p: THREE.Vector3): { x: number; y: number } {
  const v = p.clone().project(camera);
  return { x: (v.x * 0.5 + 0.5) * 100, y: (-v.y * 0.5 + 0.5) * 100 };
}

function damagePlayer(dmg: number) {
  if (player.invuln > 0 || !player.alive) return;
  if (player.shield > 0) { player.shield = 0; spells.impactBurst(player.pos.clone().setY(1), 0x6ab0ff, true); audio.impact(3); return; }
  player.hp -= dmg; player.invuln = 0.35;
  audio.hurt(); hud.damageFlash(); addShake(0.5);
}

function die() {
  player.alive = false; mode = 'dead';
  audio.stopMusic(); audio.enemyDie();
  hud.boss(null);
  setTimeout(() => hud.showGameOver(), 600);
}

let killCount = 0;
function onEnemyKilled(e: Enemy) {
  killCount++;
  if (!flags.firstKill) { flags.firstKill = true; hud.subtitle(t('beat_firstkill'), 4); hud.subtitle(t('tutorial_switch'), 4); }
  // loot
  const r = Math.random();
  if (e.kind === 'rimewisp') { if (r < 0.4) dropMote(e.pos, 'res'); }
  else if (e.kind === 'wraith' || e.kind === 'husk') { if (r < 0.25) dropMote(e.pos, 'hp'); else if (r < 0.8) dropMote(e.pos, 'res'); }
}

function checkQuests() {
  const livingNonBoss = enemies.filter(e => e.alive && !e.isBoss).length;
  if (questStage === 1 && livingNonBoss === 0 && enemies.length === 0) {
    hud.setQuest(t('q1_name'), t('qdone'), true);
    setTimeout(beginQuest2, 400);
    questStage = 1.5 as any;
  }
  if ((questStage as any) === 3.5 && livingNonBoss === 0) {
    questStage = 3.9 as any;
    setTimeout(beginQuest4, 500);
  }
  if (questStage === 4 && bossRef && !bossRef.alive) {
    questStage = 5;
    win();
  }
}

let statueCd = 0;
let brazierTick = 0;
let nightSpawnCd = 8;
let nightWarned = false;
let tipFaded = false;
let winAt = 0;
function win() {
  mode = 'win';
  winAt = gameTime;
  hud.boss(null);
  hud.setQuest(t('q4_name'), t('qdone'), true);
  hud.subtitle(t('beat_victory'), 5);
  audio.bell();
  clearSave(); // the term is won — no checkpoint to resume
  const L = settings.lang === 'pt';
  setTimeout(() => { if (mode === 'win') hud.storyCard(
    L ? 'O coro se cala. A neve volta a cair — lá fora, onde é o seu lugar. Hollowmere respira.'
      : 'The choir falls silent. Snow returns to falling — outside, where it belongs. Hollowmere breathes.',
    L ? 'Epílogo' : 'Epilogue', 5); }, 2600);
  setTimeout(() => { if (mode === 'win') hud.storyCard(
    L ? 'Guardam seu diapasão num armário com os outros. Até o próximo inverno desafinar.'
      : 'They file your fork in a cupboard with the others. Until the next winter falls out of tune.',
    L ? 'Epílogo' : 'Epilogue', 5); }, 8000);
  setTimeout(() => { if (mode === 'win') hud.showWin(); }, 13500);
}

function updateInteractPrompt() {
  let prompt: string | null = null;
  if (questStage === 2) {
    for (const b of world.braziers) if (!b.lit && player.pos.distanceTo(b.pos) < 2.6) { prompt = t('interact_brazier'); break; }
  }
  if (questStage === 3 && cryptSealActive && cryptSeal && player.pos.distanceTo(new THREE.Vector3(cryptSeal.position.x, 0, cryptSeal.position.z)) < 3) {
    prompt = 'E — ' + (settings.lang === 'pt' ? 'Romper o selo da cripta' : 'Break the crypt seal');
  }
  if (!prompt && nearNPC) prompt = 'E — ' + (settings.lang === 'pt' ? 'Conversar' : 'Talk');
  hud.interact(prompt);
}

// crypt seal — created when q3 starts, animated each frame
function ensureCryptSeal() {
  if (cryptSeal) return;
  const geo = new THREE.TorusGeometry(1.4, 0.2, 8, 24);
  const mat = new THREE.MeshStandardMaterial({ color: 0xc9a4ff, emissive: 0x8a4fff, emissiveIntensity: 1.2, roughness: 0.3 });
  cryptSeal = new THREE.Mesh(geo, mat);
  cryptSeal.rotation.x = -Math.PI / 2;
  cryptSeal.position.set(0, 0.1, -24);
  // runes orbiting the seal
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0xc9a4ff, emissive: 0xc9a4ff, emissiveIntensity: 1.5 }));
    const a = (i / 6) * Math.PI * 2; r.position.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4);
    cryptSeal.add(r);
  }
  scene.add(cryptSeal);
}
function animateCryptSeal(dt: number) {
  if (!cryptSeal) return;
  cryptSeal.rotation.z += dt * 1.2;
  (cryptSeal.material as THREE.MeshStandardMaterial).emissiveIntensity = cryptSealActive ? 1.4 + Math.sin(gameTime * 4) * 0.4 : 0.15;
}

// Dev/QA hooks (safe, inert unless called explicitly from console)
(window as any).__ashlock = {
  killAll: () => enemies.forEach(e => { if (e.alive && !e.isBoss) { e.alive = false; e.dead = true; e.deathTimer = 0.01; } }),
  killBoss: () => { if (bossRef) { bossRef.alive = false; bossRef.dead = true; bossRef.deathTimer = 0.01; } },
  god: () => { player.invuln = 99999; },
  stage: () => questStage,
  mode: () => mode,
  lightBraziers: () => { world.braziers.forEach(b => { if (!b.lit) world.lightBrazier(b); }); beginQuest3(); },
  breakSeal: () => beginQuest3Fight(),
  winText: () => document.getElementById('w-title')?.textContent || '',
  setTime: (v: number) => { if (world) world.timeOfDay = v; },
  enemyPts: () => enemies.filter(e => e.alive && !e.dead).map(e => worldToScreen(e.pos.clone().setY(1))),
  counts: () => ({ enemies: enemies.length, motes: motes.length, proj: spells.projectiles.length }),
  bossInfo: () => bossRef ? { x: +bossRef.pos.x.toFixed(1), z: +bossRef.pos.z.toFixed(1), hp: Math.round(bossRef.hp), dist: +bossRef.pos.distanceTo(player.pos).toFixed(1) } : null,
  pPos: () => ({ x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1) }),
  tp: (x: number, z: number) => { player.pos.set(x, 0, z); },
  secrets: () => secretsFound,
  sceneCount: () => scene.children.length,
  dbg: () => ({ stage: questStage, night: world.isNight(), tod: +world.timeOfDay.toFixed(3), ncd: +nightSpawnCd.toFixed(1), mode }),
  hurt: (n: number) => { player.invuln = 0; damagePlayer(n); },
  testChords: () => {
    const pairs = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3]];
    for (const pr of pairs) {
      const e = spawnEnemy('rimewisp', player.pos.clone().add(new THREE.Vector3(3, 0, 0)));
      const e2 = spawnEnemy('rimewisp', player.pos.clone().add(new THREE.Vector3(5, 0, 2)));
      resolveChord(e.pos.clone().setY(1), pr, e);
    }
    return 'ok';
  },
};

hud.showMenu();
hud.showContinue(hasSave());
loop();
