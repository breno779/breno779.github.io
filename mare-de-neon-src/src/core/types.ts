import * as THREE from "three";

export type Quality = "LOW" | "MEDIUM" | "HIGH";

export interface GfxToggles {
  shadows: boolean;
  bloom: boolean;
  reflections: boolean; // planar water/puddle reflections
  volumetric: boolean; // light-shaft approximation
  motionBlur: boolean;
  particles: boolean;
  rain: boolean;
}

export interface SaveData {
  version: number;
  protagonist: string;
  money: number;
  posX: number;
  posZ: number;
  timeOfDay: number; // 0..24
  missionIndex: number; // next mission to play
  completed: number[]; // completed mission ids
  ownedUpgrades: string[];
  quality: Quality;
  toggles: GfxToggles;
  stats: { distance: number; busted: number; missionsDone: number };
}

/** A solid axis-aligned collider in the collision world. */
export interface Box {
  min: THREE.Vector2; // x,z
  max: THREE.Vector2;
  top: number; // y of walkable top (for platforms/ground), optional use
  solid: boolean; // blocks movement
}

export interface InteractTarget {
  kind: "vehicle" | "workshop" | "pickup" | "mission";
  position: THREE.Vector3;
  radius: number;
  label: string;
  onInteract: () => void;
}
