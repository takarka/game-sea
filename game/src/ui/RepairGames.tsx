import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { UiIcon } from './UiIcon';

const NAIL_COUNT = 5;
const HITS_NEEDED = 2;

/** Run `fn` after `ms` unless the component unmounted first. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
}

function Win() {
  const { t } = useTranslation();
  return (
    <div className="rg-win" role="status">
      <UiIcon name="check" />
      <b>{t('repairDone')}</b>
      <UiIcon name="shell" />
    </div>
  );
}

/** Mini-game 1: tap each loose nail twice with the hammer until it is flush with the plank. */
export function NailsGame({ onDone }: { onDone: () => void }) {
  const [hits, setHits] = useState<number[]>(() => Array(NAIL_COUNT).fill(0));
  const [swing, setSwing] = useState<number[]>(() => Array(NAIL_COUNT).fill(0));
  const [done, setDone] = useState(false);
  const later = useLater();

  const tapNail = (i: number) => {
    if (done || hits[i] >= HITS_NEEDED) return;
    const next = hits.map((h, idx) => (idx === i ? h + 1 : h));
    setHits(next);
    setSwing((s) => s.map((n, idx) => (idx === i ? n + 1 : n)));
    soundscape.playSfx('collect');
    if (next.every((h) => h >= HITS_NEEDED)) {
      setDone(true);
      later(() => soundscape.playSfx('celebrate'), 250);
      later(onDone, 1100);
    }
  };

  return (
    <div className="rg-board">
      <div className="rg-plank rg-nails">
        {hits.map((h, i) => {
          const flush = h >= HITS_NEEDED;
          return (
            <button
              key={i}
              type="button"
              className={'rg-nail' + (flush ? ' is-flush' : '')}
              style={{ ['--depth' as string]: h / HITS_NEEDED }}
              onClick={() => tapNail(i)}
              aria-label={`nail-${i + 1}`}
            >
              <span className="rg-nail-body"><i className="rg-nail-head" /><i className="rg-nail-pin" /></span>
              {swing[i] > 0 && (
                <span key={swing[i]} className="rg-hit">
                  <UiIcon name="hammer" className="rg-hammer" />
                  <i className="rg-spark" />
                </span>
              )}
              {flush && <UiIcon name="check" className="rg-ok" />}
            </button>
          );
        })}
      </div>
      {done && <Win />}
    </div>
  );
}

const HOLE_COUNT = 3;

/** Mini-game 2: tap each leaking hole to slap a patch on it. */
export function PatchGame({ onDone }: { onDone: () => void }) {
  const [sealed, setSealed] = useState<boolean[]>(() => Array(HOLE_COUNT).fill(false));
  const [done, setDone] = useState(false);
  const later = useLater();

  const sealHole = (i: number) => {
    if (done || sealed[i]) return;
    const next = sealed.map((s, idx) => (idx === i ? true : s));
    setSealed(next);
    soundscape.playSfx('collect');
    if (next.every(Boolean)) {
      setDone(true);
      later(() => soundscape.playSfx('celebrate'), 250);
      later(onDone, 1100);
    }
  };

  return (
    <div className="rg-board">
      <div className="rg-plank rg-hull">
        {sealed.map((ok, i) => (
          <button
            key={i}
            type="button"
            className={'rg-hole' + (ok ? ' is-sealed' : '')}
            onClick={() => sealHole(i)}
            aria-label={`hole-${i + 1}`}
          >
            <span className="rg-hole-pit" />
            {ok ? (
              <>
                <UiIcon name="patch" className="rg-patch" />
                <span className="rg-pop" aria-hidden="true"><i /><i /><i /><i /></span>
              </>
            ) : (
              <UiIcon name="splash" className="rg-leak" />
            )}
          </button>
        ))}
      </div>
      {done && <Win />}
    </div>
  );
}
