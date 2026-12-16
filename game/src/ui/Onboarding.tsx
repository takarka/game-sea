import { useTranslation } from 'react-i18next';
import type { Lang } from '../content/types';
import { useGame } from '../state/store';
import { Medal, PrimaryButton } from './kit';
import { Say, Speaker } from './dialogKit';

/** First-launch greeting: Алем wakes Captain Дәулет up to start sailing. */
export function Onboarding() {
  const { t } = useTranslation();
  const { onboarded, completeOnboarding, lang, setLang } = useGame();
  if (onboarded) return null;

  const other: Lang = lang === 'kk' ? 'ru' : 'kk';

  return (
    <div className="modal dlg-modal">
      <div className="dlg-card dlg-onboard" role="dialog" aria-modal="true" aria-labelledby="ob-title">
        <Speaker id="alem" />
        <section className="dlg-panel">
          <Medal small className="dlg-corner" face={<span className="lang-face">{other === 'kk' ? 'ҚАЗ' : 'РУС'}</span>}
            label={t('langName', { lng: other })} onClick={() => setLang(other)} />
          <h2 id="ob-title" className="dlg-title">{t('wakeUpTitle')}</h2>
          <Say>{t('wakeUpText')}</Say>
          <div className="dlg-foot dlg-foot-end">
            <PrimaryButton icon="sail" label={t('wakeUpBtn')} caption={t('wakeUpBtn')} onClick={completeOnboarding} autoFocus />
          </div>
        </section>
      </div>
    </div>
  );
}
