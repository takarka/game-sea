import { useEffect, useLayoutEffect, useReducer, useRef, type ReactNode } from 'react';
import type { PortPlace } from '../engine/game';
import { usePortMarks, type ScreenMark } from '../state/portMarks';
import { Medal } from './kit';
import type { IconName } from './UiIcon';

export interface PortMarkerItem {
  place: PortPlace;
  label: string;
  icon?: IconName;
  face?: ReactNode;
  badge?: ReactNode;
  /** Greyed: there is something here, but not now (e.g. the board while a task is running). */
  dim?: boolean;
  /** Leaf green face: a "do it" action (fish delivery). */
  leaf?: boolean;
  onOpen: () => void;
}

/** Marker box: medal plus its little pin tail; the tail tip points at the building. */
const W = 68, H = 78, GAP = 6;
type Rect = { l: number; t: number; r: number; b: number };
const overlaps = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/** HUD corners the markers must not cover. */
function blockedRects(): Rect[] {
  return [...document.querySelectorAll('.hud-tl, .hud-tr, .mission-chip, .hud-br, .note')].map((el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left - GAP, t: r.top - GAP, r: r.right + GAP, b: r.bottom + GAP };
  });
}

/** Keeps markers on screen, out of the HUD corners and apart from each other. Returns top-left corners. */
function layout(marks: { x: number; y: number }[], width: number, height: number): { x: number; y: number }[] {
  const pad = 8;
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min(Math.max(p.x, pad), width - pad - W),
    y: Math.min(Math.max(p.y, pad), height - pad - H),
  });
  const blocked = blockedRects();
  let boxes = marks.map((m) => clamp({ x: m.x - W / 2, y: m.y - H }));
  for (let pass = 0; pass < 4; pass++) {
    // spread markers that sit on each other (fallbacks share one point)
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const dx = W + GAP - Math.abs(a.x - b.x), dy = H - Math.abs(a.y - b.y);
        if (dx > 0 && dy > 0) {
          const s = a.x < b.x || (a.x === b.x && i < j) ? -1 : 1;
          a.x += (s * dx) / 2; b.x -= (s * dx) / 2;
        }
      }
    }
    // step out of the HUD corners: the nearest free spot reachable with one or two moves
    boxes = boxes.map((box) => {
      const p = clamp(box);
      const free = (m: { x: number; y: number }) => !blocked.some((r) => overlaps({ l: m.x, t: m.y, r: m.x + W, b: m.y + H }, r));
      if (free(p)) return p;
      const onScreen = (m: { x: number; y: number }) => m.x >= pad && m.y >= pad && m.x + W <= width - pad && m.y + H <= height - pad;
      const movesFrom = (q: { x: number; y: number }) => blocked.flatMap((r) => [
        { x: q.x, y: r.b }, { x: q.x, y: r.t - H }, { x: r.r, y: q.y }, { x: r.l - W, y: q.y },
      ]);
      const first = movesFrom(p);
      const candidates = [...first, ...first.flatMap(movesFrom)].filter((m) => onScreen(m) && free(m));
      if (!candidates.length) return p;
      return candidates.reduce((best, m) => Math.hypot(m.x - p.x, m.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? m : best);
    });
  }
  return boxes;
}

/**
 * Medals hanging above the moored port's buildings (workshop, shop, task board) and on the pier.
 * Positions come from the 3D scene (GameView projects the anchors about 10 times a second).
 */
export function PortMarkers({ island, items }: { island: string; items: PortMarkerItem[] }) {
  const marks = usePortMarks((s) => (s.island === island ? s.marks : null));
  // the layout reads the HUD corners from the DOM, so it runs after each commit and a few times a second
  // (Alem's note or the task chip can appear without this component re-rendering)
  const boxesRef = useRef<{ x: number; y: number }[]>([]);
  const [, relayout] = useReducer((n: number) => n + 1, 0);
  const shownRef = useRef<{ x: number; y: number }[]>([]);
  const update = () => {
    const next = layout(shownRef.current, innerWidth, innerHeight);
    const prev = boxesRef.current;
    if (next.length !== prev.length || next.some((b, i) => Math.abs(b.x - prev[i].x) > 0.5 || Math.abs(b.y - prev[i].y) > 0.5)) {
      boxesRef.current = next;
      relayout();
    }
  };
  useLayoutEffect(update);
  useEffect(() => {
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!marks?.length) { shownRef.current = []; return null; }
  const byPlace = new Map<PortPlace, ScreenMark>(marks.map((m) => [m.place, m]));
  const shown = items.flatMap((item) => {
    const mark = byPlace.get(item.place) ?? byPlace.get('pier');
    return mark ? [{ item, mark }] : [];
  });
  shownRef.current = shown.map(({ mark }) => mark);
  const boxes = boxesRef.current.length === shown.length ? boxesRef.current : layout(shownRef.current, innerWidth, innerHeight);
  return (
    <div className="port-marks">
      {shown.map(({ item }, i) => (
        <div key={item.place} data-place={item.place} className={['port-mark', item.dim && 'is-dim', item.leaf && 'is-leaf'].filter(Boolean).join(' ')}
          style={{ transform: `translate(${Math.round(boxes[i].x)}px, ${Math.round(boxes[i].y)}px)` }}>
          <Medal icon={item.icon} face={item.face} label={item.label} badge={item.badge} onClick={item.onOpen} />
          <span className="port-mark-tail" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}
