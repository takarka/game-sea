import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { MOTOR_FUEL_CAPACITY, REFUEL_PRICE } from '../content/fuel';
import { useGame } from '../state/store';
import { GameDialog } from './GameDialog';
import { Shell } from './icons';
import { Medal, Plaque, YesPill } from './kit';
import { UiIcon } from './UiIcon';
import './fuelShop.css';

function FuelTank({ fuel }: { fuel: number }) {
  const { t } = useTranslation();
  const fill = 22 * fuel / MOTOR_FUEL_CAPACITY;
  return (
    <svg className="fuel-tank" viewBox="0 0 40 40" role="meter" aria-label={t('fuel')} aria-valuemin={0} aria-valuemax={MOTOR_FUEL_CAPACITY} aria-valuenow={fuel}>
      <path d="M12 8V4h12v4m5 4 5-5 4 4-5 5" fill="#7fd8cf" stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="5" y="8" width="29" height="29" rx="5" fill="#fffaf0" stroke="#23304d" strokeWidth="2.5" />
      <rect x="9" y={33 - fill} width="21" height={fill} rx={Math.min(2, fill / 2)} fill="#ffc23d" />
      <path d="M15 23h9m-4.5-4.5v9" stroke="#23304d" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function FuelIndicator({ fuel }: { fuel: number }) {
  const { t } = useTranslation();
  return (
    <div className="hud-fuel">
      <FuelTank fuel={fuel} />
      {fuel === 0 && <span role="status" aria-label={t('fuelRowing')} title={t('fuelRowing')}><UiIcon name="oars" /></span>}
    </div>
  );
}

export function FuelShop({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const { shells, boat, motorFuel, refuelMotorboat } = useGame();
  const motorSelected = boat === 'motorboat';
  const full = motorFuel === MOTOR_FUEL_CAPACITY;
  const hasShells = shells >= REFUEL_PRICE;
  const status = !motorSelected ? t('fuelMotorOnly') : full ? t('fuelFull') : !hasShells ? t('fuelShort') : null;

  return (
    <GameDialog titleId="fuel-shop-title" className="dlg-sheet" onDismiss={onDismiss}>
      <header className="dlg-head">
        <h2 id="fuel-shop-title" className="dlg-caption"><UiIcon name="shop" />{t('shop')}</h2>
        <Medal small icon="back" label={t('close')} onClick={onDismiss} />
      </header>
      <div className="fuel-shop-card">
        {motorSelected ? <FuelTank fuel={motorFuel} /> : <UiIcon name="fuel" />}
        <div className="fuel-shop-info">
          <h3>{t('fuel')}</h3>
          {status && <p role="status">{status}</p>}
        </div>
      </div>
      <div className="dlg-foot">
        <Plaque icon={<Shell />} value={shells} label={`${t('shells')}: ${shells}`} />
        {motorSelected && !full && (
          <YesPill label={`${t('fuelRefill')}: ${REFUEL_PRICE}`} disabled={!hasShells} onClick={() => {
            if (refuelMotorboat()) soundscape.playSfx('collect');
          }}><Shell className="pill-shell" />{REFUEL_PRICE}</YesPill>
        )}
      </div>
    </GameDialog>
  );
}
