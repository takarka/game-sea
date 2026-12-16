import { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { boat as boatDef } from '../content';
import type { BoatId, KidColor } from '../content/types';
import { paintHex } from '../content/workshop';
import { loadActor, type Actor } from '../engine/characters';
import { loadModel } from '../engine/game';
import { applyBoatPaint } from '../engine/paint';
import { getWorkshopFrame, guessWorkshopFrame, onWorkshopFrame, type FrameRect } from './workshopFrame';

/** Slipway: where the boat stands and spins (room floor is y≈0, ceiling ≈3.6). */
const SLOT = new THREE.Vector3(0.4, 0.55, 0.2);
/** The boat is scaled to fit the room: hull length and height limits in metres. */
const MAX_LENGTH = 6.2;
const MAX_HEIGHT = 4.6;
/**
 * Direction from the boat to the camera. The interior is open on its -z side (walls at ±x and +z,
 * bench, pegboard and window on the +z wall), so the camera looks in from -z, a bit from the side and above.
 */
const VIEW_DIR = new THREE.Vector3(0.3, 0.45, -1).normalize();
const BASE_FOV = 40;

interface Bounds { radius: number; yMin: number; yMax: number }

/**
 * Smallest camera distance at which the spinning boat (a cylinder around the slipway axis)
 * projects inside `frame`, with the camera's optical axis shifted to the frame centre via a view offset.
 */
function fitDistance(cam: THREE.PerspectiveCamera, target: THREE.Vector3, b: Bounds, frame: FrameRect, w: number, h: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (const y of [b.yMin, b.yMax]) pts.push(new THREE.Vector3(SLOT.x + Math.cos(a) * b.radius, y, SLOT.z + Math.sin(a) * b.radius));
  }
  const padX = (frame.right - frame.left) * 0.04, padY = (frame.bottom - frame.top) * 0.04;
  const fits = (d: number) => {
    cam.position.copy(target).addScaledVector(VIEW_DIR, d);
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    return pts.every((p) => {
      v.copy(p).project(cam);
      if (v.z > 1 || v.z < -1) return false;
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      return x >= frame.left + padX && x <= frame.right - padX && y >= frame.top + padY && y <= frame.bottom - padY;
    });
  };
  let lo = 1, hi = 90;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid; else lo = mid;
  }
  return hi;
}

/**
 * Dedicated 3D scene for the workshop: cozy interior, Шебер-ата, and the boat
 * on a slipway where kids can inspect, paint, upgrade, and repair it.
 * The camera frames the whole boat into the screen area the workshop UI leaves free
 * (left of the panel in landscape, above the bottom sheet in portrait).
 */
