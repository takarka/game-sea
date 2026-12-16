import { create } from 'zustand';
import type { PortPlace } from '../engine/game';

/** A port place projected to the screen (CSS pixels). `fallback`: its building is out of view. */
export interface ScreenMark { place: PortPlace; x: number; y: number; fallback: boolean }

interface PortMarksState {
  /** Island the marks belong to; null while sailing. */
  island: string | null;
  marks: ScreenMark[];
  /** The player tapped a building in the 3D scene. `key` changes on every tap. */
  picked: { place: PortPlace; key: number } | null;
  setMarks: (island: string | null, marks: ScreenMark[]) => void;
  pick: (place: PortPlace) => void;
}

const same = (a: ScreenMark[], b: ScreenMark[]) =>
  a.length === b.length && a.every((m, i) => m.place === b[i].place && m.fallback === b[i].fallback
    && Math.abs(m.x - b[i].x) < 1 && Math.abs(m.y - b[i].y) < 1);

/** Screen positions of the moored port's markers, written by GameView about 10 times a second. */
export const usePortMarks = create<PortMarksState>((set) => ({
  island: null,
  marks: [],
  picked: null,
  setMarks: (island, marks) => set((s) => (s.island === island && same(s.marks, marks) ? s : { island, marks })),
  pick: (place) => set((s) => ({ picked: { place, key: (s.picked?.key ?? 0) + 1 } })),
}));
