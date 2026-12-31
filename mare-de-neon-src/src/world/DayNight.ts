import * as THREE from "three";

interface Phase { t: number; top: number; horizon: number; sun: number; sunI: number; ambI: number; fog: number; }

// color stops across 24h (hex ints). Warm dawn, bright noon, amber sunset, deep night.
const PHASES: Phase[] = [
  { t: 0, top: 0x05060f, horizon: 0x0a1226, sun: 0x24304f, sunI: 0.05, ambI: 0.12, fog: 0x070a16 },
  { t: 5.5, top: 0x1a2342, horizon: 0x6a4a63, sun: 0xff9d6c, sunI: 0.5, ambI: 0.3, fog: 0x2a2f45 },
  { t: 7.5, top: 0x3f74c4, horizon: 0xb9d6ef, sun: 0xfff2d6, sunI: 1.3, ambI: 0.5, fog: 0xbcd4e8 },
  { t: 12, top: 0x2f7ad6, horizon: 0xcfe8f7, sun: 0xffffff, sunI: 1.7, ambI: 0.65, fog: 0xd6ebf7 },
  { t: 17.5, top: 0x3a6fb0, horizon: 0xe8c9a0, sun: 0xffd199, sunI: 1.2, ambI: 0.5, fog: 0xe3c7a8 },
  { t: 19, top: 0x2a2b57, horizon: 0xe8734a, sun: 0xff6a3d, sunI: 0.7, ambI: 0.32, fog: 0x7a4a52 },
  { t: 20.5, top: 0x0b1030, horizon: 0x3a2550, sun: 0x8a6bff, sunI: 0.18, ambI: 0.2, fog: 0x161a33 },
  { t: 24, top: 0x05060f, horizon: 0x0a1226, sun: 0x24304f, sunI: 0.05, ambI: 0.12, fog: 0x070a16 },
];

function lerpColor(a: number, b: number, t: number) {
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  return ca.lerp(cb, t);
}

export class DayNight {
  time = 7.5; // hours 0..24
  daySpeed = 1 / 150; // hours per second -> ~50 min full cycle; scaled in update
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  amb: THREE.AmbientLight;
  sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  rain = false;
  isNight = false;

  constructor(private scene: THREE.Scene) {
    this.sun = new THREE.DirectionalLight(0xffffff, 1.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 600;
    const d = 180;
    const cam = this.sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = -d; cam.right = d; cam.top = d; cam.bottom = -d;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbcd4e8, 0x30302c, 0.5);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(this.amb);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2f7ad6) },
        horizonColor: { value: new THREE.Color(0xcfe8f7) },
        sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunColor: { value: new THREE.Color(0xffffff) },
        sunStrength: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 topColor, horizonColor, sunColor, sunDir;
        uniform float sunStrength;
        void main(){
          float h = clamp(vDir.y*1.2+0.1, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.7));
          float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          col += sunColor * pow(sd, 90.0) * 1.6 * sunStrength;     // sun disc
          col += sunColor * pow(sd, 6.0) * 0.18 * sunStrength;      // glow
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 16), this.skyMat);
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    scene.fog = new THREE.Fog(0xcfe8f7, 60, 650);
    this.apply();
  }

  private sample(): Phase {
    const t = ((this.time % 24) + 24) % 24;
    for (let i = 0; i < PHASES.length - 1; i++) {
      const a = PHASES[i], b = PHASES[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / (b.t - a.t);
        return {
          t,
          top: lerpColor(a.top, b.top, f).getHex(),
          horizon: lerpColor(a.horizon, b.horizon, f).getHex(),
          sun: lerpColor(a.sun, b.sun, f).getHex(),
          sunI: a.sunI + (b.sunI - a.sunI) * f,
          ambI: a.ambI + (b.ambI - a.ambI) * f,
          fog: lerpColor(a.fog, b.fog, f).getHex(),
        };
      }
    }
    return PHASES[0];
  }

  apply() {
    const p = this.sample();
    // sun orbit: angle from time
    const ang = ((this.time - 6) / 24) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(ang), Math.max(-0.2, Math.sin(ang)), 0.35).normalize();
    this.sun.position.copy(dir).multiplyScalar(220);
    const sc = new THREE.Color(p.sun);
    this.sun.color.copy(sc);
    let sunI = p.sunI;
    if (this.rain) sunI *= 0.45;
    this.sun.intensity = sunI;
    this.hemi.color.set(p.horizon);
    this.hemi.intensity = (this.rain ? 0.35 : 0.5) * (0.4 + p.ambI);
    this.amb.intensity = p.ambI * (this.rain ? 0.7 : 1);

    this.skyMat.uniforms.topColor.value.set(p.top);
    this.skyMat.uniforms.horizonColor.value.set(this.rain ? 0x8a97a6 : p.horizon);
    this.skyMat.uniforms.sunColor.value.copy(sc);
    this.skyMat.uniforms.sunDir.value.copy(dir);
    this.skyMat.uniforms.sunStrength.value = this.rain ? 0.2 : 1;

    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(this.rain ? 0x8a97a6 : p.fog);
    this.isNight = this.time < 6.3 || this.time > 19.3;
  }

  /** position sun shadow box around a focus point. */
  focus(p: THREE.Vector3) {
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.position.set(p.x + this.sun.position.x * 0, 0, 0); // keep direction
    const ang = ((this.time - 6) / 24) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(ang), Math.max(0.05, Math.sin(ang)), 0.35).normalize();
    this.sun.position.set(p.x + dir.x * 220, dir.y * 220, p.z + dir.z * 220);
  }

  update(dt: number, paused: boolean) {
    if (!paused) this.time = (this.time + dt * this.daySpeed * 24) % 24;
    this.apply();
  }

  setTime(h: number) { this.time = ((h % 24) + 24) % 24; this.apply(); }

  clock(): string {
    const h = Math.floor(this.time);
    const m = Math.floor((this.time - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
}
