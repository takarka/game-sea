import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoatId, KidColor, Lang, MissionStep } from '../content/types';
import { island, mission, levelFor, boat as boatDef, MAX_LEVEL } from '../content';
import { MAX_SPEED_UPGRADE, SPEED_UPGRADE_PRICES } from '../content/workshop';
import { FISH_DELIVERY_PORT, FISH_DELIVERY_SHELLS, FISHING_LEVEL, FISHING_PORT } from '../content/fishing';
import { MOTOR_FUEL_CAPACITY, REFUEL_PRICE } from '../content/fuel';
import { WISH_SECONDS, progress, startMission, wishFor, wishHolds, type GameEvent, type MissionRun, type PassengerWish } from '../engine/missions';
import type { ParcelSpec } from '../content/types';
import { BOTTLE_SHELLS, SEA_STICKERS, earnedStickers, isSticker, missionResidents } from '../content/stickers';

/**
 * Saved progress (localStorage). Bump SAVE_VERSION and add a step to `migrate`
 * when the shape changes, so players never lose their boats after an update.
 */
export const SAVE_VERSION = 7;

/** Old saves → the current shape. Exported for tests. */
export function migrateSave(old: unknown, version: number): SaveData {
  const data = old as SaveData;
  return {
    ...data,
    // missing fields (hand-edited or partial saves) get their defaults too
    boat: data.boat ?? 'rowboat',
    boats: Array.isArray(data.boats) && data.boats.length ? data.boats : ['rowboat'],
    shells: Number.isFinite(data.shells) ? data.shells : 0,
    stars: Number.isFinite(data.stars) ? data.stars : 0,
    completed: data.completed ?? {},
    active: data.active ?? null,
    muted: data.muted ?? false,
    boatColor: data.boatColor ?? null,
    speedLevel: Number.isFinite(data.speedLevel) ? data.speedLevel : 0,
    onboarded: data.onboarded ?? true,
    openAll: data.openAll ?? false,
    sessionLimitMin: data.sessionLimitMin ?? 0,
    fishAboard: version < 5 ? false : (data.fishAboard ?? false),
    motorFuel: version < 6 || !Number.isFinite(data.motorFuel) ? MOTOR_FUEL_CAPACITY : data.motorFuel,
    // stage 7: the album starts with what the player already did (an active mission keeps its step)
    stickers: version < 7 || !Array.isArray(data.stickers) ? earnedStickers(data.completed ?? {}) : data.stickers,
  };
}

/** A small surprise popping up over the sea: a new sticker, or shells from a bottle. */
export interface Toast { key: number; sticker?: string; shells?: number }

export interface SaveData {
  lang: Lang;
  muted: boolean;
  onboarded: boolean;
  /** Parents Corner: every sea, boat and task is open and shells never run out. */
  openAll: boolean;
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
  /** Sticker album (stage 7). */
  stickers: string[];
}

/** A short message from Алем after something happened (a passenger boarded, a parcel loaded…). */
export interface Note { key: number; step: MissionStep; count?: number; total?: number }

/** The mission just finished: the big "well done" screen. */
export interface Celebration {
  missionId: string; shells: number; stars: number; levelUp: number | null;
  /** The passenger's wish came true: `stars` already includes the bonus star. */
  bonus?: PassengerWish;
}

interface Session {
  dockedAt: string | null;
  loaded: boolean;
  /** Task card the child tapped: shows the giver asking for help. */
  offer: string | null;
  note: Note | null;
  celebration: Celebration | null;
  /** Seconds sailed the way the passenger wished (not saved). */
  wishTime: number;
  /** "Gently" mode the child switched on for a passenger who asked to sail quietly. */
  gentle: boolean;
  toast: Toast | null;
}

interface Store extends SaveData, Session {
  setLang: (l: Lang) => void;
  setMuted: (m: boolean) => void;
  setOpenAll: (on: boolean) => void;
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
  /** Stage 7: the child put these parcels into the boat on the pier. */
  loadParcels: (parcels: ParcelSpec[]) => void;
  /** The boat sailed through a floating shell or a bottle. */
  pickup: (kind: 'shell' | 'bottle') => Toast | null;
  /** Put stickers into the album; new ones pop up as a toast. */
  addStickers: (ids: string[]) => void;
  /** Called a few times a second: speed / max speed, seconds passed, the boat is under way. */
  wishTick: (ratio: number, dt: number, moving: boolean) => void;
  setGentle: (on: boolean) => void;
}

