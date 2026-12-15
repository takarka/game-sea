import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Game } from '../engine/game';
import { useNav } from '../state/nav';

/** Mounts the game world into the R3F canvas, runs it every frame and forwards input. */
export function GameView({ game }: { game: Game }) {
  const { camera, gl, scene } = useThree();

  useEffect(() => {
    scene.fog = new THREE.Fog(game.P.fog, game.P.fogNear, game.P.fogFar);
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = game.P.exposure;
  }, [game, gl, scene]);

  // tap / hold on the sea → sail there
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    let down = false;
    const aim = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (ray.ray.intersectPlane(plane, hit)) game.setDestination(hit.x, hit.z);
    };
    const onDown = (e: PointerEvent) => { down = true; el.setPointerCapture(e.pointerId); aim(e); };
    const onMove = (e: PointerEvent) => { if (down) aim(e); };
    const onUp = () => { down = false; };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [game, gl, camera]);

  // keyboard (PC)
  useEffect(() => {
    const map: Record<string, keyof Game['keys']> = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    };
    const set = (v: boolean) => (e: KeyboardEvent) => { const k = map[e.code]; if (k) { game.keys[k] = v; e.preventDefault(); } };
    const dn = set(true), up = set(false);
    addEventListener('keydown', dn);
    addEventListener('keyup', up);
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); };
  }, [game]);

  const lastNav = useRef(0);
  useFrame((state, dt) => {
    game.update(dt, state.clock.elapsedTime + 12, camera as THREE.PerspectiveCamera);
    if (state.clock.elapsedTime - lastNav.current > 0.1) {
      lastNav.current = state.clock.elapsedTime;
      useNav.getState().setNav(game.missionView.getNav(game.boat));
    }
  });

  return <primitive object={game.root} />;
}
