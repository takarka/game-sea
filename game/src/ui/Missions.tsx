import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { playVoice, stopVoice } from '../audio/voice';
import { island, mission, missionsAt, resident } from '../content';
import { tx } from '../i18n';
import { useNav } from '../state/nav';
import { useCaptainLevel, useGame } from '../state/store';
import { CardPic, Portrait, Shell, Star } from './icons';
import { UiIcon } from './UiIcon';
import { GameDialog } from './GameDialog';
import { Medal, PrimaryButton, YesPill } from './kit';
import { Rebus, RewardPile, Say, Speaker } from './dialogKit';

function CardRow({ card }: { card: string[] }) {
  return <span className="card-pics" aria-hidden="true">{card.map((tk, i) => <CardPic key={i} token={tk} />)}</span>;
}

/**
 * The port's task board: one paper leaf per request, with the rebus picture big,
 * the reward as shells and stars, and the title small. Tapping a leaf opens the islander's request.
 */
export function TaskBoardDialog({ island, onClose }: { island: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { completed, lang, showOffer } = useGame();
  const captainLevel = useCaptainLevel();
  const list = missionsAt(island, captainLevel, completed);
  return (
    <GameDialog titleId="board-title" onDismiss={onClose}>
      <div className="board-head">
        <h2 id="board-title"><UiIcon name="board" />{t('tasks')}</h2>
        <Medal small icon="back" label={t('close')} onClick={onClose} />
      </div>
      <div className="board-leaves">
        {list.map((m) => (
          <button key={m.id} type="button" className="board-leaf" onClick={() => { onClose(); showOffer(m.id); }}
            aria-label={`${tx(m.title, lang)}. ${t('rewardAmounts', m.reward)}`}>
            <span className="leaf-pin" aria-hidden="true" />
            <span className="leaf-pics"><CardRow card={m.card} /></span>
            <span className="leaf-reward" aria-hidden="true">
              <span><Shell className="icon-s" />{m.reward.shells}</span>
              <span><Star className="icon-s" />{m.reward.stars}</span>
            </span>
            <span className="leaf-title" aria-hidden="true">{tx(m.title, lang)}</span>
          </button>
        ))}
      </div>
    </GameDialog>
  );
}

/**
 * «Просьба жителя»: the islander's big portrait overlaps a paper panel with the request as a rebus,
 * the reward as a pile of shells and stars, the phrase in a bubble (with "listen"), and a green "Yes!".
 */
export function OfferDialog() {
  const { t } = useTranslation();
  const { offer, active, lang, accept, showOffer, giveUp } = useGame();
  useEffect(() => {
    if (!offer) return;
    playVoice(mission(offer).intro.id, lang);
    return stopVoice;
  }, [offer, lang]);
  if (!offer) return null;
  const def = mission(offer);
  const isActive = active?.id === offer;
  const close = () => showOffer(null);
  return (
    <GameDialog titleId="mission-title" className="dlg-bare" onDismiss={close}>
      <div className="dlg-card dlg-offer">
        <Speaker id={def.giver} name={tx(resident(def.giver).name, lang)} />
        <section className="dlg-panel">
          <h2 id="mission-title" className="dlg-caption">{tx(def.title, lang)}</h2>
          <Rebus card={def.card} />
          <Say onListen={() => playVoice(def.intro.id, lang)}>{tx(def.intro, lang)}</Say>
          <div className="dlg-foot">
            <RewardPile shells={def.reward.shells} stars={def.reward.stars} />
            <span className="dlg-actions">
              {isActive ? (
                <>
                  <Medal small icon="close" label={t('giveUp')} className="dlg-giveup" onClick={giveUp} />
                  <YesPill label={t('goOn')} icon="sail" onClick={close}>{t('nextShort')}</YesPill>
                </>
              ) : (
                <>
                  <Medal small icon="back" label={t('later')} onClick={close} />
                  <YesPill label={t('help')} onClick={() => accept(def.id)} autoFocus>{t('yesShort')}</YesPill>
                </>
              )}
            </span>
          </div>
        </section>
      </div>
    </GameDialog>
  );
}

/** The current task at the top of the screen: its picture, progress and live compass arrow. */
export function MissionChip() {
  const { t } = useTranslation();
  const { active, lang, showOffer } = useGame();
  const nav = useNav((s) => s.nav);
  if (!active) return null;
  const def = mission(active.id);
  const step = def.steps[active.step];
  const delivery = step?.type === 'unload_parcels' && step.parcels ? {
    name: tx(island(step.at).name, lang),
    card: [...step.parcels.map(({ color }) => `parcel:${color}`), 'arrow', `island:${step.at}`],
  } : null;
  const progress = step?.type === 'collect'
    ? t('missionProgress', { count: active.collected, total: step.count })
    : t('missionStep', { step: active.step + 1, total: def.steps.length });
  return (
    <button className="mission-chip" onClick={() => showOffer(def.id)} aria-label={`${t('current')}. ${tx(def.title, lang)}. ${delivery ? `${delivery.name}. ` : ''}${progress}`}>
      <CardRow card={delivery?.card ?? def.card} />
      {step?.type === 'collect' ? (
        <b className="chip-count">{active.collected}/{step.count}</b>
      ) : (
        <span className="dots">{def.steps.map((_, i) => <i key={i} className={i < active.step ? 'on' : i === active.step ? 'current' : ''} />)}</span>
      )}
      {nav && (
        <span className="nav-compass" aria-hidden="true">
          <svg viewBox="0 0 48 48" style={{ transform: `rotate(${Math.round(nav.angleDeg)}deg)` }}>
            <path d="M24 4 38 40 24 32 10 40Z" fill="#e0553c" stroke="#23304d" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </button>
  );
}

/** Алем comments on what just happened. Disappears by itself. */
export function NoteBubble() {
  const { t } = useTranslation();
  const { note, lang } = useGame();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!note) return;
    setShown(note.key);
    const id = setTimeout(() => setShown(null), 3500);
    return () => clearTimeout(id);
  }, [note]);
  if (!note || shown !== note.key) return null;
  const s = note.step;
  const name = 'resident' in s ? tx(resident(s.resident).name, lang) : '';
  const text = {
    board_passenger: t('noteBoard', { name }),
    drop_passenger: t('noteDrop', { name }),
    load_parcels: s.type === 'load_parcels' && s.hint ? tx(s.hint, lang) : t('noteLoad'),
    unload_parcels: s.type === 'unload_parcels' && s.hint ? tx(s.hint, lang) : t('noteUnload'),
    collect: t(s.type === 'collect' && s.item === 'pumice' ? 'noteCollectStone' : 'noteCollect', { count: note.count, total: note.total }),
    visit: t('noteVisit'),
  }[s.type];
  return (
    <div className="note" key={note.key} role="status">
      <Portrait id="alem" className="note-face" />
      <div className="note-bubble">{text}</div>
    </div>
  );
}

