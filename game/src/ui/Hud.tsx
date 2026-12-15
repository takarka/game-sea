import { useTranslation } from 'react-i18next';
import { useGame } from '../state/store';
import { island } from '../content';
import { tx } from '../i18n';
import type { Lang } from '../content/types';

const Shell = () => (
  <svg viewBox="0 0 40 40" className="icon"><path d="M20 4 C9 10 4 20 6 30 L20 36 L34 30 C36 20 31 10 20 4Z" fill="#ffb3a1" stroke="#c45b4a" strokeWidth="2.5"/><path d="M20 6 V34 M13 10 L11 31 M27 10 L29 31" stroke="#c45b4a" strokeWidth="2" fill="none"/></svg>
);
const Star = () => (
  <svg viewBox="0 0 40 40" className="icon"><path d="M20 3 L25 15 L38 15.5 L28 24 L31.5 37 L20 29.5 L8.5 37 L12 24 L2 15.5 L15 15 Z" fill="#ffd23f" stroke="#c9901a" strokeWidth="2.5" strokeLinejoin="round"/></svg>
);

export function Hud({ onLeave, showHint }: { onLeave: () => void; showHint: boolean }) {
  const { t } = useTranslation();
  const { shells, stars, lang, setLang, dockedAt } = useGame();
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
      {showHint && !port && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {port && (
        <div className="port-card">
          <div className="port-name">⚓ {tx(port.name, lang)}</div>
          <button className="big" onClick={onLeave}>⛵ {t('leave')}</button>
        </div>
      )}
    </div>
  );
}
