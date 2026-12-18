import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { playVoice, stopVoice } from '../audio/voice';
import { BOATS } from '../content';
import type { BoatDef, Phrase } from '../content/types';
import { BOAT_COLORS, MAX_SPEED_UPGRADE, SPEED_UPGRADE_PRICES, WORKSHOP_PHRASES, speedMultiplier } from '../content/workshop';
import { tx } from '../i18n';
import { setWorkshopFrame } from '../scene/workshopFrame';
import { useCaptainLevel, useGame } from '../state/store';
import { Medal, YesPill } from './kit';
import { NailsGame, PatchGame } from './RepairGames';
import { Portrait } from './icons';
import { UiIcon, type IconName } from './UiIcon';
import './workshop.css';

type Tab = 'boats' | 'paint' | 'speed' | 'repair';
type RepairMode = 'menu' | 'nails' | 'patch';

const SPEED_STEPS = 6;
const MAX_SEATS = Math.max(...BOATS.map((b) => Math.max(b.passengers, b.cargo)));
const speedLevel = (b: BoatDef, upg: number) => Math.max(1, Math.min(SPEED_STEPS, Math.round((b.maxSpeed * speedMultiplier(upg) - 2) / 1.4)));

/** Segment bar (speed): `value` of `max` segments filled. */
function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="ws-bar" role="img" aria-label={label}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'on' : undefined} />)}
    </span>
  );
}

/** A row of small figures (passengers, cargo boxes): filled up to `value`, empty up to `max`. */
function Figures({ icon, value, max, label }: { icon: IconName; value: number; max: number; label: string }) {
  return (
    <span className="ws-figs" role="img" aria-label={label}>
      {Array.from({ length: max }, (_, i) => <UiIcon key={i} name={icon} className={i < value ? 'on' : undefined} />)}
    </span>
  );
}

/** Price: number + shell icon. */
const Price = ({ value }: { value: number }) => <span className="ws-price">{value}<UiIcon name="shell" /></span>;

/**
 * The workshop: Шебер-ата shows the boat on the slipway (3D, left/top part of the screen);
 * a panel on the right (bottom sheet in portrait) with medal tabs: boats, paint, speed, repair.
 * The panel publishes the free screen area so the camera keeps the boat in view.
 */
