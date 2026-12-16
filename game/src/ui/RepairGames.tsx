import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Shell } from './icons';
import { UiIcon } from './UiIcon';

const NAIL_COUNT = 5;
const HITS_NEEDED = 2;

/** Mini-game 1: tap each loose nail twice with the hammer until flush. */
export function NailsGame({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [hits, setHits] = useState<number[]>(() => Array(NAIL_COUNT).fill(0));
  const [whack, setWhack] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const tapNail = (i: number) => {
    if (done || hits[i] >= HITS_NEEDED) return;
    const next = hits.map((h, idx) => (idx === i ? Math.min(HITS_NEEDED, h + 1) : h));
    setHits(next);
    setWhack(i);
    setTimeout(() => setWhack((w) => (w === i ? null : w)), 180);
    if (next.every((h) => h >= HITS_NEEDED)) {
      setDone(true);
      setTimeout(onDone, 500);
    }
  };

  return (
    <div className="repair-board">
      <div className="plank">
        {hits.map((h, i) => {
          const flush = h >= HITS_NEEDED;
          return (
            <button
              key={i}
              className={'nail-slot' + (flush ? ' flush' : '') + (whack === i ? ' whack' : '')}
              style={{ ['--depth' as string]: h / HITS_NEEDED }}
              onClick={() => tapNail(i)}
              aria-label={`nail-${i + 1}`}
            >
              <UiIcon name="hammer" className="hammer" />
              <span className="nail">
                <i className="nail-head" />
                <i className="nail-pin" />
              </span>
            </button>
          );
        })}
      </div>
      {done && <div className="repair-win">{t('repairDone')} <Shell className="icon-s" /></div>}
    </div>
  );
}

const HOLE_COUNT = 3;

/** Mini-game 2: tap (or drag a patch onto) each leaking hole to seal it. */
export function PatchGame({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [sealed, setSealed] = useState<boolean[]>(() => Array(HOLE_COUNT).fill(false));
  const [done, setDone] = useState(false);

  const sealHole = (i: number) => {
    if (done || sealed[i]) return;
    const next = sealed.map((s, idx) => (idx === i ? true : s));
    setSealed(next);
    if (next.every(Boolean)) {
      setDone(true);
      setTimeout(onDone, 500);
    }
  };

  return (
    <div className="repair-board">
      <div className="plank hull-plank">
        {sealed.map((ok, i) => (
          <button
            key={i}
            className={'hole-slot' + (ok ? ' sealed' : '')}
            onClick={() => sealHole(i)}
            aria-label={`hole-${i + 1}`}
          >
            {ok ? <UiIcon name="patch" className="patch" /> : <><span className="hole" /><UiIcon name="splash" className="splash" /></>}
          </button>
        ))}
      </div>
      {done && <div className="repair-win">{t('repairDone')} <Shell className="icon-s" /></div>}
    </div>
  );
}
