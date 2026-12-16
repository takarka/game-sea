import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { playVoice, stopVoice } from '../audio/voice';
import { mission, missionsAt, levelFor, resident } from '../content';
import type { MissionDef } from '../content/types';
import { tx } from '../i18n';
import { useNav } from '../state/nav';
import { useGame } from '../state/store';
import { CardPic, Portrait, Shell, Star } from './icons';
import { UiIcon } from './UiIcon';

function Reward({ def }: { def: MissionDef }) {
  const { t } = useTranslation();
  return (
    <span className="reward" role="img" aria-label={t('rewardAmounts', def.reward)}>
      <span aria-hidden="true"><Shell className="icon-s" />{def.reward.shells}</span>
      <span aria-hidden="true"><Star className="icon-s" />{def.reward.stars}</span>
    </span>
  );
}

function CardRow({ def }: { def: MissionDef }) {
  return <span className="card-pics" aria-hidden="true">{def.card.map((tk, i) => <CardPic key={i} token={tk} />)}</span>;
}

/** Task cards on the port's board. Tapping a card opens the islander's request. */
export function TaskBoard({ island }: { island: string }) {
  const { t } = useTranslation();
  const { stars, completed, active, lang, showOffer } = useGame();
  if (active) return null;
  const list = missionsAt(island, levelFor(stars), completed);
  if (!list.length) return null;
  return (
    <div className="task-board" role="group" aria-label={t('tasks')}>
      {list.map((m) => (
        <button key={m.id} className="task-card" onClick={() => showOffer(m.id)}>
          <span className="task-illustration"><CardRow def={m} /></span>
          <strong>{tx(m.title, lang)}</strong>
          <Reward def={m} />
        </button>
      ))}
    </div>
  );
}

function MissionDialog({ titleId, onDismiss, children }: { titleId: string; onDismiss: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="mission-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="mission-sheet">{children}</div>
    </dialog>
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
    <MissionDialog titleId="mission-title" onDismiss={() => showOffer(null)}>
      <h2 id="mission-title">{tx(def.title, lang)}</h2>
      <div className="mission-story">
        <div className="mission-route"><CardRow def={def} /></div>
        <div className="mission-speech">
          <span aria-hidden="true"><Portrait id={def.giver} className="mission-speaker" /></span>
          <div><b>{tx(resident(def.giver).name, lang)}</b><p>{tx(def.intro, lang)}</p></div>
          <button className="voice-btn" onClick={() => playVoice(def.intro.id, lang)} aria-label={t('replayVoice')}><UiIcon name="replay" /></button>
        </div>
      </div>
      <div className="mission-footer">
        <div className="mission-reward"><span>{t('missionReward')}</span><Reward def={def} /></div>
        <div className="mission-actions">
          {isActive ? (
            <>
              <button className="action action-secondary" onClick={giveUp}>{t('giveUp')}</button>
              <button className="action action-primary" onClick={() => showOffer(null)}>{t('goOn')}</button>
            </>
          ) : (
            <>
              <button className="action action-secondary" onClick={() => showOffer(null)}>{t('later')}</button>
              <button className="action action-primary" onClick={() => accept(def.id)}><UiIcon name="check" />{t('help')}</button>
            </>
          )}
        </div>
      </div>
    </MissionDialog>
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
  const progress = step?.type === 'collect'
    ? t('missionProgress', { count: active.collected, total: step.count })
    : t('missionStep', { step: active.step + 1, total: def.steps.length });
  return (
    <button className="mission-chip" onClick={() => showOffer(def.id)} aria-label={`${t('current')}. ${tx(def.title, lang)}. ${progress}`}>
      <CardRow def={def} />
      {step?.type === 'collect' ? (
        <b className="chip-count">{active.collected}/{step.count}</b>
      ) : (
        <span className="dots">{def.steps.map((_, i) => <i key={i} className={i < active.step ? 'on' : i === active.step ? 'current' : ''} />)}</span>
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
  const speaker = def.done.speaker ?? def.giver;
  return (
    <div className="modal celebrate" onClick={closeCelebration}>
      <div className="confetti">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18}s`, background: ['#ffc23d', '#e2483a', '#3b7be0', '#4cb050', '#ff8fb8'][i % 5] }} />)}</div>
      <div className="offer" onClick={(e) => e.stopPropagation()}>
        <h2>{t('wellDone')}</h2>
        <div className="offer-who">
          <Portrait id={speaker} className="giver-big" />
          <div className="bubble">
            <div className="bubble-head">
              <b>{tx(resident(speaker).name, lang)}</b>
              <button className="voice-btn" onClick={() => playVoice(def.done.id, lang)} aria-label={t('replayVoice')}><UiIcon name="replay" /></button>
            </div>
            <p>{tx(def.done, lang)}</p>
          </div>
        </div>
        <div className="reward big-reward">
          <span className="fly"><Shell />+{celebration.shells}</span>
          <span className="fly">{Array.from({ length: celebration.stars }, (_, i) => <Star key={i} />)}</span>
        </div>
        {celebration.levelUp && <div className="level-up"><Star className="icon-s" /> {t('levelUp', { level: celebration.levelUp })}</div>}
        <div className="offer-buttons"><button className="big yes" onClick={closeCelebration}>{t('hooray')}</button></div>
      </div>
    </div>
  );
}
