import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Game } from '../engine/game';
import { useNav } from '../state/nav';
import { usePortMarks, type ScreenMark } from '../state/portMarks';

const view = new THREE.Vector3();
/** Projects the moored port's anchor points to CSS pixels; a building out of view falls back to the pier. */
function projectPortMarks(game: Game, camera: THREE.Camera, width: number, height: number): ScreenMark[] {
  const port = game.dockedAt ? game.portAnchors(game.dockedAt) : null;
  if (!port) return [];
  const toScreen = (p: { x: number; y: number; z: number }) => {
    view.set(p.x, p.y, p.z).applyMatrix4(camera.matrixWorldInverse);
    if (view.z > -0.5) return null; // behind the camera
    view.set(p.x, p.y, p.z).project(camera);
    if (Math.abs(view.x) > 1.25 || Math.abs(view.y) > 1.25) return null; // far off screen
    return { x: ((view.x + 1) / 2) * width, y: ((1 - view.y) / 2) * height };
  };
  const fallback = toScreen(port.fallback) ?? { x: width / 2, y: height / 2 };
  return port.anchors.map((a) => {
    const at = toScreen(a);
    return { place: a.place, x: at?.x ?? fallback.x, y: at?.y ?? fallback.y, fallback: !at };
  });
}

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
    const onDown = (e: PointerEvent) => {
      if (game.dockedAt) {
        // in port, tapping the workshop, shop or task board opens it
        const r = el.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        const place = game.pickPortPlace(ray);
        if (place) { usePortMarks.getState().pick(place); return; }
      }
      down = true; el.setPointerCapture(e.pointerId); aim(e);
    };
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
    state.gl.toneMappingExposure = game.P.exposure;
    if (state.clock.elapsedTime - lastNav.current > 0.1) {
      lastNav.current = state.clock.elapsedTime;
      useNav.getState().setNav(game.missionView.getNav(game.boat));
      camera.updateMatrixWorld();
      usePortMarks.getState().setMarks(game.dockedAt, projectPortMarks(game, camera, state.size.width, state.size.height));
    }
  });
  useEffect(() => () => usePortMarks.getState().setMarks(null, []), []);

  return <primitive object={game.root} />;
}
