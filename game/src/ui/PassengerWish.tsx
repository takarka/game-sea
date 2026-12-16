import { useTranslation } from 'react-i18next';
import { resident } from '../content';
import { WISH_SECONDS } from '../engine/missions';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { Portrait, Star } from './icons';
import { Medal } from './kit';
import { UiIcon } from './UiIcon';
import './depth.css';

/**
 * A passenger's wish under the task chip: their face, a turtle («тихонько») or a lightning («быстрее»)
 * and a ring that fills while the boat sails that way. For «тихонько» a turtle medal switches the
 * boat to a gentle pace. When the ring is full a star shows: one bonus star at the end. No penalty.
 */
export function PassengerWish() {
  const { t } = useTranslation();
  const active = useGame((s) => s.active);
  const wishTime = useGame((s) => s.wishTime);
  const gentle = useGame((s) => s.gentle);
  const setGentle = useGame((s) => s.setGentle);
  const lang = useGame((s) => s.lang);
  const hidden = useGame((s) => !!s.workshop || !!s.celebration);
  if (!active?.wish || !active.aboard.length || hidden) return null;
  const who = active.aboard[0];
  const met = !!active.wishMet;
  const k = met ? 1 : Math.min(1, wishTime / WISH_SECONDS);
  const name = tx(resident(who).name, lang);
  const text = met ? t('wishMet') : t(active.wish === 'slow' ? 'wishSlow' : 'wishFast', { name });
  const C = 2 * Math.PI * 21;
  return (
    <div className={met ? 'wish is-met' : 'wish'} role="status" aria-label={text}>
      <span className="wish-face"><Portrait id={who} /></span>
      <span className="wish-goal" aria-hidden="true">
        <svg viewBox="0 0 48 48" className="wish-ring">
          <circle cx="24" cy="24" r="21" fill="none" stroke="#fffaf0" strokeWidth="5" />
          <circle cx="24" cy="24" r="21" fill="none" stroke={met ? '#5cc25a' : '#ffc23d'} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={`${C * k} ${C}`} transform="rotate(-90 24 24)" />
        </svg>
        {met ? <Star className="wish-icon" /> : <UiIcon name={active.wish === 'slow' ? 'slow' : 'speed'} className="wish-icon" />}
      </span>
      {active.wish === 'slow' && !met && (
        <Medal small icon="slow" label={t('wishGentle')} pressed={gentle} className="wish-gentle" onClick={() => setGentle(!gentle)} />
      )}
    </div>
  );
}
