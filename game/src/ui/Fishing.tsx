import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { playVoice, stopVoice } from '../audio/voice';
import { resident } from '../content';
import { FISH_DELIVERY_SHELLS, FISH_RELEASE_SHELLS, FISHING_LINES } from '../content/fishing';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { GameDialog } from './GameDialog';
import { CardPic, Portrait, Shell } from './icons';
import { Medal, PrimaryButton, YesPill } from './kit';
import { RewardPile, Say, Speaker } from './dialogKit';
import { UiIcon } from './UiIcon';
import './fishing.css';

type FishingPhase = 'ready' | 'waiting' | 'biting' | 'caught' | 'released';
const BITE_DELAY = 2400;

export function FishingGame({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const { lang, keepFish, addReward } = useGame();
  const [phase, setPhase] = useState<FishingPhase>('ready');
  const settled = useRef(false);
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
  const copy = line ? tx(line, lang) : phase === 'released' ? t('fishReleased') : t('fishWaiting');

  return (
    <GameDialog titleId="fishing-title" className="dlg-sheet dlg-fishing" onDismiss={onDismiss}>
      <header className="dlg-head">
        <h2 id="fishing-title" className="dlg-caption"><UiIcon name="fishing" />{t('fishing')}</h2>
        <Medal small icon="back" label={t('close')} onClick={onDismiss} />
      </header>
      <div className="fishing-play">
        {showingCatch ? (
          <div className={'fishing-pond fishing-catch' + (phase === 'released' ? ' is-gone' : '')}><CardPic token="fish" /></div>
        ) : (
          <button type="button" className={'fishing-pond fishing-' + phase} aria-disabled={phase === 'waiting'} aria-label={pondLabel} onClick={tapWater}>
            {phase === 'ready' ? <UiIcon name="fishing" /> : <span className="fishing-float" aria-hidden="true" />}
            {phase !== 'waiting' && <span className="fishing-tap" aria-hidden="true" />}
          </button>
        )}
        <Say className="fishing-say" onListen={line ? () => playVoice(line.id, lang) : undefined}>
          <span role="status" aria-atomic="true">{copy}</span>
        </Say>
      </div>
      {phase === 'caught' && (
        <div className="dlg-foot">
          <Medal face={<Portrait id="aisha" className="fishing-aisha" />} label={t('fishKeep')}
            badge={<UiIcon name="cargo" />} className="fishing-keep" onClick={takeFish} />
          <YesPill label={t('fishRelease')} icon="splash" onClick={releaseFish}
            autoFocus><Shell className="pill-shell" />+{FISH_RELEASE_SHELLS}</YesPill>
        </div>
      )}
      {phase === 'released' && (
        <div className="dlg-foot">
          <RewardPile shells={FISH_RELEASE_SHELLS} plus />
          <PrimaryButton variant="leaf" icon="check" label={t('hooray')} onClick={onDismiss} autoFocus />
        </div>
      )}
    </GameDialog>
  );
}

export function FishDelivered({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const { lang } = useGame();
  return (
    <GameDialog titleId="fish-delivered" className="dlg-bare" onDismiss={onDismiss}>
      <div className="dlg-card">
        <Speaker id="aisha" name={tx(resident('aisha').name, lang)} />
        <section className="dlg-panel">
          <Say><span id="fish-delivered">{t('fishDelivered')}</span></Say>
          <div className="dlg-foot">
            <RewardPile shells={FISH_DELIVERY_SHELLS} plus />
            <PrimaryButton variant="leaf" icon="check" label={t('hooray')} onClick={onDismiss} autoFocus />
          </div>
        </section>
      </div>
    </GameDialog>
  );
}
