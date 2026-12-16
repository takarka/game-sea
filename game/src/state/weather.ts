import { create } from 'zustand';
import type { WeatherKind } from '../engine/weather';

/** Runtime weather for the HUD (not saved). Written by the game only when something changes. */
export interface WeatherUi {
  kind: WeatherKind;
  rainbow: boolean;
  fog: boolean;
  /** Alem's one-off line: rain started / look, a rainbow. */
  line: { key: number; id: 'rain' | 'rainbow' } | null;
  setKind: (kind: WeatherKind) => void;
  setRainbow: (rainbow: boolean) => void;
  setFog: (fog: boolean) => void;
  say: (id: 'rain' | 'rainbow') => void;
}

export const useWeather = create<WeatherUi>((set) => ({
  kind: 'calm',
  rainbow: false,
  fog: false,
  line: null,
  setKind: (kind) => set({ kind }),
  setRainbow: (rainbow) => set({ rainbow }),
  setFog: (fog) => set({ fog }),
  say: (id) => set({ line: { key: Date.now(), id } }),
}));