export function Workshop({ onSwap }: { onSwap: (id: BoatDef['id']) => void }) {
  const { t } = useTranslation();
  const {
    workshop, openWorkshop, setWorkshopBoat, shells, boats, boat, boatColor,
    speedLevel: upgLevel, lang, buyBoat, selectBoat, paintBoat, upgradeSpeed, finishRepair,
  } = useGame();
  const level = useCaptainLevel();
  const [tab, setTab] = useState<Tab>('boats');
  const [repair, setRepair] = useState<RepairMode>('menu');
  const [pick, setPick] = useState<BoatDef['id']>(boat);
  const [say, setSay] = useState<Phrase>(WORKSHOP_PHRASES.welcome);
  const panelRef = useRef<HTMLElement>(null);
  const sheberRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!workshop) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') openWorkshop(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [workshop, openWorkshop]);

  // Publish the screen area left free for the boat (WorkshopView frames the camera into it)
  useLayoutEffect(() => {
    if (!workshop) { setWorkshopFrame(null); return; }
    const panel = panelRef.current, sheber = sheberRef.current;
    if (!panel || !sheber) return;
    const update = () => {
      const w = innerWidth, h = innerHeight;
      const p = panel.getBoundingClientRect(), s = sheber.getBoundingClientRect();
      const counters = document.querySelector('.hud-tl')?.getBoundingClientRect();
      const top = (counters ? counters.bottom : 64) + 8;
      if (w >= h) setWorkshopFrame({ left: 8, top, right: p.left - 12, bottom: s.top - 4 });
      else setWorkshopFrame({ left: 8, top, right: w - 8, bottom: Math.min(p.top, s.top) - 4 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(panel);
    ro.observe(sheber);
    addEventListener('resize', update);
    return () => { ro.disconnect(); removeEventListener('resize', update); };
  }, [workshop]);
  useEffect(() => () => setWorkshopFrame(null), []);

  if (!workshop) return null;

  const def = BOATS.find((b) => b.id === pick)!;
  const owned = boats.includes(def.id);
  const locked = !owned && level < def.level;
  const poor = !owned && !locked && shells < def.price;

  const switchTab = (next: Tab) => {
    setTab(next);
    setRepair('menu');
    // paint, speed and repair work on the boat you sail: show it on the slipway
    setWorkshopBoat(next === 'boats' ? pick : boat);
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

  const repaired = () => { finishRepair(2); setRepair('menu'); setSay(WORKSHOP_PHRASES.repaired); };
  const nextSpeedPrice = upgLevel < MAX_SPEED_UPGRADE ? SPEED_UPGRADE_PRICES[upgLevel] : null;
  const currentBoatDef = BOATS.find((b) => b.id === boat)!;
  const tabs: { id: Tab; icon: IconName; label: string }[] = [
    { id: 'boats', icon: 'sail', label: t('tabBoats') },
    { id: 'paint', icon: 'palette', label: t('tabPaint') },
    { id: 'speed', icon: 'speed', label: t('tabSpeed') },
    { id: 'repair', icon: 'hammer', label: t('tabRepair') },
  ];
  const speedNow = speedLevel(tab === 'speed' ? currentBoatDef : def, upgLevel);

  return (
    <div className="ws">
      <div className="ws-sheber" ref={sheberRef}>
        <Portrait id="sheber" className="ws-sheber-face" />
        <p className="ws-bubble" key={say.id} aria-live="polite">{tx(say, lang)}</p>
      </div>

      <section className="ws-panel" ref={panelRef} role="dialog" aria-label={t('workshop')}>
        <nav className="ws-tabs">
          <Medal small icon="back" label={t('back')} className="ws-back" onClick={() => openWorkshop(false)} />
          {tabs.map((x) => (
            <Medal key={x.id} icon={x.icon} label={x.label} pressed={tab === x.id} onClick={() => switchTab(x.id)} />
          ))}
        </nav>

        <div className="ws-body">
          {tab === 'boats' && (
            <>
              <div className="ws-tiles">
                {BOATS.map((b) => {
                  const has = boats.includes(b.id);
                  const lock = !has && level < b.level;
                  const cls = ['ws-tile', b.id === pick && 'is-pick', b.id === boat && 'is-current', lock && 'is-locked'].filter(Boolean).join(' ');
                  return (
                    <button key={b.id} type="button" className={cls} aria-pressed={b.id === pick}
                      aria-label={tx(b.name, lang)} onClick={() => choose(b.id)}>
                      <img src={import.meta.env.BASE_URL + `boats/${b.id}.png`} alt="" draggable={false} />
                      <span className="ws-mark">
                        {has ? <span className="ws-mark-ok"><UiIcon name="check" /></span>
                          : lock ? <span className="ws-mark-lock"><UiIcon name="lock" /><span className="ws-lvl"><UiIcon name="star" /><b>{b.level}</b></span></span>
                            : <span className={'ws-mark-price' + (shells < b.price ? ' is-short' : '')}><Price value={b.price} /></span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="ws-stats">
                <div><UiIcon name="speed" /><Bar value={speedNow} max={SPEED_STEPS} label={t('speedStat', { n: speedNow })} /></div>
                <div><Figures icon="passenger" value={def.passengers} max={MAX_SEATS} label={t('passengersStat', { n: def.passengers })} /></div>
                <div><Figures icon="cargo" value={def.cargo} max={MAX_SEATS} label={t('cargoStat', { n: def.cargo })} /></div>
              </div>

              <div className="ws-action">
                {def.id === boat ? (
                  <span className="ws-badge"><UiIcon name="check" />{t('yourBoat')}</span>
                ) : owned ? (
                  <YesPill label={t('choose')} onClick={act}>{t('choose')}</YesPill>
                ) : locked ? (
                  <YesPill label={t('needLevel', { level: def.level })} icon="lock" className="is-off" aria-disabled onClick={act}>
                    <span className="ws-lvl"><UiIcon name="star" /><b>{def.level}</b></span>
                  </YesPill>
                ) : (
                  <YesPill label={poor ? t('needShells', { n: def.price - shells }) : `${t('buy')} ${def.price}`}
                    className={poor ? 'is-off' : undefined} aria-disabled={poor || undefined} onClick={act}>
                    <Price value={def.price} />
                  </YesPill>
                )}
              </div>
            </>
          )}

          {tab === 'paint' && (
            <div className="ws-swatches">
              <button type="button" className={'ws-swatch is-wood' + (boatColor === null ? ' is-on' : '')}
                aria-pressed={boatColor === null} aria-label={t('resetColor')}
                onClick={() => { paintBoat(null); setSay(WORKSHOP_PHRASES.welcome); }}>
                <UiIcon name="wood" />
                {boatColor === null && <span className="ws-swatch-ok"><UiIcon name="check" /></span>}
              </button>
              {BOAT_COLORS.map((c) => (
                <button key={c.id} type="button" className={'ws-swatch' + (boatColor === c.id ? ' is-on' : '')}
                  style={{ background: c.hex }} aria-pressed={boatColor === c.id} aria-label={tx(c.name, lang)}
                  onClick={() => { paintBoat(c.id); setSay(WORKSHOP_PHRASES.painted); }}>
                  {boatColor === c.id && <span className="ws-swatch-ok"><UiIcon name="check" /></span>}
                </button>
              ))}
            </div>
          )}

          {tab === 'speed' && (
            <div className="ws-speed">
              <div className="ws-speed-now">
                <UiIcon name="speed" className="ws-speed-big" />
                <Bar value={speedNow} max={SPEED_STEPS} label={t('speedStat', { n: speedNow })} />
              </div>
              <div className="ws-pips" role="img" aria-label={`${upgLevel} / ${MAX_SPEED_UPGRADE}`}>
                {Array.from({ length: MAX_SPEED_UPGRADE }, (_, i) => (
                  <span key={i} className={'ws-pip' + (upgLevel > i ? ' on' : '')}><UiIcon name="speed" /></span>
                ))}
              </div>
              <div className="ws-action">
                {nextSpeedPrice !== null ? (
                  <YesPill label={shells < nextSpeedPrice ? t('needShells', { n: nextSpeedPrice - shells }) : `${t('upgradeSpeed')} ${nextSpeedPrice}`}
                    icon="speed" className={shells < nextSpeedPrice ? 'is-off' : undefined}
                    aria-disabled={shells < nextSpeedPrice || undefined} onClick={onUpgradeSpeed}>
                    <Price value={nextSpeedPrice} />
                  </YesPill>
                ) : (
                  <span className="ws-badge is-max"><UiIcon name="star" />{t('maxLevel')}</span>
                )}
              </div>
            </div>
          )}

          {tab === 'repair' && (
            <div className="ws-repair">
              {repair === 'menu' && (
                <div className="ws-picks">
                  <button type="button" className="ws-pick" aria-label={t('repairNailsBtn')}
                    onClick={() => { setRepair('nails'); setSay(WORKSHOP_PHRASES.repairNails); }}>
                    <span className="ws-pick-art is-nails"><i className="ws-pick-nail" /><UiIcon name="hammer" /></span>
                    <span className="ws-pick-cap">{t('repairNailsBtn')}</span>
                  </button>
                  <button type="button" className="ws-pick" aria-label={t('repairPatchBtn')}
                    onClick={() => { setRepair('patch'); setSay(WORKSHOP_PHRASES.repairPatch); }}>
                    <span className="ws-pick-art is-patch"><UiIcon name="splash" /><UiIcon name="patch" /></span>
                    <span className="ws-pick-cap">{t('repairPatchBtn')}</span>
                  </button>
                </div>
              )}
              {repair === 'nails' && <NailsGame onDone={repaired} />}
              {repair === 'patch' && <PatchGame onDone={repaired} />}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
