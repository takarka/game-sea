import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TIMES, type TimeOfDay } from '../engine/presets';
import { SEASON_IDS, type SeasonId } from '../content/seasons';
import { useSky, WEATHER_CHOICES, type WeatherChoice } from '../state/sky';
import { Medal } from './kit';
import type { IconName } from './UiIcon';

const TIME_ICON: Record<TimeOfDay, IconName> = { morning: 'morning', day: 'day', sunset: 'evening', night: 'night' };
const WEATHER_ICON: Record<WeatherChoice, IconName> = { auto: 'auto', calm: 'day', cloudy: 'cloud', rain: 'rain', storm: 'storm', fog: 'fog' };
const TIME_LABEL: Record<TimeOfDay, string> = { morning: 'timeMorning', day: 'timeDay', sunset: 'timeEvening', night: 'timeNight' };
const WEATHER_LABEL: Record<WeatherChoice, string> = { auto: 'weatherAuto', calm: 'weather_calm', cloudy: 'weather_cloudy', rain: 'weather_rain', storm: 'weather_storm', fog: 'weather_fog' };
const SEASON_LABEL: Record<SeasonId, string> = { summer: 'seasonSummer', autumn: 'seasonAutumn', winter: 'seasonWinter', spring: 'seasonSpring' };

/**
 * The sky panel: the child picks the time of day and the weather with big pictures (no reading).
 * The round button shows the current time of day; tapping it opens two rows of pictures.
 */
export function SkyMenu({ onOpen }: { onOpen?: () => void }) {
  const { t } = useTranslation();
  const { time, weather, season, setTime, setWeather, setSeason } = useSky();
  const [open, setOpen] = useState(false);
  return (
    <div className="sky">
      <Medal icon={TIME_ICON[time]} label={t('skyTitle')} pressed={open} aria-expanded={open} aria-controls="sky-panel"
        onClick={() => { if (!open) onOpen?.(); setOpen((o) => !o); }} />
      {open && (
        <>
          <div className="hud-menu-shade" onPointerDown={() => setOpen(false)} />
          <div className="sky-panel" id="sky-panel" role="group" aria-label={t('skyTitle')}>
            <div className="sky-row" role="group" aria-label={t('skyTime')}>
              {TIMES.map((id) => (
                <Medal key={id} small icon={TIME_ICON[id]} label={t(TIME_LABEL[id])} pressed={time === id} onClick={() => setTime(id)} />
              ))}
            </div>
            <div className="sky-row" role="group" aria-label={t('skyWeather')}>
              {WEATHER_CHOICES.map((id) => (
                <Medal key={id} small icon={WEATHER_ICON[id]} label={t(WEATHER_LABEL[id])} pressed={weather === id} onClick={() => setWeather(id)} />
              ))}
            </div>
            <div className="sky-row" role="group" aria-label={t('skySeason')}>
              {SEASON_IDS.map((id) => (
                <Medal key={id} small icon={id} label={t(SEASON_LABEL[id])} pressed={season === id} onClick={() => setSeason(id)} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
