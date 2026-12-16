import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_TIME, isTimeOfDay, type TimeOfDay } from '../engine/presets';

/** What the child picked in the sky panel. `auto` = the sky decides the weather by itself. */
export type WeatherChoice = 'auto' | 'calm' | 'cloudy' | 'rain' | 'storm';
export const WEATHER_CHOICES: readonly WeatherChoice[] = ['auto', 'calm', 'cloudy', 'rain', 'storm'];

export interface SkyState {
  time: TimeOfDay;
  weather: WeatherChoice;
  setTime: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherChoice) => void;
}

export const useSky = create<SkyState>()(
  persist(
    (set) => ({
      time: DEFAULT_TIME,
      weather: 'auto',
      setTime: (time) => set({ time }),
      setWeather: (weather) => set({ weather }),
    }),
    {
      name: 'kapitan-daulet-sky',
      version: 1,
      partialize: (s) => ({ time: s.time, weather: s.weather }),
      // a hand-edited or old save must never break the sky
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SkyState>;
        return {
          ...current,
          time: isTimeOfDay(p.time) ? p.time : current.time,
          weather: WEATHER_CHOICES.includes(p.weather as WeatherChoice) ? (p.weather as WeatherChoice) : current.weather,
        };
      },
    },
  ),
);
