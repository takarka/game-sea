import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { playVoice, stopVoice } from '../audio/voice';
import { BOATS, levelFor } from '../content';
import type { BoatDef, Phrase } from '../content/types';
import { BOAT_COLORS, MAX_SPEED_UPGRADE, SPEED_UPGRADE_PRICES, WORKSHOP_PHRASES, speedMultiplier } from '../content/workshop';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { NailsGame, PatchGame } from './RepairGames';
import { Portrait, Shell } from './icons';
import { UiIcon } from './UiIcon';

type Tab = 'boats' | 'paint' | 'speed' | 'repair';
type RepairMode = 'menu' | 'nails' | 'patch';

const dots = (count: number) => <span className="stat">{Array.from({ length: count }, (_, i) => <i key={i} />)}</span>;
const speedLevel = (b: BoatDef, upg: number) => Math.max(1, Math.min(6, Math.round((b.maxSpeed * speedMultiplier(upg) - 2) / 1.4)));

/**
 * The workshop: Шебер-ата shows the boat on the slipway. Kids can pick/buy boats,
 * paint the hull in 8 colours, upgrade speed, or play repair mini-games.
 */
export function Workshop({ onSwap }: { onSwap: (id: BoatDef['id']) => void }) {
  const { t } = useTranslation();
  const {
    workshop, openWorkshop, setWorkshopBoat, shells, stars, boats, boat, boatColor,
    speedLevel: upgLevel, lang, buyBoat, selectBoat, paintBoat, upgradeSpeed, finishRepair,
  } = useGame();
  const [tab, setTab] = useState<Tab>('boats');
  const [repair, setRepair] = useState<RepairMode>('menu');
  const [pick, setPick] = useState<BoatDef['id']>(boat);
  const [say, setSay] = useState<Phrase>(WORKSHOP_PHRASES.welcome);

  useEffect(() => {
    if (workshop) {
      setPick(boat);
      setTab('boats');
      setRepair('menu');
      setSay(WORKSHOP_PHRASES.welcome);
    } else {
      stopVoice();
    }
  }, [workshop]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (workshop) playVoice(say.id, lang);
  }, [workshop, say, lang]);

  if (!workshop) return null;

  const level = levelFor(stars);
  const def = BOATS.find((b) => b.id === pick)!;
  const owned = boats.includes(def.id);
  const locked = !owned && level < def.level;
  const poor = !owned && !locked && shells < def.price;

  const switchTab = (next: Tab) => {
    setTab(next);
    setRepair('menu');
    if (next === 'boats') setSay(WORKSHOP_PHRASES.welcome);
    else if (next === 'paint') setSay(WORKSHOP_PHRASES.painted);
    else if (next === 'speed') setSay(upgLevel >= MAX_SPEED_UPGRADE ? WORKSHOP_PHRASES.maxSpeed : WORKSHOP_PHRASES.welcome);
    else setSay(WORKSHOP_PHRASES.repairNails);
  };

  const choose = (id: BoatDef['id']) => {
    setPick(id);
    setWorkshopBoat(id);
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

  const onUpgradeSpeed = () => {
    const r = upgradeSpeed();
    if (r === 'ok') setSay(WORKSHOP_PHRASES.upgraded);
    else if (r === 'max') setSay(WORKSHOP_PHRASES.maxSpeed);
    else setSay(WORKSHOP_PHRASES.notEnough);
  };

  const nextSpeedPrice = upgLevel < MAX_SPEED_UPGRADE ? SPEED_UPGRADE_PRICES[upgLevel] : null;
  const currentBoatDef = BOATS.find((b) => b.id === boat)!;

  return (
    <div className="modal ws-modal" onClick={() => openWorkshop(false)}>
      <div className="workshop" onClick={(e) => e.stopPropagation()}>
        <div className="ws-head">
          <Portrait id="sheber" className="giver-big" />
          <div className="bubble"><b>{t('workshop')}</b><p>{tx(say, lang)}</p></div>
          <button className="small-btn ws-close" onClick={() => openWorkshop(false)} aria-label={t('close')}><UiIcon name="close" /></button>
        </div>

        <div className="ws-tabs">
          <button className={'ws-tab' + (tab === 'boats' ? ' on' : '')} onClick={() => switchTab('boats')}><UiIcon name="sail" /> {t('tabBoats')}</button>
          <button className={'ws-tab' + (tab === 'paint' ? ' on' : '')} onClick={() => switchTab('paint')}><UiIcon name="palette" /> {t('tabPaint')}</button>
          <button className={'ws-tab' + (tab === 'speed' ? ' on' : '')} onClick={() => switchTab('speed')}><UiIcon name="speed" /> {t('tabSpeed')}</button>
          <button className={'ws-tab' + (tab === 'repair' ? ' on' : '')} onClick={() => switchTab('repair')}><UiIcon name="hammer" /> {t('tabRepair')}</button>
        </div>

        {tab === 'boats' && (
          <>
            <div className="boat-list">
              {BOATS.map((b) => {
                const has = boats.includes(b.id);
                const lock = !has && level < b.level;
                return (
                  <button key={b.id} className={'boat-card' + (b.id === pick ? ' pick' : '') + (lock ? ' lock' : '')} onClick={() => choose(b.id)}>
                    <img src={import.meta.env.BASE_URL + `boats/${b.id}.png`} alt="" draggable={false} />
                    <b>{tx(b.name, lang)}</b>
                    <span className="tag">
                      {b.id === boat ? <UiIcon name="sail" /> : has ? <UiIcon name="check" /> : lock ? <><UiIcon name="lock" /> {b.level}</> : <>{b.price}<Shell className="icon-s" /></>}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="ws-info">
              <div className="stats">
                <div><UiIcon name="speed" />{dots(speedLevel(def, upgLevel))}</div>
                <div><UiIcon name="passenger" />{dots(Math.min(5, def.passengers))}</div>
                <div><UiIcon name="cargo" />{dots(Math.min(5, def.cargo))}</div>
              </div>
              {def.id === boat ? (
                <div className="in-use"><UiIcon name="sail" /> {t('inUse')}</div>
              ) : (
                <button className={'big yes' + (locked || poor ? ' off' : '')} onClick={act}>
                  {owned ? t('choose') : locked ? <><UiIcon name="lock" /> {t('level')} {def.level}</> : <>{t('buy')} {def.price}<Shell className="icon-s" /></>}
                </button>
              )}
            </div>
          </>
        )}

        {tab === 'paint' && (
          <div className="paint-panel">
            <div className="swatch-row">
              {BOAT_COLORS.map((c) => (
                <button
                  key={c.id}
                  className={'swatch' + (boatColor === c.id ? ' on' : '')}
                  style={{ background: c.hex }}
                  onClick={() => { paintBoat(c.id); setSay(WORKSHOP_PHRASES.painted); }}
                  aria-label={tx(c.name, lang)}
                  title={tx(c.name, lang)}
                />
              ))}
              <button
                className={'swatch wood' + (boatColor === null ? ' on' : '')}
                onClick={() => { paintBoat(null); setSay(WORKSHOP_PHRASES.welcome); }}
                aria-label={t('resetColor')}
                title={t('resetColor')}
              ><UiIcon name="wood" /></button>
            </div>
          </div>
        )}

        {tab === 'speed' && (
          <div className="ws-info speed-panel">
            <div className="stats">
              <div><UiIcon name="speed" />{dots(speedLevel(currentBoatDef, upgLevel))}</div>
              <div className="upg-pips">
                {[1, 2, 3].map((i) => (
                  <UiIcon key={i} name="speed" className={'pip' + (upgLevel >= i ? ' on' : '')} />
                ))}
              </div>
            </div>
            {nextSpeedPrice !== null ? (
              <button className={'big yes' + (shells < nextSpeedPrice ? ' off' : '')} onClick={onUpgradeSpeed}>
                <UiIcon name="speed" /> {t('upgradeSpeed')} {nextSpeedPrice}<Shell className="icon-s" />
              </button>
            ) : (
              <div className="in-use"><UiIcon name="speed" /> {t('maxLevel')}</div>
            )}
          </div>
        )}

        {tab === 'repair' && (
          <div className="repair-panel">
            {repair === 'menu' && (
              <div className="repair-choices">
                <button className="big yes" onClick={() => { setRepair('nails'); setSay(WORKSHOP_PHRASES.repairNails); }}>
                  <UiIcon name="hammer" /> {t('repairNailsBtn')}
                </button>
                <button className="big wk" onClick={() => { setRepair('patch'); setSay(WORKSHOP_PHRASES.repairPatch); }}>
                  <UiIcon name="patch" /> {t('repairPatchBtn')}
                </button>
              </div>
            )}
            {repair === 'nails' && (
              <NailsGame onDone={() => { finishRepair(2); setRepair('menu'); setSay(WORKSHOP_PHRASES.repaired); }} />
            )}
            {repair === 'patch' && (
              <PatchGame onDone={() => { finishRepair(2); setRepair('menu'); setSay(WORKSHOP_PHRASES.repaired); }} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
