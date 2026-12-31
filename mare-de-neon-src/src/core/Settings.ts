import type { GfxToggles, Quality } from "./types";

export interface QualityPreset {
  pixelRatioCap: number;
  shadowMapSize: number;
  drawDistance: number; // fog far
  trafficCount: number;
  pedestrianCount: number;
  toggles: GfxToggles;
}

export const PRESETS: Record<Quality, QualityPreset> = {
  LOW: {
    pixelRatioCap: 1,
    shadowMapSize: 1024,
    drawDistance: 420,
    trafficCount: 10,
    pedestrianCount: 14,
    toggles: {
      shadows: true, // basic single-cascade shadow
      bloom: false,
      reflections: false,
      volumetric: false,
      motionBlur: false,
      particles: false,
      rain: false,
    },
  },
  MEDIUM: {
    pixelRatioCap: 1.5,
    shadowMapSize: 2048,
    drawDistance: 650,
    trafficCount: 18,
    pedestrianCount: 26,
    toggles: {
      shadows: true,
      bloom: true,
      reflections: false,
      volumetric: false,
      motionBlur: false,
      particles: true,
      rain: true,
    },
  },
  HIGH: {
    pixelRatioCap: 2,
    shadowMapSize: 4096,
    drawDistance: 900,
    trafficCount: 26,
    pedestrianCount: 40,
    toggles: {
      shadows: true,
      bloom: true,
      reflections: true,
      volumetric: true,
      motionBlur: true,
      particles: true,
      rain: true,
    },
  },
};

export class Settings {
  quality: Quality = "MEDIUM";
  toggles: GfxToggles = { ...PRESETS.MEDIUM.toggles };

  get preset(): QualityPreset {
    return PRESETS[this.quality];
  }

  applyQuality(q: Quality) {
    this.quality = q;
    this.toggles = { ...PRESETS[q].toggles };
  }
}
