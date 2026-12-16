import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../state/weather';
import { Portrait } from './icons';
import { UiIcon, type IconName } from './UiIcon';
import './weather.css';

/** Picture-only weather plaque next to the counters; hidden in fair weather. */
export function WeatherBadge() {
  const { t } = useTranslation();
  const kind = useWeather((s) => s.kind);
  const rainbow = useWeather((s) => s.rainbow);
  const fog = useWeather((s) => s.fog);
  const shown = rainbow && (kind === 'calm' || kind === 'cloudy') ? 'rainbow' : fog && kind === 'calm' ? 'fog' : kind;
  if (shown === 'calm') return null;
  const icon: IconName = shown === 'cloudy' ? 'cloud' : shown;
  return (
    <div className={`kit-plaque weather-badge weather-${shown}`} role="img" aria-label={t(`weather_${shown}`)} key={shown}>
      <UiIcon name={icon} className="weather-badge-icon" />
    </div>
  );
}

/** Alem's short line when the rain starts or a rainbow shows (text only, same look as the task note). */
export function WeatherNote() {
  const { t } = useTranslation();
  const line = useWeather((s) => s.line);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!line) return;
    setShown(line.key);
    const id = setTimeout(() => setShown(null), 4500);
    return () => clearTimeout(id);
  }, [line]);
  if (!line || shown !== line.key) return null;
  return (
    <div className="note weather-note" key={line.key} role="status">
      <Portrait id="alem" className="note-face" />
      <div className="note-bubble">{t(line.id === 'rain' ? 'weather_say_rain' : 'weather_say_rainbow')}</div>
    </div>
  );
}
