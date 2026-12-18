import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BOATS, levelFor } from '../content';
import { useGame } from '../state/store';
import { promptInstall, useInstallState } from '../state/pwaInstall';
import { useSky } from '../state/sky';
import { Shell, Star } from './icons';
import { Medal, YesPill } from './kit';
import { Say, Speaker } from './dialogKit';
import { UiIcon } from './UiIcon';

const HOLD_MS = 2000;

/**
 * Parents Corner behind a 2-second hold gate: progress stats, sound/language,
 * session time reminder, and progress reset.
 */
export function ParentsCorner({ open, onClose, onReset }: { open: boolean; onClose: () => void; onReset?: () => void }) {
  const { t } = useTranslation();
  const {
    lang, setLang, muted, setMuted, sessionLimitMin, setSessionLimit,
    completed, shells, stars, boats, resetProgress, openAll, setOpenAll,
  } = useGame();

  const [unlocked, setUnlocked] = useState(false);
  const [holdPct, setHoldPct] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const timerRef = useRef<number | null>(null);
  const install = useInstallState();
  const quietStorm = useSky((s) => s.quietStorm);
  const setQuietStorm = useSky((s) => s.setQuietStorm);

  useEffect(() => {
    if (!open) {
      setUnlocked(false);
      setHoldPct(0);
      setConfirmReset(false);
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    }
  }, [open]);

  if (!open) return null;

  const startHold = () => {
    if (unlocked || timerRef.current) return;
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / HOLD_MS) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        setUnlocked(true);
      }
    }, 30);
  };

  const stopHold = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (!unlocked) setHoldPct(0);
  };

  const totalMissions = Object.values(completed).reduce((a, b) => a + b, 0);
  const level = levelFor(stars);

  return (
    <div className="modal dlg-modal" onClick={onClose}>
      <div className="parents-card" role="dialog" aria-modal="true" aria-labelledby="pc-title" onClick={(e) => e.stopPropagation()}>
        <div className="pc-head">
          <h2 id="pc-title"><UiIcon name="lock" /> {t('parentsTitle')}</h2>
          <Medal small icon="back" label={t('close')} onClick={onClose} />
        </div>

        {!unlocked ? (
          <div className="pc-gate">
            <p>{t('parentGateText')}</p>
            <button
              className="big hold-btn"
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
            >
              <span className="hold-fill" style={{ width: `${holdPct}%` }} />
              <span className="hold-label"><UiIcon name="lock" /> {t('parentGateHold')}</span>
            </button>
          </div>
        ) : (
          <div className="pc-body">
            <div className="pc-stats">
              <div><span>{t('statsMissions')}</span><b>{totalMissions}</b></div>
              <div><span>{t('statsLevel')}</span><b>{level}</b></div>
              <div><span>{t('statsBoats')}</span><b>{boats.length} / {BOATS.length}</b></div>
              <div><span><Shell className="icon-s" /> / <Star className="icon-s" /></span><b>{shells} / {stars}</b></div>
            </div>

            <div className="pc-row">
              <span>{t('langName')}</span>
              <div className="pc-pills">
                <button className={'pc-pill' + (lang === 'kk' ? ' on' : '')} onClick={() => setLang('kk')}>Қазақша</button>
                <button className={'pc-pill' + (lang === 'ru' ? ' on' : '')} onClick={() => setLang('ru')}>Русский</button>
              </div>
            </div>

            <div className="pc-row">
              <span><UiIcon name={muted ? 'mute' : 'sound'} /></span>
              <div className="pc-pills">
                <button className={'pc-pill' + (!muted ? ' on' : '')} onClick={() => setMuted(false)} aria-label={t('soundOn')}><UiIcon name="sound" /></button>
                <button className={'pc-pill' + (muted ? ' on' : '')} onClick={() => setMuted(true)} aria-label={t('soundOff')}><UiIcon name="mute" /></button>
              </div>
            </div>

            <div className="pc-row">
              <span>{t('sessionLimit')}</span>
              <div className="pc-pills">
                {([0, 10, 15] as const).map((m) => (
                  <button
                    key={m}
                    className={'pc-pill' + (sessionLimitMin === m ? ' on' : '')}
                    onClick={() => setSessionLimit(m)}
                  >
                    {m === 0 ? t('limitOff') : t('limitMin', { m })}
                  </button>
                ))}
              </div>
            </div>

            <div className="pc-row">
              <span>{t('quietStorm')}</span>
              <div className="pc-pills">
                <button className={'pc-pill' + (quietStorm ? ' on' : '')} onClick={() => setQuietStorm(true)}>{t('yes')}</button>
                <button className={'pc-pill' + (!quietStorm ? ' on' : '')} onClick={() => setQuietStorm(false)}>{t('no')}</button>
              </div>
            </div>

            <div className="pc-row">
              <span>{t('openAll')}</span>
              <div className="pc-pills">
                <button className={'pc-pill' + (openAll ? ' on' : '')} onClick={() => setOpenAll(true)}>{t('yes')}</button>
                <button className={'pc-pill' + (!openAll ? ' on' : '')} onClick={() => setOpenAll(false)}>{t('no')}</button>
              </div>
            </div>

            <div className="pc-row pc-install">
              <span>{t('installTitle')}</span>
              {install === 'available'
                ? <button className="pc-pill on" onClick={() => { void promptInstall(); }}>{t('installBtn')}</button>
                : <span className="pc-hint">{t(install === 'installed' ? 'installDone' : install === 'ios' ? 'installIos' : 'installBrowser')}</span>}
            </div>

            <div className="pc-reset">
              {!confirmReset ? (
                <button className="small-btn danger" onClick={() => setConfirmReset(true)}>
                  <UiIcon name="trash" /> {t('resetProgress')}
                </button>
              ) : (
                <div className="pc-confirm">
                  <span>{t('resetConfirm')}</span>
                  <button className="small-btn danger" onClick={() => { resetProgress(); onReset?.(); onClose(); }}>{t('yes')}</button>
                  <button className="small-btn" onClick={() => setConfirmReset(false)}>{t('cancel')}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Gentle, non-blocking reminder when the parent-configured session timer expires. */
export function RestReminder({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <div className="modal dlg-modal" onClick={onDismiss}>
      <div className="dlg-card" role="dialog" aria-modal="true" aria-labelledby="rest-title" onClick={(e) => e.stopPropagation()}>
        <Speaker id="alem" />
        <section className="dlg-panel">
          <h2 id="rest-title" className="dlg-title">{t('restTitle')}</h2>
          <Say>{t('restText')}</Say>
          <div className="dlg-foot dlg-foot-end">
            <YesPill label={t('restOk')} onClick={onDismiss} autoFocus>{t('restOk')}</YesPill>
          </div>
        </section>
      </div>
    </div>
  );
}