export function WorkshopView({ boatId, boatColor }: { boatId: BoatId; boatColor: KidColor | null }) {
  const { camera, scene, gl, size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const boatSlotRef = useRef<THREE.Group>(null);
  const boatModelRef = useRef<THREE.Object3D | null>(null);
  const sheberRef = useRef<Actor | null>(null);
  const spinRef = useRef(0.35);
  const boundsRef = useRef<Bounds>({ radius: 3, yMin: SLOT.y, yMax: SLOT.y + 1.6 });
  const goal = useRef({ pos: new THREE.Vector3(2, 3.5, -6), target: new THREE.Vector3(SLOT.x, 1, SLOT.z), snap: true });
  const lookRef = useRef(new THREE.Vector3(SLOT.x, 1, SLOT.z));

  useEffect(() => {
    const prevFog = scene.fog;
    const prevBg = scene.background;
    scene.fog = null;
    scene.background = new THREE.Color('#2c2119');
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.15;
    goal.current.snap = true;
    return () => {
      scene.fog = prevFog;
      scene.background = prevBg;
      const cam = camera as THREE.PerspectiveCamera;
      cam.clearViewOffset();
      cam.fov = BASE_FOV;
      cam.updateProjectionMatrix();
    };
  }, [camera, scene, gl]);

  /** Recompute the camera goal from the screen size, the free frame and the boat bounds. */
  const reframe = useCallback(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const w = size.width, h = size.height;
    if (!w || !h) return;
    const frame = getWorkshopFrame() ?? guessWorkshopFrame(w, h);
    // portrait screens are narrow: widen the vertical fov so the boat is not tiny and far away
    const aspect = w / h;
    cam.fov = aspect >= 1 ? BASE_FOV : Math.min(62, BASE_FOV / Math.pow(aspect, 0.6));
    const cx = (frame.left + frame.right) / 2, cy = (frame.top + frame.bottom) / 2;
    cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    cam.updateProjectionMatrix();
    const b = boundsRef.current;
    const target = new THREE.Vector3(SLOT.x, (b.yMin + b.yMax) / 2, SLOT.z);
    const probe = cam.clone();
    const d = fitDistance(probe, target, b, frame, w, h);
    goal.current.pos.copy(target).addScaledVector(VIEW_DIR, d);
    goal.current.target.copy(target);
  }, [camera, size.width, size.height]);

  const reframeRef = useRef(reframe);
  reframeRef.current = reframe;
  useEffect(() => { reframe(); }, [reframe]);
  useEffect(() => onWorkshopFrame(reframe), [reframe]);

  // Load workshop interior + Шебер-ата once
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let alive = true;
    const base = import.meta.env.BASE_URL;
    let interior: THREE.Object3D | null = null;

    loadModel(`${base}models/port/workshop_interior.glb`).then((m) => {
      if (!alive || !rootRef.current) return;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
      });
      interior = m;
      rootRef.current.add(m);
    }).catch(() => {});

    loadActor(`${base}models/characters/sheber.glb`).then((a) => {
      if (!alive || !rootRef.current) return;
      // beside the slipway on the screen-left side, clear of the spinning boat, facing the camera
      a.root.position.set(4.0, 0.0, 1.7);
      a.root.rotation.y = Math.atan2(-0.6, -1);
      a.root.scale.setScalar(1.15);
      a.pose('Wave', 'Idle', 0.2);
      sheberRef.current = a;
      rootRef.current.add(a.root);
    }).catch(() => {});

    return () => {
      alive = false;
      if (interior) root.remove(interior);
      if (sheberRef.current) { root.remove(sheberRef.current.root); sheberRef.current = null; }
    };
  }, []);

  // Load selected boat model whenever boatId changes
  useEffect(() => {
    const slot = boatSlotRef.current;
    if (!slot) return;
    let alive = true;
    const def = boatDef(boatId);
    let current: THREE.Object3D | null = null;

    loadModel(import.meta.env.BASE_URL + def.model).then((m) => {
      if (!alive || !boatSlotRef.current) return;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
      });
      // fit into the room by real model size (length along the slipway and mast height)
      m.scale.setScalar(def.scale);
      m.updateMatrixWorld(true);
      const raw = new THREE.Box3().setFromObject(m);
      const len = Math.max(raw.max.x - raw.min.x, raw.max.z - raw.min.z);
      const fit = Math.min(1, MAX_LENGTH / len, MAX_HEIGHT / (raw.max.y - raw.min.y));
      m.scale.setScalar(def.scale * fit);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const radius = Math.max(...[box.min.x, box.max.x].flatMap((x) => [box.min.z, box.max.z].map((z) => Math.hypot(x, z))));
      boundsRef.current = { radius, yMin: SLOT.y + box.min.y, yMax: SLOT.y + box.max.y };
      applyBoatPaint(m, paintHex(boatColor));
      current = m;
      boatModelRef.current = m;
      boatSlotRef.current.add(m);
      reframeRef.current();
    }).catch(() => {});

    return () => {
      alive = false;
      if (current) slot.remove(current);
      if (boatModelRef.current === current) boatModelRef.current = null;
    };
  }, [boatId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live-repaint hull without reloading the model
  useEffect(() => {
    if (boatModelRef.current) applyBoatPaint(boatModelRef.current, paintHex(boatColor));
  }, [boatColor]);

  // Drag horizontally to spin the boat on the slipway
  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      spinRef.current += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const up = () => { dragging = false; };
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    sheberRef.current?.update(d);
    if (boatSlotRef.current) {
      spinRef.current += d * 0.18;
      boatSlotRef.current.rotation.y = spinRef.current;
    }
    // glide the camera to its framing goal (snap on first frame)
    const g = goal.current;
    const k = g.snap ? 1 : 1 - Math.exp(-d * 5);
    g.snap = false;
    camera.position.lerp(g.pos, k);
    lookRef.current.lerp(g.target, k);
    camera.lookAt(lookRef.current);
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.75} color="#fff3e0" />
      <directionalLight position={[5, 8, 6]} intensity={1.6} color="#fff7e8" castShadow />
      <pointLight position={[0, 4.2, 1.5]} intensity={18} distance={16} color="#ffcf8b" />
      <group ref={boatSlotRef} position={SLOT.toArray()} />
    </group>
  );
}
