import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { mission } from '../content';
import type { KidColor, ParcelSpec } from '../content/types';
import { canLoad, dockBoxes, expandParcels, stillNeeded } from '../engine/loading';
import { pendingLoad } from '../engine/missions';
import { useGame } from '../state/store';
import { CardPic, Portrait } from './icons';
import './depth.css';

const colorKey = (c: KidColor) => `color${c[0].toUpperCase()}${c.slice(1)}`;
const PARCEL: Record<KidColor, string> = { red: '#e2483a', blue: '#3b7be0', yellow: '#ffc93d', green: '#4cb050', orange: '#ff8a2a', purple: '#9a5bd6', pink: '#ff8fb8', white: '#f4f4f4' };

/**
 * «Причал»: when the task waits for parcels at this pier, boxes of several colours stand here.
 * The child taps (or drags) the right ones into the boat. A wrong box wobbles back and Алем
 * says which one we need; nothing is lost. When the boat holds all of them, the step is done.
 */
export function LoadingDock() {
  const active = useGame((s) => s.active);
  const dockedAt = useGame((s) => s.dockedAt);
  const workshop = useGame((s) => s.workshop);
  const need = active && dockedAt && !workshop ? pendingLoad(mission(active.id), active, dockedAt) : null;
  if (!need || !active) return null;
  return <DockPanel key={`${active.id}:${active.step}:${dockedAt}`} need={need} seed={`${active.id}:${active.step}`} />;
}

type BoxState = 'dock' | 'fly' | 'in';

function DockPanel({ need, seed }: { need: ParcelSpec[]; seed: string }) {
  const { t } = useTranslation();
  const loadParcels = useGame((s) => s.loadParcels);
  const boxes = useMemo(() => dockBoxes(need, seed), [need, seed]);
  const slots = useMemo(() => expandParcels(need), [need]);
  const [state, setState] = useState<BoxState[]>(() => boxes.map(() => 'dock'));
  const [loaded, setLoaded] = useState<KidColor[]>([]);
  const [wobble, setWobble] = useState<{ i: number; key: number } | null>(null);
  const [say, setSay] = useState<{ text: string; key: number }>({ text: t('loadAsk'), key: 0 });
  const boatRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const boxRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  /** Boxes already on their way into the boat (state updates lag behind quick taps). */
  const committed = useRef<KidColor[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };

  // which slot each loaded box fills: the first empty slot of its colour
  const filled = useMemo(() => {
    const out = slots.map(() => false);
    for (const c of loaded) { const k = slots.findIndex((s, j) => s === c && !out[j]); if (k >= 0) out[k] = true; }
    return out;
  }, [slots, loaded]);

  const tryBox = (i: number) => {
    if (state[i] !== 'dock') return;
    const color = boxes[i];
    const el = boxRefs.current[i];
    if (!canLoad(need, committed.current, color)) {
      if (el) el.style.transform = '';
      setWobble({ i, key: Date.now() });
      const missing = stillNeeded(need, committed.current)[0];
      setSay({ text: t('loadWrong', { color: t(colorKey(missing)) }), key: Date.now() });
      return;
    }
    // fly into the slot of this colour that the box will fill
    const nth = committed.current.filter((c) => c === color).length;
    const slot = slotRefs.current[slots.map((s, j) => (s === color ? j : -1)).filter((j) => j >= 0)[nth]];
    const next = [...committed.current, color];
    committed.current = next;
    if (el && slot) {
      const a = el.getBoundingClientRect(), b = slot.getBoundingClientRect();
      const cur = new DOMMatrixReadOnly(getComputedStyle(el).transform === 'none' ? undefined : getComputedStyle(el).transform);
      el.style.setProperty('--fx', `${b.left + b.width / 2 - (a.left + a.width / 2) + cur.m41}px`);
      el.style.setProperty('--fy', `${b.top + b.height / 2 - (a.top + a.height / 2) + cur.m42}px`);
      el.style.transform = '';
    }
    soundscape.playSfx('collect');
    setState((s) => s.map((v, k) => (k === i ? 'fly' : v)));
    later(420, () => {
      setState((s) => s.map((v, k) => (k === i ? 'in' : v)));
      setLoaded((l) => [...l, color]);
      setSay({ text: t('loadGood'), key: Date.now() });
      if (!stillNeeded(need, next).length) later(650, () => { soundscape.playSfx('dock'); loadParcels(need); });
    });
  };

  // drag a box: it follows the finger; let go over the boat to load it, a short tap loads it too
  const down = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (state[i] !== 'dock') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { i, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 10) return;
    d.moved = true;
    const el = boxRefs.current[d.i];
    if (el) el.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`;
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const el = boxRefs.current[d.i];
    if (!d.moved) { tryBox(d.i); return; }
    const r = boatRef.current?.getBoundingClientRect();
    const over = r && e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 30 && e.clientY < r.bottom + 20;
    if (over) tryBox(d.i);
    else if (el) el.style.transform = '';
  };
  const cancel = () => {
    const d = drag.current;
    drag.current = null;
    const el = d && boxRefs.current[d.i];
    if (el) el.style.transform = '';
  };

  return (
    <section className="dock" aria-label={t('loadAsk')}>
      <div className="dock-say" key={say.key} role="status">
        <Portrait id="alem" className="dock-face" />
        <span className="dock-bubble">{say.text}</span>
      </div>
      <div className="dock-panel">
        <div className="dock-boxes">
          {boxes.map((c, i) => (
            <button key={i} type="button" ref={(el) => { boxRefs.current[i] = el; }}
              className={['dock-box', `is-${state[i]}`, wobble?.i === i && 'is-wobble'].filter(Boolean).join(' ')}
              data-color={c}
              aria-label={t('loadBox', { color: t(colorKey(c)) })}
              disabled={state[i] !== 'dock'}
              onPointerDown={down(i)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tryBox(i); } }}
              onAnimationEnd={() => setWobble((w) => (w?.i === i ? null : w))}>
              <CardPic token={`parcel:${c}`} />
            </button>
          ))}
        </div>
        <div className="dock-boat" ref={boatRef} role="img" aria-label={t('loadBoat')}>
          <span className="dock-slots" data-count={slots.length}>
            {slots.map((c, j) => (
              <span key={j} ref={(el) => { slotRefs.current[j] = el; }}
                className={['dock-slot', filled[j] && 'is-full', wobble && !filled[j] && 'is-hint'].filter(Boolean).join(' ')}
                style={{ '--slot': PARCEL[c] } as CSSProperties}>
                {filled[j] && <CardPic token={`parcel:${c}`} />}
              </span>
            ))}
          </span>
          <svg className="dock-hull" viewBox="0 0 160 60" aria-hidden="true">
            <path d="M6 14h148l-18 34a8 8 0 0 1-7 4H31a8 8 0 0 1-7-4z" fill="#c58b52" stroke="#23304d" strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M14 26h132" stroke="#23304d" strokeWidth="3" strokeLinecap="round" opacity=".45" />
            <path d="M2 56q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke="#7fd8cf" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </section>
  );
}
