import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { stopVoice } from '../audio/voice';
import { useGame } from '../state/store';
import { island } from '../content';
import { tx } from '../i18n';
import type { Lang } from '../content/types';
import { Shell, Star } from './icons';
import { Workshop } from './Workshop';
import type { BoatId } from '../content/types';
import { CelebrationScreen, MissionChip, NoteBubble, OfferDialog, TaskBoard } from './Missions';

export function Hud({ onLeave, onSwap, showHint }: { onLeave: () => void; onSwap: (id: BoatId) => void; showHint: boolean }) {
  const { t } = useTranslation();
  const { shells, stars, lang, setLang, muted, setMuted, boat, dockedAt, active, openWorkshop } = useGame();
  const port = dockedAt ? island(dockedAt).port : null;
  const other: Lang = lang === 'kk' ? 'ru' : 'kk';
  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    if (next) stopVoice();
    soundscape.syncPlayback();
  };
  return (
    <div className="hud">
      <div className="counters">
        <div className="pill" aria-label={t('shells')}><Shell /><b>{shells}</b></div>
        <div className="pill" aria-label={t('stars')}><Star /><b>{stars}</b></div>
      </div>
      <div className="top-right">
        <button className="sound" onClick={() => { soundscape.unlock(); soundscape.playHorn(boat); }} aria-label={t('horn')}>
          📯
        </button>
        <button className="sound" onClick={toggleSound} aria-label={muted ? t('soundOn') : t('soundOff')}>
          {muted ? '🔇' : '🔊'}
        </button>
        <button className="lang" onClick={() => setLang(other)} aria-label={t('langName', { lng: other })}>
          {other === 'kk' ? 'ҚАЗ' : 'РУС'}
        </button>
      </div>
      <MissionChip />
      {showHint && !port && !active && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {port && dockedAt && (
        <div className="port-card">
          <div className="port-name">⚓ {tx(port.name, lang)}</div>
          <TaskBoard island={dockedAt} />
          <div className="port-buttons">
            {port.hasWorkshop && <button className="big wk" onClick={() => openWorkshop(true)}>🔧 {t('workshop')}</button>}
            <button className="big" onClick={onLeave}>⛵ {t('leave')}</button>
          </div>
        </div>
      )}
      <NoteBubble />
      <OfferDialog />
      <Workshop onSwap={onSwap} />
      <CelebrationScreen />
    </div>
  );
}
