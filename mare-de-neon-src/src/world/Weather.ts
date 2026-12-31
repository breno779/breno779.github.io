import * as THREE from "three";
import * as Tex from "./Textures";

/** Rain volume that follows the camera, plus a reusable additive particle pool
 *  for tyre spray, splashes, sparks and collision puffs. Uses THREE.Points so
 *  all particles are one draw call each (GPU-friendly). */
export class Weather {
  rainOn = false;
  enabled = true;
  private rain: THREE.Points;
  private rainGeo: THREE.BufferGeometry;
  private rainCount = 1800;
  private rainVel: Float32Array;

  // generic particle pool
  private pool: THREE.Points;
  private poolGeo: THREE.BufferGeometry;
  private poolMax = 600;
  private pPos: Float32Array;
  private pVel: Float32Array;
  private pLife: Float32Array;
  private pSize: Float32Array;
  private pColor: Float32Array;
  private pHead = 0;

  constructor(private scene: THREE.Scene) {
    // rain
    this.rainGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(this.rainCount * 3);
    this.rainVel = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 60;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
      this.rainVel[i] = 40 + Math.random() * 30;
    }
    this.rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x9fc4df, size: 0.5, transparent: true, opacity: 0.45,
      map: Tex.smoke(), depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.rain = new THREE.Points(this.rainGeo, rainMat);
    this.rain.visible = false; this.rain.frustumCulled = false;
    scene.add(this.rain);

    // pool
    this.poolGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(this.poolMax * 3);
    this.pVel = new Float32Array(this.poolMax * 3);
    this.pLife = new Float32Array(this.poolMax);
    this.pSize = new Float32Array(this.poolMax);
    this.pColor = new Float32Array(this.poolMax * 3);
    for (let i = 0; i < this.poolMax; i++) { this.pPos[i * 3 + 1] = -9999; }
    this.poolGeo.setAttribute("position", new THREE.BufferAttribute(this.pPos, 3));
    this.poolGeo.setAttribute("size", new THREE.BufferAttribute(this.pSize, 1));
    this.poolGeo.setAttribute("pcolor", new THREE.BufferAttribute(this.pColor, 3));
    const poolMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { tex: { value: Tex.smoke() } },
      vertexShader: `
        attribute float size; attribute vec3 pcolor; varying vec3 vC;
        void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = size * (300.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D tex; varying vec3 vC;
        void main(){ vec4 t = texture2D(tex, gl_PointCoord); gl_FragColor = vec4(vC, t.a); }`,
    });
    this.pool = new THREE.Points(this.poolGeo, poolMat);
    this.pool.frustumCulled = false;
    scene.add(this.pool);
  }

  setRain(on: boolean) { this.rainOn = on; this.rain.visible = on && this.enabled; }
  setEnabled(on: boolean) { this.enabled = on; this.rain.visible = this.rainOn && on; this.pool.visible = on; }

  emit(x: number, y: number, z: number, color: THREE.Color, count: number, spread: number, up: number, size: number) {
    if (!this.enabled) return;
    for (let k = 0; k < count; k++) {
      const i = this.pHead; this.pHead = (this.pHead + 1) % this.poolMax;
      this.pPos[i * 3] = x; this.pPos[i * 3 + 1] = y; this.pPos[i * 3 + 2] = z;
      this.pVel[i * 3] = (Math.random() - 0.5) * spread;
      this.pVel[i * 3 + 1] = up * (0.5 + Math.random());
      this.pVel[i * 3 + 2] = (Math.random() - 0.5) * spread;
      this.pLife[i] = 0.6 + Math.random() * 0.5;
      this.pSize[i] = size * (0.6 + Math.random() * 0.8);
      this.pColor[i * 3] = color.r; this.pColor[i * 3 + 1] = color.g; this.pColor[i * 3 + 2] = color.b;
    }
  }

  update(dt: number, camPos: THREE.Vector3) {
    if (this.rain.visible) {
      const pos = this.rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < this.rainCount; i++) {
        pos[i * 3 + 1] -= this.rainVel[i] * dt;
        if (pos[i * 3 + 1] < 0) {
          pos[i * 3] = camPos.x + (Math.random() - 0.5) * 120;
          pos[i * 3 + 1] = 55 + Math.random() * 10;
          pos[i * 3 + 2] = camPos.z + (Math.random() - 0.5) * 120;
        }
      }
      this.rain.position.set(0, 0, 0);
      this.rainGeo.attributes.position.needsUpdate = true;
    }
    // pool
    let anyAlive = false;
    for (let i = 0; i < this.poolMax; i++) {
      if (this.pLife[i] > 0) {
        anyAlive = true;
        this.pLife[i] -= dt;
        this.pVel[i * 3 + 1] -= 6 * dt;
        this.pPos[i * 3] += this.pVel[i * 3] * dt;
        this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
        this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
        if (this.pPos[i * 3 + 1] < 0) this.pPos[i * 3 + 1] = 0;
        this.pSize[i] *= 1 - dt * 0.4;
        if (this.pLife[i] <= 0) this.pPos[i * 3 + 1] = -9999;
      }
    }
    if (anyAlive || this.pool.visible) {
      this.poolGeo.attributes.position.needsUpdate = true;
      (this.poolGeo.attributes as any).size.needsUpdate = true;
      (this.poolGeo.attributes as any).pcolor.needsUpdate = true;
    }
  }
}
