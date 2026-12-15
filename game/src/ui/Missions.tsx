import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { playVoice, stopVoice } from '../audio/voice';
import { mission, missionsAt, levelFor, resident } from '../content';
import type { MissionDef } from '../content/types';
import { tx } from '../i18n';
import { useNav } from '../state/nav';
import { useGame } from '../state/store';
import { CardPic, Portrait, Shell, Star } from './icons';

function Reward({ def }: { def: MissionDef }) {
  return (
    <div className="reward">
      <span><Shell className="icon-s" />{def.reward.shells}</span>
      <span>{Array.from({ length: def.reward.stars }, (_, i) => <Star key={i} className="icon-s" />)}</span>
    </div>
  );
}

function CardRow({ def }: { def: MissionDef }) {
  return <div className="card-pics">{def.card.map((tk, i) => <CardPic key={i} token={tk} />)}</div>;
}

/** Task cards on the port's board. Tapping a card opens the islander's request. */
export function TaskBoard({ island }: { island: string }) {
  const { stars, completed, active, showOffer } = useGame();
  if (active) return null;
  const list = missionsAt(island, levelFor(stars), completed);
  if (!list.length) return null;
  return (
    <div className="task-board">
      {list.map((m) => (
        <button key={m.id} className="task-card" onClick={() => showOffer(m.id)}>
          <Portrait id={m.giver} className="giver" />
          <CardRow def={m} />
          <Reward def={m} />
        </button>
      ))}
    </div>
  );
}

/** The islander asks for help: big portrait, speech bubble, yes / later. */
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
  return (
    <div className="modal" onClick={() => showOffer(null)}>
      <div className="offer" onClick={(e) => e.stopPropagation()}>
        <div className="offer-who">
          <Portrait id={def.giver} className="giver-big" />
          <div className="bubble">
            <div className="bubble-head">
              <b>{tx(resident(def.giver).name, lang)}</b>
              <button className="voice-btn" onClick={() => playVoice(def.intro.id, lang)} aria-label={t('replayVoice')}>🔊</button>
            </div>
            <p>{tx(def.intro, lang)}</p>
          </div>
        </div>
        <CardRow def={def} />
        <Reward def={def} />
        <div className="offer-buttons">
          {isActive ? (
            <>
              <button className="big yes" onClick={() => showOffer(null)}>✔ {t('goOn')}</button>
              <button className="small-btn" onClick={giveUp}>✖ {t('giveUp')}</button>
            </>
          ) : (
            <>
              <button className="big yes" onClick={() => accept(def.id)}>✔ {t('help')}</button>
              <button className="big no" onClick={() => showOffer(null)}>✖ {t('later')}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The current task at the top of the screen: its picture, progress and live compass arrow. */
export function MissionChip() {
  const { active, showOffer } = useGame();
  const nav = useNav((s) => s.nav);
  if (!active) return null;
  const def = mission(active.id);
  const step = def.steps[active.step];
  return (
    <button className="mission-chip" onClick={() => showOffer(def.id)}>
      <Portrait id={def.giver} className="chip-giver" />
      <CardRow def={def} />
      {step?.type === 'collect' ? (
        <b className="chip-count">{active.collected}/{step.count}</b>
      ) : (
        <span className="dots">{def.steps.map((_, i) => <i key={i} className={i < active.step ? 'on' : ''} />)}</span>
      )}
      {nav && (
        <span className="nav-compass" aria-hidden="true">
          <svg viewBox="0 0 24 24" style={{ transform: `rotate(${Math.round(nav.angleDeg)}deg)` }}>
            <path d="M12 2 L19 19 L12 15 L5 19 Z" fill="#ff9800" stroke="#23304d" strokeWidth="2" strokeLinejoin="round" />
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
    load_parcels: t('noteLoad'),
    unload_parcels: t('noteUnload'),
    collect: t('noteCollect', { count: note.count, total: note.total }),
    visit: t('noteVisit'),
  }[s.type];
  return (
    <div className="note" key={note.key}>
      <Portrait id="alem" className="note-face" />
      <div className="bubble">{text}</div>
    </div>
  );
}

/** Mission done: confetti, thanks from the islander, shells and stars. */
export function CelebrationScreen() {
  const { t } = useTranslation();
  const { celebration, lang, closeCelebration } = useGame();
  useEffect(() => {
    if (!celebration) return;
    soundscape.playSfx('celebrate');
    playVoice(mission(celebration.missionId).done.id, lang);
    return stopVoice;
  }, [celebration?.missionId, lang]);
  if (!celebration) return null;
  const def = mission(celebration.missionId);
  return (
    <div className="modal celebrate" onClick={closeCelebration}>
      <div className="confetti">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18}s`, background: ['#ffc23d', '#e2483a', '#3b7be0', '#4cb050', '#ff8fb8'][i % 5] }} />)}</div>
      <div className="offer" onClick={(e) => e.stopPropagation()}>
        <h2>{t('wellDone')}</h2>
        <div className="offer-who">
          <Portrait id={def.giver} className="giver-big" />
          <div className="bubble">
            <div className="bubble-head">
              <b>{tx(resident(def.giver).name, lang)}</b>
              <button className="voice-btn" onClick={() => playVoice(def.done.id, lang)} aria-label={t('replayVoice')}>🔊</button>
            </div>
            <p>{tx(def.done, lang)}</p>
          </div>
        </div>
        <div className="reward big-reward">
          <span className="fly"><Shell />+{celebration.shells}</span>
          <span className="fly">{Array.from({ length: celebration.stars }, (_, i) => <Star key={i} />)}</span>
        </div>
        {celebration.levelUp && <div className="level-up">⭐ {t('levelUp', { level: celebration.levelUp })}</div>}
        <div className="offer-buttons"><button className="big yes" onClick={closeCelebration}>{t('hooray')}</button></div>
      </div>
    </div>
  );
}
