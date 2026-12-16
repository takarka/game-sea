import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { stopVoice } from '../audio/voice';
import { useGame } from '../state/store';
import { canSailInZone, island, levelFor, mission, zone } from '../content';
import { currentTarget } from '../engine/missions';
import { FISH_DELIVERY_PORT, FISHING_LEVEL, FISHING_PORT } from '../content/fishing';
import { tx } from '../i18n';
import type { Lang } from '../content/types';
import { CardPic, Shell, Star } from './icons';
import { UiIcon } from './UiIcon';
import { Workshop } from './Workshop';
import type { BoatId } from '../content/types';
import { CelebrationScreen, MissionChip, NoteBubble, OfferDialog, TaskBoard } from './Missions';
import { Onboarding } from './Onboarding';
import { ParentsCorner, RestReminder } from './ParentsCorner';
import { FishDelivered, FishingGame } from './Fishing';
import { FuelIndicator, FuelShop } from './FuelShop';
import { WorldMap, type MapWorldState } from './WorldMap';

const travelRoutes: Partial<Record<string, string[]>> = {
  home: ['bamboo'],
  bamboo: ['home', 'turtle_beach'],
  turtle_beach: ['bamboo', 'lighthouse'],
  lighthouse: ['turtle_beach', 'fishing_village'],
  fishing_village: ['lighthouse', 'volcanic_island', 'island_city'],
  volcanic_island: ['fishing_village', 'island_city'],
  island_city: ['fishing_village', 'volcanic_island'],
};

export function Hud({ onLeave, onSailToPort, onSetDestination, getWorldState, onSwap, onReset, showHint }: {
  onLeave: () => void;
  onSailToPort: (id: string) => void;
  onSetDestination: (x: number, z: number) => void;
  getWorldState: () => MapWorldState;
  onSwap: (id: BoatId) => void;
  onReset: () => void;
  showHint: boolean;
}) {
  const { t } = useTranslation();
  const { shells, stars, lang, setLang, muted, setMuted, boat, dockedAt, active, workshop, openWorkshop, sessionLimitMin, fishAboard, deliverFish, motorFuel } = useGame();
  const [parentsOpen, setParentsOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [fishingOpen, setFishingOpen] = useState(false);
  const [fishDelivered, setFishDelivered] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    if (!sessionLimitMin) { setRestOpen(false); return; }
    const id = window.setTimeout(() => setRestOpen(true), sessionLimitMin * 60_000);
    return () => clearTimeout(id);
  }, [sessionLimitMin]);
  const port = dockedAt ? island(dockedAt).port : null;
  const portZone = dockedAt ? zone(island(dockedAt).zone) : null;
  const level = levelFor(stars);
  const routes = (dockedAt ? travelRoutes[dockedAt] ?? [] : []).map(island)
    .filter((destination) => canSailInZone(zone(destination.zone), boat, level));
  const missionPort = active ? currentTarget(mission(active.id), active)?.island : undefined;
  const highlightedRoute = routes.some((destination) => destination.id === missionPort) ? missionPort
    : fishAboard && routes.some((destination) => destination.id === FISH_DELIVERY_PORT) ? FISH_DELIVERY_PORT : undefined;
  const canFish = dockedAt === FISHING_PORT && level >= FISHING_LEVEL && !fishAboard;
  const canDeliverFish = dockedAt === FISH_DELIVERY_PORT && fishAboard;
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
          <button className="sound" onClick={() => setMapOpen(true)} aria-label={t('map')}><UiIcon name="map" /></button>
          <button className="sound" onClick={() => { soundscape.unlock(); soundscape.playHorn(boat); }} aria-label={t('horn')}><UiIcon name="horn" /></button>
          <button className="sound" onClick={toggleSound} aria-label={muted ? t('soundOn') : t('soundOff')}><UiIcon name={muted ? 'mute' : 'sound'} /></button>
          <button className="lang" onClick={() => setLang(other)} aria-label={t('langName', { lng: other })}>{other === 'kk' ? 'ҚАЗ' : 'РУС'}</button>
          <button className="sound" onClick={() => setParentsOpen(true)} aria-label={t('parentsTitle')}><UiIcon name="settings" /></button>
        </div>
      </div>
      {boat === 'motorboat' && !workshop && <FuelIndicator fuel={motorFuel} />}
      <MissionChip />
      {showHint && !port && !active && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {port && dockedAt && !workshop && (
        <section className="port-card" aria-labelledby="port-name">
          <h1 className="port-name" id="port-name"><span><UiIcon name="anchor" /></span>{tx(port.name, lang)}</h1>
          <TaskBoard island={dockedAt} />
          {fishAboard && !canDeliverFish && <p className="fish-cargo"><CardPic token="fish" />{t('fishCargo')}</p>}
          <div className="port-buttons">
            {port.hasWorkshop && <button className="action action-secondary" onClick={() => openWorkshop(true)}><UiIcon name="wrench" />{t('workshop')}</button>}
            {port.hasShop && <button className="action action-secondary" onClick={() => setShopOpen(true)}><UiIcon name="shop" />{t('shop')}</button>}
            {canFish && <button className="action action-secondary" onClick={() => setFishingOpen(true)}><UiIcon name="fishing" />{t('fishing')}</button>}
            {canDeliverFish && <button className="action action-primary" onClick={() => {
              if (deliverFish()) { soundscape.playSfx('celebrate'); setFishDelivered(true); }
            }}><UiIcon name="check" />{t('fishDeliver')}</button>}
            {routes.map((destination) => {
              const nextZone = zone(destination.zone);
              const name = portZone && nextZone.minLevel > portZone.minLevel ? nextZone.name : destination.port!.name;
              return (
                <button key={destination.id} className={`action ${destination.id === highlightedRoute ? 'action-primary' : 'action-secondary'}`}
                  onClick={() => onSailToPort(destination.id)}>
                  <UiIcon name="anchor" />{tx(name, lang)}
                </button>
              );
            })}
            <button className={`action ${highlightedRoute || canDeliverFish ? 'action-secondary' : 'action-primary'}`} onClick={onLeave}><UiIcon name="sail" />{t('leave')}</button>
          </div>
        </section>
      )}
      <NoteBubble />
      <OfferDialog />
      <Workshop onSwap={onSwap} />
      <CelebrationScreen />
      {port?.hasShop && shopOpen && <FuelShop onDismiss={() => setShopOpen(false)} />}
      {canFish && fishingOpen && <FishingGame onDismiss={() => setFishingOpen(false)} />}
      {fishDelivered && dockedAt === FISH_DELIVERY_PORT && <FishDelivered onDismiss={() => setFishDelivered(false)} />}
      <Onboarding />
      <ParentsCorner open={parentsOpen} onClose={() => setParentsOpen(false)} onReset={onReset} />
      <RestReminder open={restOpen} onDismiss={() => setRestOpen(false)} />
      <WorldMap
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        getWorldState={getWorldState}
        onSetDestination={onSetDestination}
        onSailToPort={onSailToPort}
      />
    </div>
  );
}