/** Shells given when "open everything" is switched on (they are never spent while it is on). */
const OPEN_ALL_SHELLS = 9999;

let noteKey = 0;
let toastKey = 0;

export const useGame = create<Store>()(
  persist(
    (set, get) => ({
      lang: navigator.language?.startsWith('ru') ? 'ru' : 'kk',
      muted: false,
      onboarded: false,
      openAll: false,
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
      stickers: ['island:home'],
      dockedAt: null,
      loaded: false,
      offer: null,
      note: null,
      celebration: null,
      wishTime: 0,
      gentle: false,
      toast: null,
      workshop: false,
      workshopBoat: null,
      setLang: (lang) => set({ lang }),
      setMuted: (muted) => set({ muted }),
      setOpenAll: (openAll) => set((s) => ({ openAll, shells: openAll ? Math.max(s.shells, OPEN_ALL_SHELLS) : s.shells })),
      setDocked: (dockedAt) => {
        set({ dockedAt, offer: null, workshop: false, workshopBoat: null });
        if (dockedAt) {
          if (island(dockedAt)?.port) get().addStickers([`island:${dockedAt}`]);
          get().event({ type: 'docked', island: dockedAt });
        }
      },
      setLoaded: () => set({ loaded: true }),
      addReward: (shells, stars) => set((s) => ({ shells: s.shells + shells, stars: s.stars + stars })),
      keepFish: () => {
        const { fishAboard, dockedAt, stars } = get();
        if (fishAboard || dockedAt !== FISHING_PORT || (get().openAll ? MAX_LEVEL : levelFor(stars)) < FISHING_LEVEL) return false;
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
        const { dockedAt, boat, motorFuel, shells, openAll } = get();
        if (!dockedAt || !island(dockedAt).port?.hasShop || boat !== 'motorboat' || motorFuel >= MOTOR_FUEL_CAPACITY || (!openAll && shells < REFUEL_PRICE)) return false;
        set({ shells: openAll ? shells : shells - REFUEL_PRICE, motorFuel: MOTOR_FUEL_CAPACITY });
        return true;
      },
      showOffer: (offer) => set({ offer }),
      accept: (id) => {
        set({ active: startMission(mission(id)), offer: null, wishTime: 0, gentle: false });
        get().addStickers([`resident:${mission(id).giver}`]);
        const here = get().dockedAt;
        if (here) get().event({ type: 'docked', island: here });
      },
      giveUp: () => set({ active: null, offer: null, gentle: false }),
      event: (ev) => {
        const s = get();
        if (!s.active) return;
        const def = mission(s.active.id);
        const p = progress(def, s.active, ev);
        if (p.run === s.active) return;
        const boarded = p.done.flatMap((d) => d.type === 'board_passenger' ? [d.resident] : []);
        if (boarded.length) get().addStickers(boarded.map((r) => `resident:${r}`));
        if (p.run.finished) {
          const bonus = p.run.wish && p.run.wishMet ? p.run.wish : undefined;
          const won = def.reward.stars + (bonus ? 1 : 0);
          const stars = s.stars + won;
          const before = levelFor(s.stars), after = levelFor(stars);
          set({
            active: null,
            shells: s.shells + def.reward.shells,
            stars,
            completed: { ...s.completed, [def.id]: (s.completed[def.id] ?? 0) + 1 },
            celebration: { missionId: def.id, shells: def.reward.shells, stars: won, levelUp: after > before ? after : null, bonus },
            note: null,
            gentle: false,
          });
          get().addStickers(missionResidents(def).map((r) => `resident:${r}`));
          return;
        }
        let run = p.run;
        // a passenger just got in: sometimes they wish for a gentle or a fast trip
        if (boarded.length && !run.wish) {
          const wish = wishFor(def.id, s.completed[def.id] ?? 0);
          if (wish) { run = { ...run, wish, wishMet: false }; set({ wishTime: 0 }); }
        }
        const step = p.done.length ? p.done[p.done.length - 1] : p.collectedNow ? def.steps[p.run.step] : null;
        const total = step?.type === 'collect' ? step.count : undefined;
        set({
          active: run,
          note: step ? { key: ++noteKey, step, count: total ? p.run.collected : undefined, total } : s.note,
        });
      },
      loadParcels: (parcels) => {
        const here = get().dockedAt;
        if (here) get().event({ type: 'loaded', island: here, parcels });
      },
      pickup: (kind) => {
        const s = get();
        if (kind === 'shell') { set({ shells: s.shells + 1 }); return null; }
        const sticker = SEA_STICKERS.find((id) => !s.stickers.includes(id));
        if (sticker) { get().addStickers([sticker]); return get().toast; }
        const toast = { key: ++toastKey, shells: BOTTLE_SHELLS };
        set({ shells: s.shells + BOTTLE_SHELLS, toast });
        return toast;
      },
      addStickers: (ids) => {
        const s = get();
        const fresh = [...new Set(ids)].filter((id) => isSticker(id) && !s.stickers.includes(id));
        if (!fresh.length) return;
        set({ stickers: [...s.stickers, ...fresh], toast: { key: ++toastKey, sticker: fresh[0] } });
      },
      wishTick: (ratio, dt, moving) => {
        const s = get(), run = s.active;
        if (!run?.wish || run.wishMet || !run.aboard.length || !moving || !wishHolds(run.wish, ratio)) return;
        const wishTime = s.wishTime + dt;
        if (wishTime >= WISH_SECONDS) set({ wishTime, active: { ...run, wishMet: true }, gentle: false });
        else set({ wishTime });
      },
      setGentle: (gentle) => set({ gentle }),
      closeCelebration: () => set({ celebration: null }),
      openWorkshop: (workshop) => set((s) => ({ workshop, workshopBoat: workshop ? s.boat : null })),
      setWorkshopBoat: (workshopBoat) => set({ workshopBoat }),
      buyBoat: (id) => {
        const s = get(), def = boatDef(id);
        if (s.boats.includes(id)) return 'owned';
        if (!s.openAll && levelFor(s.stars) < def.level) return 'level';
        if (!s.openAll && s.shells < def.price) return 'shells';
        set({ shells: s.openAll ? s.shells : s.shells - def.price, boats: [...s.boats, id], boat: id });
        return 'ok';
      },
      selectBoat: (id) => { if (get().boats.includes(id)) set({ boat: id }); },
      paintBoat: (boatColor) => set({ boatColor }),
      upgradeSpeed: () => {
        const s = get();
        if (s.speedLevel >= MAX_SPEED_UPGRADE) return 'max';
        const price = SPEED_UPGRADE_PRICES[s.speedLevel];
        if (!s.openAll && s.shells < price) return 'shells';
        set({ shells: s.openAll ? s.shells : s.shells - price, speedLevel: s.speedLevel + 1 });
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
        stickers: ['island:home'],
        wishTime: 0,
        gentle: false,
        toast: null,
      }),
    }),
    {
      name: 'kapitan-daulet-save',
      version: SAVE_VERSION,
      partialize: (s): SaveData => ({
        lang: s.lang, muted: s.muted, onboarded: s.onboarded, openAll: s.openAll, sessionLimitMin: s.sessionLimitMin,
        boat: s.boat, boats: s.boats,
        boatColor: s.boatColor, speedLevel: s.speedLevel,
        shells: s.shells, stars: s.stars, completed: s.completed, active: s.active, fishAboard: s.fishAboard, motorFuel: s.motorFuel,
        stickers: s.stickers,
      }),
      migrate: migrateSave,
      // a current-version save with missing fields (hand-edited, partial) still gets safe defaults
      merge: (persisted, current) => (persisted ? { ...current, ...migrateSave(persisted, SAVE_VERSION) } : current),
    },
  ),
);

/** Captain level the game acts on: the real one, or the top one while "open everything" is on. */
export const useCaptainLevel = (): number => useGame((s) => (s.openAll ? MAX_LEVEL : levelFor(s.stars)));
