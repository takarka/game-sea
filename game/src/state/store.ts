import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoatId, Lang } from '../content/types';
import type { MissionRun } from '../engine/missions';

/**
 * Saved progress (localStorage). Bump SAVE_VERSION and add a step to `migrate`
 * when the shape changes, so players never lose their boats after an update.
 */
export const SAVE_VERSION = 1;

export interface SaveData {
  lang: Lang;
  boat: BoatId;
  boats: BoatId[];
  shells: number;
  stars: number;
  completed: Record<string, number>;
  active: MissionRun | null;
}

interface Session {
  dockedAt: string | null;
  loaded: boolean;
}

interface Store extends SaveData, Session {
  setLang: (l: Lang) => void;
  setDocked: (id: string | null) => void;
  setLoaded: () => void;
  addReward: (shells: number, stars: number) => void;
}

export const useGame = create<Store>()(
  persist(
    (set) => ({
      lang: navigator.language?.startsWith('ru') ? 'ru' : 'kk',
      boat: 'rowboat',
      boats: ['rowboat'],
      shells: 0,
      stars: 0,
      completed: {},
      active: null,
      dockedAt: null,
      loaded: false,
      setLang: (lang) => set({ lang }),
      setDocked: (dockedAt) => set({ dockedAt }),
      setLoaded: () => set({ loaded: true }),
      addReward: (shells, stars) => set((s) => ({ shells: s.shells + shells, stars: s.stars + stars })),
    }),
    {
      name: 'kapitan-daulet-save',
      version: SAVE_VERSION,
      partialize: (s): SaveData => ({ lang: s.lang, boat: s.boat, boats: s.boats, shells: s.shells, stars: s.stars, completed: s.completed, active: s.active }),
      migrate: (old) => old as SaveData, // v1: nothing to migrate yet
    },
  ),
);
