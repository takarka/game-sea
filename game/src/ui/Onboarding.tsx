import { useTranslation } from 'react-i18next';
import type { Lang } from '../content/types';
import { useGame } from '../state/store';
import { Portrait } from './icons';
import { UiIcon } from './UiIcon';

/** First-launch greeting: Алем wakes Captain Дәулет up to start sailing. */
export function Onboarding() {
  const { t } = useTranslation();
  const { onboarded, completeOnboarding, lang, setLang } = useGame();
  if (onboarded) return null;

  const other: Lang = lang === 'kk' ? 'ru' : 'kk';

  return (
    <div className="modal">
      <div className="offer onboarding">
        <button className="small-btn ob-lang" onClick={() => setLang(other)}>
          {other === 'kk' ? 'ҚАЗ' : 'РУС'}
        </button>
        <Portrait id="alem" className="giver-big" />
        <h2>{t('wakeUpTitle')}</h2>
        <div className="bubble"><p>{t('wakeUpText')}</p></div>
        <button className="big yes" onClick={completeOnboarding}>
          <UiIcon name="sail" /> {t('wakeUpBtn')}
        </button>
      </div>
    </div>
  );
}
