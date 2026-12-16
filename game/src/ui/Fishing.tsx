import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { playVoice, stopVoice } from '../audio/voice';
import { FISH_DELIVERY_SHELLS, FISH_RELEASE_SHELLS, FISHING_LINES } from '../content/fishing';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { GameDialog } from './GameDialog';
import { CardPic, Shell } from './icons';
import { UiIcon } from './UiIcon';
import './fishing.css';

type FishingPhase = 'ready' | 'waiting' | 'biting' | 'caught' | 'released';
const BITE_DELAY = 2400;

export function FishingGame({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const { lang, keepFish, addReward } = useGame();
  const [phase, setPhase] = useState<FishingPhase>('ready');
  const settled = useRef(false);
  const nextAction = useRef<HTMLButtonElement>(null);
  const line = phase === 'ready' || phase === 'biting' || phase === 'caught' ? FISHING_LINES[phase] : null;

  useEffect(() => {
    if (!line) return;
    playVoice(line.id, lang);
    return stopVoice;
  }, [line, lang]);

  useEffect(() => {
    if (phase !== 'waiting') return;
    const timer = window.setTimeout(() => setPhase('biting'), BITE_DELAY);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'caught' || phase === 'released') nextAction.current?.focus();
  }, [phase]);

  const tapWater = () => {
    if (phase === 'ready') setPhase('waiting');
    if (phase === 'biting') {
      soundscape.playSfx('collect');
      setPhase('caught');
    }
  };

  const releaseFish = () => {
    if (settled.current) return;
    settled.current = true;
    addReward(FISH_RELEASE_SHELLS, 0);
    soundscape.playSfx('celebrate');
    setPhase('released');
  };

  const takeFish = () => {
    if (settled.current || !keepFish()) return;
    settled.current = true;
    onDismiss();
  };

  const showingCatch = phase === 'caught' || phase === 'released';
  const pondLabel = phase === 'ready' ? t('fishCast') : phase === 'waiting' ? t('fishWaiting') : t('fishReel');

  return (
    <GameDialog titleId="fishing-title" onDismiss={onDismiss}>
      <div className="fishing-game">
        <header className="fishing-head">
          <h2 id="fishing-title"><UiIcon name="fishing" /> {t('fishing')}</h2>
          <button className="voice-btn" onClick={onDismiss} aria-label={t('close')}><UiIcon name="close" /></button>
        </header>
        <div className="fishing-play">
          {showingCatch ? (
            <div className="fishing-pond fishing-catch"><CardPic token="fish" /></div>
          ) : (
            <button type="button" className={'fishing-pond fishing-' + phase} aria-disabled={phase === 'waiting'} onClick={tapWater}>
              {phase === 'ready' ? <UiIcon name="fishing" /> : <span className="fishing-float" aria-hidden="true" />}
              <strong>{pondLabel}</strong>
            </button>
          )}
          {phase !== 'waiting' && <div className="fishing-copy">
            <p role="status" aria-atomic="true">{line ? tx(line, lang) : phase === 'released' ? t('fishReleased') : t('fishWaiting')}</p>
            {line && <button className="voice-btn" onClick={() => playVoice(line.id, lang)} aria-label={t('replayVoice')}><UiIcon name="replay" /></button>}
          </div>}
        </div>
        {phase === 'caught' && (
          <div className="fishing-actions">
            <button ref={nextAction} className="action action-primary" onClick={releaseFish}>{t('fishRelease')}</button>
            <button className="action action-secondary" onClick={takeFish}>{t('fishKeep')}</button>
          </div>
        )}
        {phase === 'released' && (
          <div className="fishing-actions">
            <FishingReward shells={FISH_RELEASE_SHELLS} />
            <button ref={nextAction} className="action action-primary" onClick={onDismiss}>{t('hooray')}</button>
          </div>
        )}
      </div>
    </GameDialog>
  );
}

function FishingReward({ shells }: { shells: number }) {
  const { t } = useTranslation();
  return <span className="reward" aria-label={t('shells')}><Shell className="icon-s" /> +{shells}</span>;
}

export function FishDelivered({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <GameDialog titleId="fish-delivered" onDismiss={onDismiss}>
      <h2 id="fish-delivered">{t('fishDelivered')}</h2>
      <div className="fishing-actions">
        <FishingReward shells={FISH_DELIVERY_SHELLS} />
        <button className="action action-primary" onClick={onDismiss}>{t('hooray')}</button>
      </div>
    </GameDialog>
  );
}