/** Screen-space centre of the counter plaques (shells first, then stars), relative to the screen centre. */
function plaqueTargets(): [number, number][] {
  const icons = document.querySelectorAll('.hud-plaques .kit-plaque-icon');
  return [0, 1].map((i) => {
    const r = icons[i]?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : 40 + i * 110;
    const y = r ? r.top + r.height / 2 : 40;
    return [Math.round(x - innerWidth / 2), Math.round(y - innerHeight / 2)];
  });
}

/**
 * «Награда»: sun rays, the speaker's portrait and a short bubble (the full thanks is spoken),
 * shells and stars fly into the counters top-left, a level-up badge, one green check to close.
 */
export function CelebrationScreen() {
  const { t } = useTranslation();
  const { celebration, lang, closeCelebration } = useGame();
  const flyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!celebration) return;
    soundscape.playSfx('celebrate');
    playVoice(mission(celebration.missionId).done.id, lang);
    return stopVoice;
  }, [celebration?.missionId, lang]);
  useLayoutEffect(() => {
    const layer = flyRef.current;
    if (!layer) return;
    const [[sx, sy], [tx2, ty2]] = plaqueTargets();
    layer.style.setProperty('--shell-x', `${sx}px`);
    layer.style.setProperty('--shell-y', `${sy}px`);
    layer.style.setProperty('--star-x', `${tx2}px`);
    layer.style.setProperty('--star-y', `${ty2}px`);
  }, [celebration?.missionId]);
  if (!celebration) return null;
  const def = mission(celebration.missionId);
  const speaker = def.done.speaker ?? def.giver;
  const shellFlyers = Math.min(6, Math.max(1, celebration.shells));
  const starFlyers = Math.min(3, celebration.stars);
  return (
    <div className="modal dlg-modal dlg-celebrate" onClick={closeCelebration}>
      <div className="cel-rays" aria-hidden="true" />
      <div className="confetti">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18}s`, background: ['#ffc23d', '#e0553c', '#7fd8cf', '#5cc25a', '#ff8fb8'][i % 5] }} />)}</div>
      <div className="cel-fly" ref={flyRef} aria-hidden="true">
        {Array.from({ length: shellFlyers }, (_, i) => (
          <i key={`s${i}`} className="cel-flyer to-shell" style={{ animationDelay: `${0.7 + i * 0.12}s`, '--jx': `${(i % 3 - 1) * 26}px` } as CSSProperties}><Shell className="pile-icon" /></i>
        ))}
        {Array.from({ length: starFlyers }, (_, i) => (
          <i key={`t${i}`} className="cel-flyer to-star" style={{ animationDelay: `${1.1 + i * 0.2}s`, '--jx': `${(i - 1) * 30}px` } as CSSProperties}><Star className="pile-icon" /></i>
        ))}
      </div>
      <div className="dlg-card cel-card" role="dialog" aria-modal="true" aria-labelledby="cel-title" onClick={(e) => e.stopPropagation()}>
        <Speaker id={speaker} name={tx(resident(speaker).name, lang)}>
          {celebration.levelUp && (
            <span className="cel-level" role="img" aria-label={t('levelUp', { level: celebration.levelUp })}>
              <Star className="cel-level-star" /><b aria-hidden="true">{celebration.levelUp}</b>
            </span>
          )}
        </Speaker>
        <section className="dlg-panel">
          <Say onListen={() => playVoice(def.done.id, lang)}>
            <b id="cel-title" className="cel-thanks">{t('thanksCaptain')}</b>
            <small className="cel-full">{tx(def.done, lang)}</small>
          </Say>
          <div className="dlg-foot">
            <span className="cel-gains">
              <RewardPile shells={celebration.shells} stars={celebration.stars} plus />
              {celebration.levelUp && <span className="cel-level-tag" aria-hidden="true"><Star className="pile-icon" />{t('newLevel')}</span>}
              {celebration.bonus && (
                <span className="cel-level-tag cel-bonus" role="img" aria-label={t('bonusStar')}>
                  <UiIcon name={celebration.bonus === 'slow' ? 'slow' : 'speed'} />+1<Star className="pile-icon" />
                </span>
              )}
            </span>
            <PrimaryButton variant="leaf" icon="check" label={t('hooray')} onClick={closeCelebration} autoFocus />
          </div>
        </section>
      </div>
    </div>
  );
}
