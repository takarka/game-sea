import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CardPic, Portrait, Shell, Star } from './icons';
import { Medal } from './kit';
import './dialogs.css';

/** Reward as a small pile: one to three shells with the number, then the star(s). */
export function RewardPile({ shells, stars = 0, plus, className }: { shells: number; stars?: number; plus?: boolean; className?: string }) {
  const { t } = useTranslation();
  const pile = Math.min(3, Math.max(1, Math.ceil(shells / 3)));
  return (
    <span className={['dlg-pile', className].filter(Boolean).join(' ')} role="img" aria-label={t('rewardAmounts', { shells, stars })}>
      {shells > 0 && (
        <span className="pile-part" aria-hidden="true">
          <span className="pile-stack">{Array.from({ length: pile }, (_, i) => <Shell key={i} className="pile-icon" />)}</span>
          <b>{plus ? '+' : ''}{shells}</b>
        </span>
      )}
      {stars > 0 && (
        <span className="pile-part" aria-hidden="true">
          <Star className="pile-icon" />
          <b>{plus ? '+' : ''}{stars}</b>
        </span>
      )}
    </span>
  );
}

/** The request as a rebus of big paper tiles; arrows stay bare between tiles. */
export function Rebus({ card }: { card: string[] }) {
  return (
    <div className="dlg-rebus" aria-hidden="true" data-count={card.length}>
      {card.map((tk, i) => (
        <span key={i} className={tk === 'arrow' ? 'rebus-arrow' : 'rebus-tile'}><CardPic token={tk} /></span>
      ))}
    </div>
  );
}

/** Big portrait that overlaps the panel, with the name on a small coral tag. */
export function Speaker({ id, name, children }: { id: string; name?: string; children?: ReactNode }) {
  return (
    <div className="dlg-who">
      <span className="dlg-face"><Portrait id={id} className="dlg-portrait" /></span>
      {name && <span className="dlg-name">{name}</span>}
      {children}
    </div>
  );
}

/** Speech bubble with a "listen" medal (voice icon). */
export function Say({ children, onListen, className }: { children: ReactNode; onListen?: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={['dlg-say', className].filter(Boolean).join(' ')}>
      <div className="dlg-bubble">{children}</div>
      {onListen && <Medal small icon="voice" label={t('listen')} className="dlg-listen" onClick={onListen} />}
    </div>
  );
}
