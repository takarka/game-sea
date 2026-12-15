import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import { soundscape } from './audio/soundscape';
import { Game, QUALITY } from './engine/game';
import { paintHex } from './content/workshop';
import { levelFor } from './content';
import { GameView } from './scene/GameView';
import { WorkshopView } from './scene/WorkshopView';
import { Hud } from './ui/Hud';
import { UiIcon } from './ui/UiIcon';
import { useGame } from './state/store';

const lowEnd = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const quality = QUALITY[new URLSearchParams(location.search).get('q') === 'high' ? 'high' : new URLSearchParams(location.search).get('q') === 'low' || lowEnd ? 'low' : 'high'];

export default function App() {
  const { t, i18n } = useTranslation();
  const lang = useGame((s) => s.lang);
  const boat = useGame((s) => s.boat);
  const boatColor = useGame((s) => s.boatColor);
  const speedLevel = useGame((s) => s.speedLevel);
  const captainLevel = useGame((s) => levelFor(s.stars));
  const workshop = useGame((s) => s.workshop);
  const workshopBoat = useGame((s) => s.workshopBoat);
  const loaded = useGame((s) => s.loaded);
  const [sailed, setSailed] = useState(false);

  useEffect(() => { i18n.changeLanguage(lang); document.documentElement.lang = lang; }, [lang, i18n]);

  const game = useMemo(() => new Game(boat, quality, {
    onDock: (id) => { useGame.getState().setDocked(id); soundscape.playSfx('dock'); },
    onLeave: () => useGame.getState().setDocked(null),
    onCollect: (item) => { useGame.getState().event({ type: 'collected', item }); soundscape.playSfx('collect'); },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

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

  // sync boat paint & speed upgrades into the 3D sea world
  useEffect(() => { game.setBoatColor(paintHex(boatColor)); }, [game, boatColor]);
  useEffect(() => { game.setSpeedLevel(speedLevel); }, [game, speedLevel]);
  useEffect(() => { game.setCaptainLevel(captainLevel); }, [game, captainLevel]);

  // the world shows the active mission: beacon, litter, parcels and passengers in the boat
  const active = useGame((s) => s.active);
  const docked = useGame((s) => s.dockedAt);
  useEffect(() => { if (loaded) game.syncMission(active); }, [game, loaded, active, docked]);

  useEffect(() => {
    const id = setInterval(() => {
      if (game.wantsToMove) setSailed(true);
      soundscape.updateBoat(game.boatDef.id, Math.abs(game.boat.speed) / game.boatDef.maxSpeed);
    }, 150);
    return () => clearInterval(id);
  }, [game]);

  const leave = () => {
    const l = game.layouts.find((x) => x.island === game.dockedAt);
    if (l) game.setDestination(l.dock.x + l.fwd.x * 18, l.dock.z + l.fwd.z * 18);
  };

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
        <Hud onLeave={leave} onSailToPort={(id) => game.sailToPort(id)}
          onSwap={(id) => { void game.swapBoat(id); }}
          onReset={() => { game.returnHome(); void game.swapBoat('rowboat'); }} showHint={!sailed} />
      ) : <div className="loading"><UiIcon name="sail" className="boat-icon" />{t('loading')}</div>}
    </>
  );
}
