import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { soundscape } from '../audio/soundscape';
import { stopVoice } from '../audio/voice';
import { useCaptainLevel, useGame } from '../state/store';
import { LEVELS, canSailInZone, island, mission, missionsAt, zone } from '../content';
import { currentTarget } from '../engine/missions';
import { FISH_DELIVERY_PORT, FISHING_LEVEL, FISHING_PORT } from '../content/fishing';
import { tx } from '../i18n';
import type { Lang } from '../content/types';
import { CardPic, Shell, Star } from './icons';
import { Medal, Plaque, PrimaryButton } from './kit';
import './hud.css';
import { Workshop } from './Workshop';
import type { BoatId } from '../content/types';
import { CelebrationScreen, MissionChip, NoteBubble, OfferDialog, TaskBoardDialog } from './Missions';
import { PortMarkers, type PortMarkerItem } from './PortMarkers';
import { usePortMarks } from '../state/portMarks';
import type { PortPlace } from '../engine/game';
import { Onboarding } from './Onboarding';
import { ParentsCorner, RestReminder } from './ParentsCorner';
import { FishDelivered, FishingGame } from './Fishing';
import { FuelIndicator, FuelShop } from './FuelShop';
import { WorldMap, type MapWorldState } from './WorldMap';
import { LoadingDock } from './LoadingDock';
import { PassengerWish } from './PassengerWish';
import { StickerAlbum, StickerToast } from './StickerAlbum';
import { WeatherBadge, WeatherNote } from './WeatherBadge';
import { SkyMenu } from './SkyPanel';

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
  const { shells, stars, lang, setLang, muted, setMuted, boat, dockedAt, active, completed, workshop, openWorkshop, sessionLimitMin, fishAboard, deliverFish, motorFuel, offer, showOffer, celebration, onboarded } = useGame();
  const [parentsOpen, setParentsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [fishingOpen, setFishingOpen] = useState(false);
  const [fishDelivered, setFishDelivered] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);

  useEffect(() => {
    if (!sessionLimitMin) { setRestOpen(false); return; }
    const id = window.setTimeout(() => setRestOpen(true), sessionLimitMin * 60_000);
    return () => clearTimeout(id);
  }, [sessionLimitMin]);
  const port = dockedAt ? island(dockedAt).port : null;
  const level = useCaptainLevel();
  const openAll = useGame((s) => s.openAll);
  const next = LEVELS.find((l) => l.stars > stars);
  const levelFloor = LEVELS.find((l) => l.level === level)?.stars ?? 0;
  const starProgress = next ? (stars - levelFloor) / (next.stars - levelFloor) : 1;
  const starLabel = next
    ? t('starsToLevel', { stars, level: next.level, left: next.stars - stars })
    : `${t('stars')}: ${stars}`;
  // where the main port button sails: the active task's next port, else the fish delivery port
  const reachable = (id: string | undefined) => !!id && id !== dockedAt && !!island(id).port
    && canSailInZone(zone(island(id).zone), boat, level, openAll);
  const missionPort = active ? currentTarget(mission(active.id), active)?.island : undefined;
  const sailTarget = reachable(missionPort) ? missionPort
    : fishAboard && reachable(FISH_DELIVERY_PORT) ? FISH_DELIVERY_PORT : undefined;
  const boardTasks = dockedAt ? missionsAt(dockedAt, level, completed) : [];
  const canFish = dockedAt === FISHING_PORT && level >= FISHING_LEVEL && !fishAboard;
  const canDeliverFish = dockedAt === FISH_DELIVERY_PORT && fishAboard;
  const other: Lang = lang === 'kk' ? 'ru' : 'kk';
  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    if (next) stopVoice();
    soundscape.syncPlayback();
  };
  const openPlace = (place: PortPlace) => {
    if (!port) return;
    if (place === 'workshop' && port.hasWorkshop) openWorkshop(true);
    else if (place === 'shop' && port.hasShop) setShopOpen(true);
    else if (place === 'board' && boardTasks.length) {
      if (active) showOffer(active.id);
      else setBoardOpen(true);
    } else if (place === 'pier' && canFish) setFishingOpen(true);
    else if (place === 'pier' && canDeliverFish && deliverFish()) { soundscape.playSfx('celebrate'); setFishDelivered(true); }
  };
  // tapping a building in the 3D port opens it like its marker
  const picked = usePortMarks((s) => s.picked);
  const handledPick = useRef(picked?.key);
  useEffect(() => {
    if (!picked || picked.key === handledPick.current) return;
    handledPick.current = picked.key;
    if (!offer && !celebration && !boardOpen && !shopOpen && !fishingOpen && !mapOpen) openPlace(picked.place);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dockedAt) setBoardOpen(false); }, [dockedAt]);
  const portItems: PortMarkerItem[] = !port ? [] : [
    ...(port.hasWorkshop ? [{ place: 'workshop' as const, icon: 'wrench' as const, label: t('workshop'), onOpen: () => openPlace('workshop') }] : []),
    ...(port.hasShop ? [{ place: 'shop' as const, icon: 'basket' as const, label: t('shop'), onOpen: () => openPlace('shop') }] : []),
    ...(boardTasks.length ? [{
      place: 'board' as const, icon: 'board' as const, dim: !!active,
      label: active ? t('boardBusy') : t('boardOpen', { count: boardTasks.length }),
      badge: active ? undefined : boardTasks.length, onOpen: () => openPlace('board'),
    }] : []),
    ...(canFish ? [{ place: 'pier' as const, icon: 'fishing' as const, label: t('fishing'), onOpen: () => openPlace('pier') }] : []),
    ...(canDeliverFish ? [{ place: 'pier' as const, face: <CardPic token="fish" />, leaf: true, label: t('fishDeliver'), onOpen: () => openPlace('pier') }] : []),
  ];
  const targetName = sailTarget ? tx(island(sailTarget).port!.name, lang) : '';
  const atSea = !port && !workshop && onboarded && !offer && !celebration && !mapOpen && !parentsOpen && !restOpen;
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [menuOpen]);
  return (
    <div className="hud">
      <div className="hud-tl">
        <div className="hud-plaques">
          <Plaque icon={<Shell />} value={shells} label={`${t('shells')}: ${shells}`} />
          <Plaque icon={<Star />} value={stars} label={starLabel} progress={starProgress} />
          {!workshop && <WeatherBadge />}
        </div>
        {boat === 'motorboat' && !workshop && <FuelIndicator fuel={motorFuel} />}
        {port && !workshop && <h1 className="port-sign">{tx(port.name, lang)}</h1>}
      </div>
      <div className="hud-tr">
        <Medal icon="map" label={t('map')} onClick={() => { setMenuOpen(false); setMapOpen(true); }} />
        {!workshop && <SkyMenu onOpen={() => setMenuOpen(false)} />}
        <Medal icon="helm" label={t('menu')} pressed={menuOpen} aria-expanded={menuOpen} aria-controls="hud-menu"
          onClick={() => setMenuOpen((open) => !open)} />
      </div>
      {menuOpen && (
        <>
          <div className="hud-menu-shade" onPointerDown={() => setMenuOpen(false)} />
          <div className="hud-menu" id="hud-menu" role="group" aria-label={t('menu')}>
            <Medal icon={muted ? 'mute' : 'sound'} label={muted ? t('soundOn') : t('soundOff')} caption={t('sound')} onClick={toggleSound} />
            <Medal face={<span className="lang-face">{other === 'kk' ? 'ҚАЗ' : 'РУС'}</span>} label={t('langName', { lng: other })}
              caption={t('language')} onClick={() => setLang(other)} />
            <Medal icon="lock" label={t('parentsTitle')} caption={t('parentsShort')}
              onClick={() => { setMenuOpen(false); setParentsOpen(true); }} />
            <Medal icon="album" label={t('album')} caption={t('album')} onClick={() => { setMenuOpen(false); setAlbumOpen(true); }} />
          </div>
        </>
      )}
      <MissionChip />
      <PassengerWish />
      {showHint && !port && !active && <div className="hint">{t('tapToSail')}<small>{t('keysHint')}</small></div>}
      {atSea && (
        <div className="hud-br">
          <PrimaryButton icon="horn" label={t('horn')} onClick={() => { soundscape.unlock(); soundscape.playHorn(boat); }} />
        </div>
      )}
      {port && dockedAt && !workshop && (
        <>
          <PortMarkers island={dockedAt} items={portItems} />
          <LoadingDock />
          <div className="hud-br port-go">
            {sailTarget && <Medal icon="sail" label={t('toSea')} onClick={onLeave} />}
            <span className="port-go-main">
              <PrimaryButton icon="sail" label={sailTarget ? t('sailToPort', { port: targetName }) : t('toSea')}
                caption={sailTarget ? t('leave') : t('toSea')}
                onClick={sailTarget ? () => onSailToPort(sailTarget) : onLeave} />
              {sailTarget && <span className="port-go-pic" aria-hidden="true"><CardPic token={`island:${sailTarget}`} /></span>}
            </span>
          </div>
          {boardOpen && <TaskBoardDialog island={dockedAt} onClose={() => setBoardOpen(false)} />}
        </>
      )}
      {!workshop && <WeatherNote />}
      <NoteBubble />
      <StickerToast />
      <OfferDialog />
      <Workshop onSwap={onSwap} />
      <CelebrationScreen />
      {port?.hasShop && shopOpen && <FuelShop onDismiss={() => setShopOpen(false)} />}
      {canFish && fishingOpen && <FishingGame onDismiss={() => setFishingOpen(false)} />}
      {fishDelivered && dockedAt === FISH_DELIVERY_PORT && <FishDelivered onDismiss={() => setFishDelivered(false)} />}
      <Onboarding />
      <ParentsCorner open={parentsOpen} onClose={() => setParentsOpen(false)} onReset={onReset} />
      <RestReminder open={restOpen} onDismiss={() => setRestOpen(false)} />
      {albumOpen && <StickerAlbum onClose={() => setAlbumOpen(false)} />}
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
