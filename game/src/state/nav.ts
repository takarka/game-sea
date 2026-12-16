import { create } from 'zustand';

export interface NavBearing {
  angleDeg: number;
  distance: number;
}

interface NavState {
  nav: NavBearing | null;
  setNav: (next: NavBearing | null) => void;
}

export const useNav = create<NavState>((set) => ({
  nav: null,
  setNav: (next) =>
    set((s) => {
      if (!next && !s.nav) return s;
      if (
        next &&
        s.nav &&
        Math.abs(next.angleDeg - s.nav.angleDeg) < 2 &&
        Math.abs(next.distance - s.nav.distance) < 1
      ) {
        return s;
      }
      return { nav: next };
    }),
}));
