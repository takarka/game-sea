import { useTranslation } from 'react-i18next';
import { useGame } from '../state/store';
import { island } from '../content';
import { tx } from '../i18n';
import type { Lang } from '../content/types';
import { Shell, Star } from './icons';
import { CelebrationScreen, MissionChip, NoteBubble, OfferDialog, TaskBoard } from './Missions';

export function Hud({ onLeave, showHint }: { onLeave: () => void; showHint: boolean }) {
  const { t } = useTranslation();
  const { shells, stars, lang, setLang, dockedAt, active } = useGame();
  const port = dockedAt ? island(dockedAt).port : null;
  const other: Lang = lang === 'kk' ? 'ru' : 'kk';
  return (
    <div className="hud">
      <div className="counters">
        <div className="pill" aria-label={t('shells')}><Shell /><b>{shells}</b></div>
        <div className="pill" aria-label={t('stars')}><Star /><b>{stars}</b></div>
      </div>
      <button className="lang" onClick={() => setLang(other)} aria-label={t('langName', { lng: other })}>
        {other === 'kk' ? 'ҚАЗ' : 'РУС'}
      </button>
      <MissionChip />
      {showHint && !port && !active && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {port && dockedAt && (
        <div className="port-card">
          <div className="port-name">⚓ {tx(port.name, lang)}</div>
          <TaskBoard island={dockedAt} />
          <button className="big" onClick={onLeave}>⛵ {t('leave')}</button>
        </div>
      )}
      <NoteBubble />
      <OfferDialog />
      <CelebrationScreen />
    </div>
  );
}
