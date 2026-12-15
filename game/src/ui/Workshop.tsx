import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { playVoice, stopVoice } from '../audio/voice';
import { BOATS, levelFor } from '../content';
import type { BoatDef, Phrase } from '../content/types';
import { WORKSHOP_PHRASES } from '../content/workshop';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { Portrait, Shell } from './icons';

const dots = (n: number, icon: string) => <span className="stat">{Array.from({ length: n }, (_, i) => <i key={i}>{icon}</i>)}</span>;
const speedLevel = (b: BoatDef) => Math.max(1, Math.min(5, Math.round((b.maxSpeed - 2) / 1.5)));

/**
 * The workshop: Шебер-ата shows the boats. Tap a boat to look at it, then buy it
 * (shells + captain level) or choose one you already own. Prices are shells, never real money.
 */
export function Workshop({ onSwap }: { onSwap: (id: BoatDef['id']) => void }) {
  const { t } = useTranslation();
  const { workshop, openWorkshop, shells, stars, boats, boat, lang, buyBoat, selectBoat } = useGame();
  const [pick, setPick] = useState<BoatDef['id']>(boat);
  const [say, setSay] = useState<Phrase>(WORKSHOP_PHRASES.welcome);
  useEffect(() => { if (workshop) { setPick(boat); setSay(WORKSHOP_PHRASES.welcome); } }, [workshop]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!workshop) return;
    playVoice(say.id, lang);
    return stopVoice;
  }, [workshop, say.id, lang]);
  if (!workshop) return null;

  const level = levelFor(stars);
  const def = BOATS.find((b) => b.id === pick)!;
  const owned = boats.includes(def.id);
  const locked = !owned && level < def.level;
  const poor = !owned && !locked && shells < def.price;

  const choose = (id: BoatDef['id']) => {
    setPick(id);
    const d = BOATS.find((b) => b.id === id)!;
    if (!boats.includes(id) && level < d.level) setSay(WORKSHOP_PHRASES.needLevel);
    else if (!boats.includes(id) && shells < d.price) setSay(WORKSHOP_PHRASES.notEnough);
    else setSay(WORKSHOP_PHRASES.welcome);
  };
  const act = () => {
    if (owned) {
      if (boat !== def.id) { selectBoat(def.id); onSwap(def.id); setSay(WORKSHOP_PHRASES.chosen); }
      return;
    }
    const r = buyBoat(def.id);
    if (r === 'ok') { onSwap(def.id); setSay(WORKSHOP_PHRASES.bought); }
    else setSay(r === 'level' ? WORKSHOP_PHRASES.needLevel : WORKSHOP_PHRASES.notEnough);
  };

  return (
    <div className="modal" onClick={() => openWorkshop(false)}>
      <div className="workshop" onClick={(e) => e.stopPropagation()}>
        <div className="ws-head">
          <Portrait id="sheber" className="giver-big" />
          <div className="bubble">
            <div className="bubble-head">
              <b>{t('workshop')}</b>
              <button className="voice-btn" onClick={() => playVoice(say.id, lang)} aria-label={t('replayVoice')}>🔊</button>
            </div>
            <p>{tx(say, lang)}</p>
          </div>
          <button className="small-btn ws-close" onClick={() => openWorkshop(false)} aria-label={t('close')}>✖</button>
        </div>
        <div className="boat-list">
          {BOATS.map((b) => {
            const has = boats.includes(b.id);
            const lock = !has && level < b.level;
            return (
              <button key={b.id} className={'boat-card' + (b.id === pick ? ' pick' : '') + (lock ? ' lock' : '')} onClick={() => choose(b.id)}>
                <img src={import.meta.env.BASE_URL + `boats/${b.id}.png`} alt="" draggable={false} />
                <b>{tx(b.name, lang)}</b>
                <span className="tag">
                  {b.id === boat ? '⛵' : has ? '✔' : lock ? <>🔒 {b.level}</> : <>{b.price}<Shell className="icon-s" /></>}
                </span>
              </button>
            );
          })}
        </div>
        <div className="ws-info">
          <div className="stats">
            <div>⚡{dots(speedLevel(def), '●')}</div>
            <div>🧒{dots(def.passengers > 5 ? 5 : def.passengers, '●')}</div>
            <div>📦{dots(def.cargo > 5 ? 5 : def.cargo, '●')}</div>
          </div>
          {def.id === boat ? (
            <div className="in-use">⛵ {t('inUse')}</div>
          ) : (
            <button className={'big yes' + (locked || poor ? ' off' : '')} onClick={act}>
              {owned ? <>✔ {t('choose')}</> : locked ? <>🔒 {t('level')} {def.level}</> : <>{def.price}<Shell className="icon-s" /> {t('buy')}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
