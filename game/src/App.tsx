import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import { Game, QUALITY } from './engine/game';
import { GameView } from './scene/GameView';
import { Hud } from './ui/Hud';
import { useGame } from './state/store';

const lowEnd = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const quality = QUALITY[new URLSearchParams(location.search).get('q') === 'high' ? 'high' : new URLSearchParams(location.search).get('q') === 'low' || lowEnd ? 'low' : 'high'];

export default function App() {
  const { t, i18n } = useTranslation();
  const lang = useGame((s) => s.lang);
  const boat = useGame((s) => s.boat);
  const loaded = useGame((s) => s.loaded);
  const [sailed, setSailed] = useState(false);

  useEffect(() => { i18n.changeLanguage(lang); document.documentElement.lang = lang; }, [lang, i18n]);

  const game = useMemo(() => new Game('lagoon', boat, quality, {
    onDock: (id) => useGame.getState().setDocked(id),
    onLeave: () => useGame.getState().setDocked(null),
    onCollect: (item) => useGame.getState().event({ type: 'collected', item }),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    game.load().then(() => { useGame.getState().setDocked(game.dockedAt); useGame.getState().setLoaded(); (window as unknown as { __ready: boolean }).__ready = true; });
    (window as unknown as { game: Game }).game = game;
  }, [game]);

  // the world shows the active mission: beacon, litter, parcels and passengers in the boat
  const active = useGame((s) => s.active);
  const docked = useGame((s) => s.dockedAt);
  useEffect(() => { if (loaded) game.syncMission(active); }, [game, loaded, active, docked]);

  useEffect(() => {
    const id = setInterval(() => { if (game.wantsToMove) { setSailed(true); clearInterval(id); } }, 300);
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
        <GameView game={game} />
      </Canvas>
      {loaded ? <Hud onLeave={leave} onSwap={(id) => { void game.swapBoat(id); }} showHint={!sailed} /> : <div className="loading"><div className="boat-icon">⛵</div>{t('loading')}</div>}
    </>
  );
}
