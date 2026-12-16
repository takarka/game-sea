import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_TIME, isTimeOfDay, type TimeOfDay } from '../engine/presets';
import { DEFAULT_SEASON, isSeason, type SeasonId } from '../content/seasons';

/** What the child picked in the sky panel. `auto` = the sky decides the weather by itself. */
export type WeatherChoice = 'auto' | 'calm' | 'cloudy' | 'rain' | 'storm' | 'fog';
export const WEATHER_CHOICES: readonly WeatherChoice[] = ['auto', 'calm', 'cloudy', 'rain', 'storm', 'fog'];

export interface SkyState {
  time: TimeOfDay;
  weather: WeatherChoice;
  season: SeasonId;
  /** Parents Corner: no lightning flashes and no thunder in a storm. */
  quietStorm: boolean;
  setTime: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherChoice) => void;
  setSeason: (season: SeasonId) => void;
  setQuietStorm: (quiet: boolean) => void;
}

export const useSky = create<SkyState>()(
  persist(
    (set) => ({
      time: DEFAULT_TIME,
      weather: 'auto',
      season: DEFAULT_SEASON,
      quietStorm: false,
      setTime: (time) => set({ time }),
      setWeather: (weather) => set({ weather }),
      setSeason: (season) => set({ season }),
      setQuietStorm: (quietStorm) => set({ quietStorm }),
    }),
    {
      name: 'kapitan-daulet-sky',
      version: 1,
      partialize: (s) => ({ time: s.time, weather: s.weather, season: s.season, quietStorm: s.quietStorm }),
      // a hand-edited or old save must never break the sky
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SkyState>;
        return {
          ...current,
          time: isTimeOfDay(p.time) ? p.time : current.time,
          weather: WEATHER_CHOICES.includes(p.weather as WeatherChoice) ? (p.weather as WeatherChoice) : current.weather,
          season: isSeason(p.season) ? p.season : current.season,
          quietStorm: typeof p.quietStorm === 'boolean' ? p.quietStorm : current.quietStorm,
        };
      },
    },
  ),
);
