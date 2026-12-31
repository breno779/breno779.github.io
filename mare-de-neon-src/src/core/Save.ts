import type { SaveData } from "./types";

const KEY = "mare-de-neon:save:v1";

export const PROTAGONIST = "Vera Solano";

export function defaultSave(): SaveData {
  return {
    version: 1,
    protagonist: PROTAGONIST,
    money: 350,
    posX: 0,
    posZ: 40,
    timeOfDay: 7.5,
    missionIndex: 0,
    completed: [],
    ownedUpgrades: [],
    quality: "MEDIUM",
    toggles: {
      shadows: true, bloom: true, reflections: false,
      volumetric: false, motionBlur: false, particles: true, rain: true,
    },
    stats: { distance: 0, busted: 0, missionsDone: 0 },
  };
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (!data || data.version !== 1) return null;
    return { ...defaultSave(), ...data };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function hasSave(): boolean {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
