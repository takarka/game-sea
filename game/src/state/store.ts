import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoatId, Lang, MissionStep } from '../content/types';
import { mission, levelFor, boat as boatDef } from '../content';
import { progress, startMission, type GameEvent, type MissionRun } from '../engine/missions';

/**
 * Saved progress (localStorage). Bump SAVE_VERSION and add a step to `migrate`
 * when the shape changes, so players never lose their boats after an update.
 */
export const SAVE_VERSION = 2;

export interface SaveData {
  lang: Lang;
  muted: boolean;
  boat: BoatId;
  boats: BoatId[];
  shells: number;
  stars: number;
  completed: Record<string, number>;
  active: MissionRun | null;
}

/** A short message from Алем after something happened (a passenger boarded, a parcel loaded…). */
export interface Note { key: number; step: MissionStep; count?: number; total?: number }

/** The mission just finished: the big "well done" screen. */
export interface Celebration { missionId: string; shells: number; stars: number; levelUp: number | null }

interface Session {
  dockedAt: string | null;
  loaded: boolean;
  /** Task card the child tapped: shows the giver asking for help. */
  offer: string | null;
  note: Note | null;
  celebration: Celebration | null;
}

interface Store extends SaveData, Session {
  setLang: (l: Lang) => void;
  setMuted: (m: boolean) => void;
  setDocked: (id: string | null) => void;
  setLoaded: () => void;
  addReward: (shells: number, stars: number) => void;
  showOffer: (id: string | null) => void;
  /** Take the task; steps at the current port (e.g. a passenger waiting here) happen right away. */
  accept: (id: string) => void;
  giveUp: () => void;
  /** Something happened in the world. */
  event: (ev: GameEvent) => void;
  closeCelebration: () => void;
  workshop: boolean;
  openWorkshop: (open: boolean) => void;
  /** Buy a boat in the workshop (enough shells and level) and sail it right away. */
  buyBoat: (id: BoatId) => 'ok' | 'shells' | 'level' | 'owned';
  selectBoat: (id: BoatId) => void;
}

let noteKey = 0;

export const useGame = create<Store>()(
  persist(
    (set, get) => ({
      lang: navigator.language?.startsWith('ru') ? 'ru' : 'kk',
      muted: false,
      boat: 'rowboat',
      boats: ['rowboat'],
      shells: 0,
      stars: 0,
      completed: {},
      active: null,
      dockedAt: null,
      loaded: false,
      offer: null,
      note: null,
      celebration: null,
      workshop: false,
      setLang: (lang) => set({ lang }),
      setMuted: (muted) => set({ muted }),
      setDocked: (dockedAt) => {
        set({ dockedAt, offer: null, workshop: false });
        if (dockedAt) get().event({ type: 'docked', island: dockedAt });
      },
      setLoaded: () => set({ loaded: true }),
      addReward: (shells, stars) => set((s) => ({ shells: s.shells + shells, stars: s.stars + stars })),
      showOffer: (offer) => set({ offer }),
      accept: (id) => {
        set({ active: startMission(mission(id)), offer: null });
        const here = get().dockedAt;
        if (here) get().event({ type: 'docked', island: here });
      },
      giveUp: () => set({ active: null, offer: null }),
      event: (ev) => {
        const s = get();
        if (!s.active) return;
        const def = mission(s.active.id);
        const p = progress(def, s.active, ev);
        if (p.run === s.active) return;
        if (p.run.finished) {
          const stars = s.stars + def.reward.stars;
          const before = levelFor(s.stars), after = levelFor(stars);
          set({
            active: null,
            shells: s.shells + def.reward.shells,
            stars,
            completed: { ...s.completed, [def.id]: (s.completed[def.id] ?? 0) + 1 },
            celebration: { missionId: def.id, shells: def.reward.shells, stars: def.reward.stars, levelUp: after > before ? after : null },
            note: null,
          });
          return;
        }
        const step = p.done.length ? p.done[p.done.length - 1] : p.collectedNow ? def.steps[p.run.step] : null;
        const total = step?.type === 'collect' ? step.count : undefined;
        set({
          active: p.run,
          note: step ? { key: ++noteKey, step, count: total ? p.run.collected : undefined, total } : s.note,
        });
      },
      closeCelebration: () => set({ celebration: null }),
      openWorkshop: (workshop) => set({ workshop }),
      buyBoat: (id) => {
        const s = get(), def = boatDef(id);
        if (s.boats.includes(id)) return 'owned';
        if (levelFor(s.stars) < def.level) return 'level';
        if (s.shells < def.price) return 'shells';
        set({ shells: s.shells - def.price, boats: [...s.boats, id], boat: id });
        return 'ok';
      },
      selectBoat: (id) => { if (get().boats.includes(id)) set({ boat: id }); },
    }),
    {
      name: 'kapitan-daulet-save',
      version: SAVE_VERSION,
      partialize: (s): SaveData => ({ lang: s.lang, muted: s.muted, boat: s.boat, boats: s.boats, shells: s.shells, stars: s.stars, completed: s.completed, active: s.active }),
      migrate: (old, version) => {
        const data = old as SaveData;
        return version < 2 ? { ...data, muted: data.muted ?? false } : data;
      },
    },
  ),
);
