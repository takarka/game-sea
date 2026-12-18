import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import { soundscape } from './audio/soundscape';
import { Game, QUALITY } from './engine/game';
import { paintHex } from './content/workshop';
import { FUEL_EMPTY_LINE } from './content/fuel';
import { playVoice } from './audio/voice';
import { LIGHTHOUSE_MISSION_ID } from './content/missions/greenIslands';
import { GameView } from './scene/GameView';
import { WorkshopView } from './scene/WorkshopView';
import { Hud } from './ui/Hud';
import { UiIcon } from './ui/UiIcon';
import { useCaptainLevel, useGame } from './state/store';
import { useSky } from './state/sky';

const lowEnd = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const quality = QUALITY[new URLSearchParams(location.search).get('q') === 'high' ? 'high' : new URLSearchParams(location.search).get('q') === 'low' || lowEnd ? 'low' : 'high'];

export default function App() {
  const { t, i18n } = useTranslation();
  const lang = useGame((s) => s.lang);
  const boat = useGame((s) => s.boat);
  const boatColor = useGame((s) => s.boatColor);
  const speedLevel = useGame((s) => s.speedLevel);
  const captainLevel = useCaptainLevel();
  const openAll = useGame((s) => s.openAll);
  const lighthouseLit = useGame((s) => Boolean(s.completed[LIGHTHOUSE_MISSION_ID]));
  const workshop = useGame((s) => s.workshop);
  const workshopBoat = useGame((s) => s.workshopBoat);
  const loaded = useGame((s) => s.loaded);
  const [sailed, setSailed] = useState(false);

  useEffect(() => { i18n.changeLanguage(lang); document.documentElement.lang = lang; }, [lang, i18n]);

  const game = useMemo(() => new Game(boat, quality, {
    onDock: (id) => { useGame.getState().setDocked(id); soundscape.playSfx('dock'); },
    onLeave: () => useGame.getState().setDocked(null),
    onCollect: (item) => { useGame.getState().event({ type: 'collected', item }); soundscape.playSfx('collect'); },
    onPickup: (kind) => { useGame.getState().pickup(kind); soundscape.playSfx(kind === 'bottle' ? 'celebrate' : 'collect'); },
    onFuelUsed: (units) => {
      const { motorFuel, consumeMotorFuel, lang } = useGame.getState();
      consumeMotorFuel(units);
      if (motorFuel > 0 && motorFuel <= units) playVoice(FUEL_EMPTY_LINE.id, lang);
    },
  }, useSky.getState().time, useSky.getState().season), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const unlock = () => soundscape.unlock();
    addEventListener('pointerdown', unlock, { once: true });
    addEventListener('keydown', unlock, { once: true });
    return () => { removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    game.load().then(() => { useGame.getState().setDocked(game.dockedAt); useGame.getState().setLoaded(); (window as unknown as { __ready: boolean }).__ready = true; });
    (window as unknown as { game: Game }).game = game;
  }, [game]);

  // the child's sky choice (time of day and weather) goes into the 3D world
  const skyTime = useSky((s) => s.time);
  const skyWeather = useSky((s) => s.weather);
  useEffect(() => { game.setTime(skyTime); }, [game, skyTime]);
  const skySeason = useSky((s) => s.season);
  useEffect(() => { game.setSeason(skySeason); }, [game, skySeason]);
  useEffect(() => { game.weather.controller.setManual(skyWeather === 'auto' ? null : skyWeather); }, [game, skyWeather]);

  // sync boat paint & speed upgrades into the 3D sea world
  useEffect(() => { game.setBoatColor(paintHex(boatColor)); }, [game, boatColor]);
  useEffect(() => { game.setSpeedLevel(speedLevel); }, [game, speedLevel]);
  useEffect(() => { game.setUnlockAll(openAll); }, [game, openAll]);
  useEffect(() => { game.setCaptainLevel(captainLevel); }, [game, captainLevel]);
  useEffect(() => { game.setLighthouseLit(lighthouseLit); }, [game, lighthouseLit]);
  // stage 7: "gently" mode for a passenger who asked to sail quietly
  const gentle = useGame((s) => s.gentle);
  useEffect(() => { game.gentle = gentle; }, [game, gentle]);
  useEffect(() => {
    game.setMotorFuel(useGame.getState().motorFuel);
    return useGame.subscribe((state, previous) => {
      if (state.motorFuel !== previous.motorFuel) game.setMotorFuel(state.motorFuel);
    });
  }, [game]);

  // the world shows the active mission: beacon, litter, parcels and passengers in the boat
  const active = useGame((s) => s.active);
  const docked = useGame((s) => s.dockedAt);
  useEffect(() => { if (loaded) game.syncMission(active); }, [game, loaded, active, docked]);

  useEffect(() => {
    const id = setInterval(() => {
      if (game.wantsToMove) setSailed(true);
      soundscape.updateBoat(game.motorOnOars ? 'rowboat' : game.boatDef.id, Math.abs(game.boat.speed) / game.boatDef.maxSpeed);
      // stage 7: a passenger's wish (gently / fast) counts the time sailed that way
      useGame.getState().wishTick(Math.abs(game.boat.speed) / game.boatDef.maxSpeed, 0.15, !game.dockedAt && Math.abs(game.boat.speed) > 0.2);
    }, 150);
    return () => clearInterval(id);
  }, [game]);

  return (
    <>
      <Canvas
        shadows
        dpr={[1, quality.dpr]}
        camera={{ fov: 40, near: 0.3, far: 900, position: [0, 20, 30] }}
        gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('shot') }}
      >
        {workshop ? <WorkshopView boatId={workshopBoat ?? boat} boatColor={boatColor} /> : <GameView game={game} />}
      </Canvas>
      {loaded ? (
        <Hud
          onLeave={() => game.leavePort()}
          onSailToPort={(id) => game.sailToPort(id)}
          onSetDestination={(x, z) => game.setDestination(x, z)}
          getWorldState={() => ({
            x: game.boat.x,
            z: game.boat.z,
            yaw: game.boat.yaw,
            dest: game.destination ? { x: game.destination.x, z: game.destination.z, port: game.destination.port, via: game.destination.via } : null,
          })}
          onSwap={(id) => { void game.swapBoat(id); }}
          onReset={() => { game.returnHome(); void game.swapBoat('rowboat'); }} showHint={!sailed} />
      ) : <div className="loading"><UiIcon name="sail" className="boat-icon" />{t('loading')}</div>}
    </>
  );
}
