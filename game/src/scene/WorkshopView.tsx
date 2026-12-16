import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { boat as boatDef } from '../content';
import type { BoatId, KidColor } from '../content/types';
import { paintHex } from '../content/workshop';
import { loadActor, type Actor } from '../engine/characters';
import { loadModel } from '../engine/game';
import { applyBoatPaint } from '../engine/paint';

/**
 * Dedicated 3D scene for the workshop: cozy interior, Шебер-ата, and the boat
 * on a slipway where kids can inspect, paint, upgrade, and repair it.
 */
export function WorkshopView({ boatId, boatColor }: { boatId: BoatId; boatColor: KidColor | null }) {
  const { camera, scene, gl } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const boatSlotRef = useRef<THREE.Group>(null);
  const boatModelRef = useRef<THREE.Object3D | null>(null);
  const sheberRef = useRef<Actor | null>(null);
  const spinRef = useRef(0.35);

  useEffect(() => {
    const prevFog = scene.fog;
    const prevBg = scene.background;
    scene.fog = null;
    scene.background = new THREE.Color('#2c2119');
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.15;
    camera.position.set(0, 2.5, 6.4);
    camera.lookAt(0, -0.55, 0);
    return () => {
      scene.fog = prevFog;
      scene.background = prevBg;
    };
  }, [camera, scene, gl]);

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
      a.root.position.set(-2.5, 0.15, 0.9);
      a.root.rotation.y = 0.75;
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
    const fit = Math.min(1, 6.2 / def.length);
    let current: THREE.Object3D | null = null;

    loadModel(import.meta.env.BASE_URL + def.model).then((m) => {
      if (!alive || !boatSlotRef.current) return;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
      });
      m.scale.setScalar(def.scale * fit);
      applyBoatPaint(m, paintHex(boatColor));
      current = m;
      boatModelRef.current = m;
      boatSlotRef.current.add(m);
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
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.75} color="#fff3e0" />
      <directionalLight position={[5, 8, 6]} intensity={1.6} color="#fff7e8" castShadow />
      <pointLight position={[0, 4.2, 1.5]} intensity={18} distance={16} color="#ffcf8b" />
      <group ref={boatSlotRef} position={[0.4, 0.55, 0.2]} />
    </group>
  );
}
