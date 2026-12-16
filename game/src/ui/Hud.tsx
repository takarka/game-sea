import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { stopVoice } from '../audio/voice';
import { useGame } from '../state/store';
import { canSailInZone, island, levelFor, mission, zone } from '../content';
import { currentTarget } from '../engine/missions';
import { tx } from '../i18n';
import type { Lang } from '../content/types';
import { Shell, Star } from './icons';
import { UiIcon } from './UiIcon';
import { Workshop } from './Workshop';
import type { BoatId } from '../content/types';
import { CelebrationScreen, MissionChip, NoteBubble, OfferDialog, TaskBoard } from './Missions';
import { Onboarding } from './Onboarding';
import { ParentsCorner, RestReminder } from './ParentsCorner';

const travelRoutes: Partial<Record<string, string[]>> = {
  home: ['bamboo'],
  bamboo: ['home', 'turtle_beach'],
  turtle_beach: ['bamboo'],
};

export function Hud({ onLeave, onSailToPort, onSwap, onReset, showHint }: {
  onLeave: () => void;
  onSailToPort: (id: string) => void;
  onSwap: (id: BoatId) => void;
  onReset: () => void;
  showHint: boolean;
}) {
  const { t } = useTranslation();
  const { shells, stars, lang, setLang, muted, setMuted, boat, dockedAt, active, workshop, openWorkshop, sessionLimitMin } = useGame();
  const [parentsOpen, setParentsOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);

  useEffect(() => {
    if (!sessionLimitMin) { setRestOpen(false); return; }
    const id = window.setTimeout(() => setRestOpen(true), sessionLimitMin * 60_000);
    return () => clearTimeout(id);
  }, [sessionLimitMin]);
  const port = dockedAt ? island(dockedAt).port : null;
  const routes = (dockedAt ? travelRoutes[dockedAt] ?? [] : []).map(island)
    .filter((destination) => canSailInZone(zone(destination.zone), boat, levelFor(stars)));
  const missionPort = active ? currentTarget(mission(active.id), active)?.island : undefined;
  const hasMissionRoute = routes.some((destination) => destination.id === missionPort);
  const other: Lang = lang === 'kk' ? 'ru' : 'kk';
  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    if (next) stopVoice();
    soundscape.syncPlayback();
  };
  return (
    <div className="hud">
      <div className="hud-bar">
        <div className="counters">
          <div className="pill" aria-label={t('shells')}><Shell /><b>{shells}</b></div>
          <div className="pill" aria-label={t('stars')}><Star /><b>{stars}</b></div>
        </div>
        <div className="top-right">
          <button className="sound" onClick={() => { soundscape.unlock(); soundscape.playHorn(boat); }} aria-label={t('horn')}><UiIcon name="horn" /></button>
          <button className="sound" onClick={toggleSound} aria-label={muted ? t('soundOn') : t('soundOff')}><UiIcon name={muted ? 'mute' : 'sound'} /></button>
          <button className="lang" onClick={() => setLang(other)} aria-label={t('langName', { lng: other })}>{other === 'kk' ? 'ҚАЗ' : 'РУС'}</button>
          <button className="sound" onClick={() => setParentsOpen(true)} aria-label={t('parentsTitle')}><UiIcon name="settings" /></button>
        </div>
      </div>
      <MissionChip />
      {showHint && !port && !active && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {port && dockedAt && !workshop && (
        <section className="port-card" aria-labelledby="port-name">
          <h1 className="port-name" id="port-name"><span><UiIcon name="anchor" /></span>{tx(port.name, lang)}</h1>
          <TaskBoard island={dockedAt} />
          <div className="port-buttons">
            {port.hasWorkshop && <button className="action action-secondary" onClick={() => openWorkshop(true)}><UiIcon name="wrench" />{t('workshop')}</button>}
            {routes.map((destination) => (
              <button key={destination.id} className={`action ${destination.id === missionPort ? 'action-primary' : 'action-secondary'}`}
                onClick={() => onSailToPort(destination.id)}>
                <UiIcon name="anchor" />{tx(dockedAt === 'home' ? zone(destination.zone).name : destination.port!.name, lang)}
              </button>
            ))}
            <button className={`action ${hasMissionRoute ? 'action-secondary' : 'action-primary'}`} onClick={onLeave}><UiIcon name="sail" />{t('leave')}</button>
          </div>
        </section>
      )}
      <NoteBubble />
      <OfferDialog />
      <Workshop onSwap={onSwap} />
      <CelebrationScreen />
      <Onboarding />
      <ParentsCorner open={parentsOpen} onClose={() => setParentsOpen(false)} onReset={onReset} />
      <RestReminder open={restOpen} onDismiss={() => setRestOpen(false)} />
    </div>
  );
}
