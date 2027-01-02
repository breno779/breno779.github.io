// Renderizador, céu (HDRI), sol, sombras, tone mapping e correção de cor.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import ceuUrl from '../assets/ceu_dia.hdr?url';

// Tone mapping próprio: curva ACES + contraste e saturação, sem custar um passe extra.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( .2126, .7152, .0722 ) );
  c = mix( vec3( l ), c, 1.14 );
  c = mix( c, c * c * ( 3. - 2. * c ), .12 );
  return clamp( c * vec3( 1.02, 1.0, .975 ), 0., 1. );
}`);

export class Cena {
  constructor(canvas, g) {
    this.g = g; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: g.antialias, powerPreference: 'high-performance' });
    r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = .82;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.cena = new THREE.Scene(); this.cena.fog = new THREE.Fog(0xbdd2e2, 90, 260);
    this.cam = new THREE.PerspectiveCamera(30, 1, 1, 600);
    this.sol = new THREE.DirectionalLight(0xfff1dc, 3.4);
    this.sol.castShadow = true; const s = this.sol.shadow, a = g.areaSombra;
    s.mapSize.set(g.sombra, g.sombra); Object.assign(s.camera, { left: -a, right: a, top: a, bottom: -a, near: 10, far: 130 }); s.bias = -.0004; s.normalBias = .03; s.radius = 2.5;
    this.dirSol = new THREE.Vector3(...SOL).normalize(); this.cena.add(this.sol, this.sol.target);
    this.escala = 1; this.ajusta(); addEventListener('resize', () => this.ajusta());
  }
  async carrega() {
    const t = await new HDRLoader().loadAsync(ceuUrl); t.mapping = THREE.EquirectangularReflectionMapping;
    const p = new THREE.PMREMGenerator(this.r); this.cena.environment = p.fromEquirectangular(t).texture; p.dispose();
    this.cena.background = t; this.cena.environmentIntensity = .75;
    this.cena.environmentRotation.y = this.cena.backgroundRotation.y = GIRO_CEU;
  }
  ajusta() {
    const w = innerWidth, h = innerHeight; this.cam.aspect = w / h;
    this.r.setPixelRatio(Math.min(devicePixelRatio, this.g.pixels) * this.escala); this.r.setSize(w, h, false); this.cam.updateProjectionMatrix();
  }
  /** No celular, baixa um pouco a resolução se os quadros caírem. */
  adapta(fps) {
    const e = fps < 48 ? Math.max(.6, this.escala - .1) : fps > 57 ? Math.min(1, this.escala + .05) : this.escala;
    if (Math.abs(e - this.escala) > .01) { this.escala = e; this.ajusta(); }
  }
  foca(x, z) {                                                   // sombra acompanha o jogo, em passos para não tremer
    const p = this.g.areaSombra * 2 / this.g.sombra * 16; x = Math.round(x / p) * p; z = Math.round(z / p) * p;
    this.sol.target.position.set(x, 0, z); this.sol.position.copy(this.dirSol).multiplyScalar(65).add(this.sol.target.position);
  }
  desenha() { this.r.render(this.cena, this.cam); }
}
// posição do sol medida no HDRI; o céu é girado para o sol ficar atrás da câmera, à esquerda
const SOL_HDRI = [0.5523, 0.7451, 0.374], GIRO_CEU = -1.69;
const SOL = (() => { const [x, y, z] = SOL_HDRI, c = Math.cos(GIRO_CEU), s = Math.sin(GIRO_CEU); return [x * c + z * s, y, -x * s + z * c]; })();
