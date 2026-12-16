import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoatId, KidColor, Lang, MissionStep } from '../content/types';
import { island, mission, levelFor, boat as boatDef } from '../content';
import { MAX_SPEED_UPGRADE, SPEED_UPGRADE_PRICES } from '../content/workshop';
import { FISH_DELIVERY_PORT, FISH_DELIVERY_SHELLS, FISHING_LEVEL, FISHING_PORT } from '../content/fishing';
import { MOTOR_FUEL_CAPACITY, REFUEL_PRICE } from '../content/fuel';
import { progress, startMission, type GameEvent, type MissionRun } from '../engine/missions';

/**
 * Saved progress (localStorage). Bump SAVE_VERSION and add a step to `migrate`
 * when the shape changes, so players never lose their boats after an update.
 */
export const SAVE_VERSION = 6;

export interface SaveData {
  lang: Lang;
  muted: boolean;
  onboarded: boolean;
  sessionLimitMin: 0 | 10 | 15;
  boat: BoatId;
  boats: BoatId[];
  boatColor: KidColor | null;
  speedLevel: number;
  shells: number;
  stars: number;
  completed: Record<string, number>;
  active: MissionRun | null;
  fishAboard: boolean;
  motorFuel: number;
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
  keepFish: () => boolean;
  deliverFish: () => boolean;
  consumeMotorFuel: (units: number) => void;
  refuelMotorboat: () => boolean;
  showOffer: (id: string | null) => void;
  /** Take the task; steps at the current port (e.g. a passenger waiting here) happen right away. */
  accept: (id: string) => void;
  giveUp: () => void;
  /** Something happened in the world. */
  event: (ev: GameEvent) => void;
  closeCelebration: () => void;
  workshop: boolean;
  workshopBoat: BoatId | null;
  openWorkshop: (open: boolean) => void;
  setWorkshopBoat: (id: BoatId | null) => void;
  /** Buy a boat in the workshop (enough shells and level) and sail it right away. */
  buyBoat: (id: BoatId) => 'ok' | 'shells' | 'level' | 'owned';
  selectBoat: (id: BoatId) => void;
  paintBoat: (color: KidColor | null) => void;
  upgradeSpeed: () => 'ok' | 'shells' | 'max';
  finishRepair: (reward?: number) => void;
  completeOnboarding: () => void;
  setSessionLimit: (min: 0 | 10 | 15) => void;
  resetProgress: () => void;
}

let noteKey = 0;

export const useGame = create<Store>()(
  persist(
    (set, get) => ({
      lang: navigator.language?.startsWith('ru') ? 'ru' : 'kk',
      muted: false,
      onboarded: false,
      sessionLimitMin: 0,
      boat: 'rowboat',
      boats: ['rowboat'],
      boatColor: null,
      speedLevel: 0,
      shells: 0,
      stars: 0,
      completed: {},
      active: null,
      fishAboard: false,
      motorFuel: MOTOR_FUEL_CAPACITY,
      dockedAt: null,
      loaded: false,
      offer: null,
      note: null,
      celebration: null,
      workshop: false,
      workshopBoat: null,
      setLang: (lang) => set({ lang }),
      setMuted: (muted) => set({ muted }),
      setDocked: (dockedAt) => {
        set({ dockedAt, offer: null, workshop: false, workshopBoat: null });
        if (dockedAt) get().event({ type: 'docked', island: dockedAt });
      },
      setLoaded: () => set({ loaded: true }),
      addReward: (shells, stars) => set((s) => ({ shells: s.shells + shells, stars: s.stars + stars })),
      keepFish: () => {
        const { fishAboard, dockedAt, stars } = get();
        if (fishAboard || dockedAt !== FISHING_PORT || levelFor(stars) < FISHING_LEVEL) return false;
        set({ fishAboard: true });
        return true;
      },
      deliverFish: () => {
        const { fishAboard, dockedAt, shells } = get();
        if (!fishAboard || dockedAt !== FISH_DELIVERY_PORT) return false;
        set({ fishAboard: false, shells: shells + FISH_DELIVERY_SHELLS });
        return true;
      },
      consumeMotorFuel: (units) => set((s) => ({ motorFuel: Math.max(0, s.motorFuel - units) })),
      refuelMotorboat: () => {
        const { dockedAt, boat, motorFuel, shells } = get();
        if (!dockedAt || !island(dockedAt).port?.hasShop || boat !== 'motorboat' || motorFuel >= MOTOR_FUEL_CAPACITY || shells < REFUEL_PRICE) return false;
        set({ shells: shells - REFUEL_PRICE, motorFuel: MOTOR_FUEL_CAPACITY });
        return true;
      },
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
      openWorkshop: (workshop) => set((s) => ({ workshop, workshopBoat: workshop ? s.boat : null })),
      setWorkshopBoat: (workshopBoat) => set({ workshopBoat }),
      buyBoat: (id) => {
        const s = get(), def = boatDef(id);
        if (s.boats.includes(id)) return 'owned';
        if (levelFor(s.stars) < def.level) return 'level';
        if (s.shells < def.price) return 'shells';
        set({ shells: s.shells - def.price, boats: [...s.boats, id], boat: id });
        return 'ok';
      },
      selectBoat: (id) => { if (get().boats.includes(id)) set({ boat: id }); },
      paintBoat: (boatColor) => set({ boatColor }),
      upgradeSpeed: () => {
        const s = get();
        if (s.speedLevel >= MAX_SPEED_UPGRADE) return 'max';
        const price = SPEED_UPGRADE_PRICES[s.speedLevel];
        if (s.shells < price) return 'shells';
        set({ shells: s.shells - price, speedLevel: s.speedLevel + 1 });
        return 'ok';
      },
      finishRepair: (reward = 2) => set((s) => ({ shells: s.shells + reward })),
      completeOnboarding: () => set({ onboarded: true }),
      setSessionLimit: (sessionLimitMin) => set({ sessionLimitMin }),
      resetProgress: () => set({
        boat: 'rowboat',
        boats: ['rowboat'],
        boatColor: null,
        speedLevel: 0,
        shells: 0,
        stars: 0,
        completed: {},
        active: null,
        fishAboard: false,
        motorFuel: MOTOR_FUEL_CAPACITY,
        offer: null,
        note: null,
        celebration: null,
        workshop: false,
        workshopBoat: null,
        onboarded: false,
      }),
    }),
    {
      name: 'kapitan-daulet-save',
      version: SAVE_VERSION,
      partialize: (s): SaveData => ({
        lang: s.lang, muted: s.muted, onboarded: s.onboarded, sessionLimitMin: s.sessionLimitMin,
        boat: s.boat, boats: s.boats,
        boatColor: s.boatColor, speedLevel: s.speedLevel,
        shells: s.shells, stars: s.stars, completed: s.completed, active: s.active, fishAboard: s.fishAboard, motorFuel: s.motorFuel,
      }),
      migrate: (old, version) => {
        const data = old as SaveData;
        return {
          ...data,
          muted: version < 2 ? (data.muted ?? false) : data.muted,
          boatColor: version < 3 ? (data.boatColor ?? null) : data.boatColor,
          speedLevel: version < 3 ? (data.speedLevel ?? 0) : data.speedLevel,
          onboarded: version < 4 ? (data.onboarded ?? true) : data.onboarded,
          sessionLimitMin: version < 4 ? (data.sessionLimitMin ?? 0) : data.sessionLimitMin,
          fishAboard: version < 5 ? false : data.fishAboard,
          motorFuel: version < 6 ? MOTOR_FUEL_CAPACITY : data.motorFuel,
        };
      },
    },
  ),
);
