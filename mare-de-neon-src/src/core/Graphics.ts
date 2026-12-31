import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { AfterimagePass } from "three/examples/jsm/postprocessing/AfterimagePass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Settings } from "./Settings";
import type { GfxToggles } from "./types";

/** Owns the WebGL renderer, the image-based-lighting environment (IBL) and an
 *  optional post-processing chain (HDR bloom + a cheap afterimage motion-blur).
 *  Everything degrades gracefully: if post-processing can't initialise we fall
 *  back to a direct render so the game always runs. */
export class Graphics {
  renderer: THREE.WebGLRenderer;
  envMap: THREE.Texture | null = null;
  private composer: EffectComposer | null = null;
  private renderPass!: RenderPass;
  private bloomPass!: UnrealBloomPass;
  private afterimage!: AfterimagePass;
  private usePost = false;
  private motionAmount = 0;

  constructor(private canvas: HTMLCanvasElement, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private settings: Settings) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.buildEnv();
    this.applyQuality();
    this.setupPost();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private buildEnv() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.envMap = env.texture;
      this.scene.environment = this.envMap;
    } catch { this.envMap = null; }
  }

  private setupPost() {
    try {
      this.composer = new EffectComposer(this.renderer);
      this.renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(this.renderPass);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.5, 0.85);
      this.composer.addPass(this.bloomPass);
      this.afterimage = new AfterimagePass(0.82);
      this.composer.addPass(this.afterimage);
      this.applyToggles(this.settings.toggles);
    } catch (e) {
      console.warn("Post-processing indisponível, usando render direto.", e);
      this.composer = null;
    }
  }

  applyQuality() {
    const p = this.settings.preset;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, p.pixelRatioCap));
    this.renderer.shadowMap.enabled = this.settings.toggles.shadows;
    this.applyToggles(this.settings.toggles);
    this.resize();
  }

  applyToggles(t: GfxToggles) {
    this.renderer.shadowMap.enabled = t.shadows;
    if (this.composer && this.bloomPass && this.afterimage) {
      this.bloomPass.enabled = t.bloom;
      this.afterimage.enabled = t.motionBlur;
      this.usePost = t.bloom || t.motionBlur;
    } else {
      this.usePost = false;
    }
  }

  setShadowMapSize(size: number) {
    // applied on the sun light externally; kept for API symmetry
    void size;
  }

  /** feed current speed (0..1) to scale motion blur each frame. */
  setMotion(amount01: number) {
    this.motionAmount = amount01;
    if (this.afterimage && this.afterimage.enabled) {
      // uniform 'damp' controls persistence
      (this.afterimage.uniforms as any)["damp"].value = 0.6 + amount01 * 0.32;
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = this.renderer.getPixelRatio();
    if (this.composer) {
      this.composer.setSize(w, h);
      this.composer.setPixelRatio(pr);
      if (this.bloomPass) this.bloomPass.setSize(w * pr, h * pr);
    }
  }

  render() {
    if (this.usePost && this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
